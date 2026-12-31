import axios from 'axios'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// engal components
import UploadProvider, { useUpload } from '../../src/component/upload/UploadProvider'

describe('UploadProvider', () => {
    beforeEach(() => vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{"status": "success"}')))
    afterEach(cleanup)

    /**
     * Create upload queue with files
     */
    const createUpload = (...names) => {
        const { result } = renderHook(() => useUpload(), { wrapper: UploadProvider })
        act(() => result.current.addFiles(names.map((name) => new File(['data'], name))))
        return result
    }

    it('sends every file separately and keeps failed files for retry', async () => {
        let isBroken = true
        const post = vi.spyOn(axios, 'post').mockImplementation(async (url, data) => {
            if (isBroken && data.get('files[]').name === 'b.jpg') {
                throw { response: { data: { message: 'broken file' } } }
            }
        })
        const upload = createUpload('a.jpg', 'b.jpg', 'c.jpg')

        // first upload
        await act(() => upload.current.startUpload('Alps'))
        expect(post).toHaveBeenCalledTimes(3)
        expect(upload.current.result).toEqual({ gallery: 'Alps', doneCount: 2, failedCount: 1, canceled: false })
        expect(upload.current.items).toHaveLength(1)
        expect(upload.current.items[0]).toMatchObject({ status: 'error', error: 'broken file' })

        // retry
        isBroken = false
        await act(() => upload.current.startUpload('Alps'))
        expect(post).toHaveBeenCalledTimes(4)
        expect(upload.current.items).toHaveLength(0)
        expect(upload.current.result.failedCount).toBe(0)
    })

    it('returns files to the list after cancel', async () => {
        vi.spyOn(axios, 'post').mockImplementation((url, data, { signal }) => new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(new axios.CanceledError()))
        }))
        const upload = createUpload('a.jpg', 'b.jpg', 'c.jpg')

        let finished
        act(() => {
            finished = upload.current.startUpload('Alps')
        })
        await waitFor(() => expect(upload.current.stats.filesCount).toBe(3))
        await act(async () => {
            upload.current.cancelUpload()
            await finished
        })
        expect(axios.post).toHaveBeenCalledTimes(2)
        expect(upload.current.uploading).toBe(false)
        expect(upload.current.items.map((item) => item.status)).toEqual(['waiting', 'waiting', 'waiting'])
        expect(upload.current.result).toMatchObject({ doneCount: 0, canceled: true })
    })
})
