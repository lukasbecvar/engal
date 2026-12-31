import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

// engal components
import ContextMenuComponent from '../../src/component/sub-component/ContextMenuComponent'

describe('ContextMenuComponent', () => {
    afterEach(cleanup)

    /**
     * Render menu with two actions
     */
    const openMenu = () => {
        const onClose = vi.fn()
        const onRename = vi.fn()
        render(<ContextMenuComponent position={{ x: 5000, y: 20 }} onClose={onClose} items={[
            { icon: 'edit', label: 'Rename', onClick: onRename },
            false,
            { icon: 'trash', label: 'Delete', danger: true, onClick: vi.fn() }
        ]}/>)
        return { onClose, onRename }
    }

    it('stays inside the window and runs selected action', () => {
        const { onClose, onRename } = openMenu()
        expect(parseInt(screen.getByRole('menu').style.left)).toBeLessThan(window.innerWidth)
        expect(screen.getAllByRole('menuitem')).toHaveLength(2)
        fireEvent.click(screen.getByText('Rename'))
        expect(onClose).toHaveBeenCalled()
        expect(onRename).toHaveBeenCalled()
    })

    it('is controlled by keyboard', () => {
        const { onClose } = openMenu()
        const [rename, remove] = screen.getAllByRole('menuitem')
        expect(document.activeElement).toBe(rename)
        fireEvent.keyDown(rename, { key: 'ArrowDown' })
        expect(document.activeElement).toBe(remove)
        fireEvent.keyDown(remove, { key: 'ArrowDown' })
        expect(document.activeElement).toBe(rename)
        fireEvent.keyDown(rename, { key: 'Escape' })
        expect(onClose).toHaveBeenCalled()
    })

    it('closes after click outside', () => {
        const { onClose } = openMenu()
        fireEvent.pointerDown(document.body)
        expect(onClose).toHaveBeenCalled()
    })
})
