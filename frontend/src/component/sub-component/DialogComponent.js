import { useEffect, useId, useRef } from 'react'

/**
 * Component modal dialog
 */
export default function DialogComponent({ title, busy = false, onCancel, children }) {
    const dialogRef = useRef(null)
    const titleId = useId()

    // open as modal (page under dialog is not accessible)
    useEffect(() => {
        const dialog = dialogRef.current
        dialog.showModal()
        return () => dialog.close()
    }, [])

    // close by escape key
    const handleCancel = (event) => {
        event.preventDefault()
        if (!busy) {
            onCancel()
        }
    }

    return (
        <dialog ref={dialogRef} className="dialog" aria-labelledby={titleId} onCancel={handleCancel}>
            <h2 id={titleId}>{title}</h2>
            {children}
        </dialog>
    )
}
