import { beforeEach, describe, expect, it, vi } from 'vitest'

// engal utils
import { apiPost, apiRequest } from '../../src/util/ApiUtils'

/**
 * Set response of the next API request
 */
const mockResponse = (data, status = 200) => {
    return vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(data), { status }))
}

describe('ApiUtils', () => {
    beforeEach(() => localStorage.setItem('api-url', 'http://api'))

    it('returns data of successful request', async () => {
        const fetchMock = mockResponse({ status: 'success', gallery_list: [] })
        expect(await apiRequest('/api/gallery/list')).toEqual({ status: 'success', gallery_list: [] })
        expect(fetchMock.mock.calls[0][0]).toBe('http://api/api/gallery/list')
        expect(fetchMock.mock.calls[0][1].credentials).toBe('include')
    })

    it('throws message of failed request', async () => {
        mockResponse({ status: 'error', message: 'gallery not found' }, 404)
        await expect(apiRequest('/api/gallery/data')).rejects.toThrow('gallery not found')
    })

    it('sends arrays as form fields', async () => {
        const fetchMock = mockResponse({ status: 'success' })
        await apiPost('/api/media/delete', { tokens: ['a', 'b'], name: 'c' })
        const { method, body } = fetchMock.mock.calls[0][1]
        expect(method).toBe('POST')
        expect(body.getAll('tokens[]')).toEqual(['a', 'b'])
        expect(body.get('name')).toBe('c')
    })
})
