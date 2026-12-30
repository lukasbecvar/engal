import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

// engal components
import RenameComponent from '../../src/component/sub-component/RenameComponent'

describe('RenameComponent', () => {
    afterEach(cleanup)

    /**
     * Render form and submit new name
     */
    const submitName = (name, response) => {
        const onRenamed = vi.fn()
        const onCancel = vi.fn()
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(response)))
        render(<RenameComponent galleryName="Alps" onRenamed={onRenamed} onCancel={onCancel}/>)
        fireEvent.change(screen.getByLabelText('Gallery name'), { target: { value: name } })
        fireEvent.click(screen.getByText('Save'))
        return { onRenamed, onCancel, fetchMock }
    }

    it('saves trimmed name', async () => {
        const { onRenamed } = submitName(' Alps 2025 ', { status: 'success' })
        await vi.waitFor(() => expect(onRenamed).toHaveBeenCalledWith('Alps 2025'))
    })

    it('shows error from api', async () => {
        const { onRenamed } = submitName('Family', { status: 'error', message: 'gallery: Family already exists' })
        expect((await screen.findByRole('alert')).textContent).toBe('gallery: Family already exists')
        expect(onRenamed).not.toHaveBeenCalled()
    })

    it('does not send unchanged name', () => {
        const { onCancel, fetchMock } = submitName('Alps', {})
        expect(onCancel).toHaveBeenCalled()
        expect(fetchMock).not.toHaveBeenCalled()
    })
})
