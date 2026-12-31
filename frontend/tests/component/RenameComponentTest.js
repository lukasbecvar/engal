import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

// engal components
import RenameComponent from '../../src/component/sub-component/RenameComponent'

describe('RenameComponent', () => {
    afterEach(cleanup)

    /**
     * Render form and submit new name
     */
    const submitName = (name, onSave = vi.fn()) => {
        const onCancel = vi.fn()
        render(<RenameComponent name="Alps" label="Gallery name" onSave={onSave} onCancel={onCancel}/>)
        fireEvent.change(screen.getByLabelText('Gallery name'), { target: { value: name } })
        fireEvent.click(screen.getByText('Save'))
        return { onSave, onCancel }
    }

    it('saves trimmed name', () => {
        const { onSave } = submitName(' Alps 2025 ')
        expect(onSave).toHaveBeenCalledWith('Alps 2025')
    })

    it('shows error from api', async () => {
        submitName('Family', vi.fn().mockRejectedValue(new Error('gallery: Family already exists')))
        expect((await screen.findByRole('alert')).textContent).toBe('gallery: Family already exists')
        expect(screen.getByText('Save').disabled).toBe(false)
    })

    it('does not send unchanged name', () => {
        const { onSave, onCancel } = submitName('Alps')
        expect(onCancel).toHaveBeenCalled()
        expect(onSave).not.toHaveBeenCalled()
    })
})
