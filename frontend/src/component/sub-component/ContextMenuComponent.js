import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// engal components
import IconComponent from './IconComponent'

// space between menu and window border
const MARGIN = 8

/**
 * Get menu position from event (menu opened by keyboard has no cursor position)
 *
 * @param {MouseEvent} event - The contextmenu event
 * @returns {Object} - The position of menu
 */
export function getMenuPosition(event) {
    if (event.clientX !== 0 || event.clientY !== 0) {
        return { x: event.clientX, y: event.clientY }
    }
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: rect.left + 16, y: rect.top + 16 }
}

/**
 * Component menu opened by right click (items: { icon, label, danger, onClick }, empty items are skipped)
 */
export default function ContextMenuComponent({ position, items, onClose }) {
    const menuRef = useRef(null)
    const [style, setStyle] = useState({ left: position.x, top: position.y })

    // keep menu inside the window
    useLayoutEffect(() => {
        const { offsetWidth, offsetHeight } = menuRef.current
        setStyle({
            left: Math.max(MARGIN, Math.min(position.x, window.innerWidth - offsetWidth - MARGIN)),
            top: Math.max(MARGIN, Math.min(position.y, window.innerHeight - offsetHeight - MARGIN))
        })
        menuRef.current.querySelector('button').focus({ preventScroll: true })
    }, [position])

    // close by any action outside of the menu
    useEffect(() => {
        const handleOutside = (event) => {
            if (!menuRef.current?.contains(event.target)) {
                onClose()
            }
        }
        document.addEventListener('pointerdown', handleOutside, true)
        document.addEventListener('scroll', onClose, true)
        window.addEventListener('resize', onClose)
        window.addEventListener('blur', onClose)
        return () => {
            document.removeEventListener('pointerdown', handleOutside, true)
            document.removeEventListener('scroll', onClose, true)
            window.removeEventListener('resize', onClose)
            window.removeEventListener('blur', onClose)
        }
    }, [onClose])

    // control by keyboard
    const handleKeyDown = (event) => {
        const buttons = [...menuRef.current.querySelectorAll('button')]
        const index = buttons.indexOf(document.activeElement)
        if (event.key === 'Escape' || event.key === 'Tab') {
            event.preventDefault()
            onClose()
        } else if (event.key === 'ArrowDown') {
            event.preventDefault()
            buttons[(index + 1) % buttons.length].focus()
        } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            buttons[(index - 1 + buttons.length) % buttons.length].focus()
        }
    }

    return (
        <div
            ref={menuRef}
            className="context-menu"
            role="menu"
            style={style}
            onKeyDown={handleKeyDown}
            onContextMenu={(event) => event.preventDefault()}
        >
            {items.filter((item) => item).map((item) => (
                <button
                    type="button"
                    role="menuitem"
                    key={item.label}
                    className={item.danger ? 'danger-text' : ''}
                    onClick={() => {
                        onClose()
                        item.onClick()
                    }}
                >
                    <IconComponent name={item.icon} size={16}/>
                    <span>{item.label}</span>
                </button>
            ))}
        </div>
    )
}
