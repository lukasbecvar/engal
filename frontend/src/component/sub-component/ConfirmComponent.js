import { useEffect, useRef } from 'react'

/**
 * Component dialog for confirmation of dangerous actions
 */
export default function ConfirmComponent({ title, message, confirmLabel, busy, onConfirm, onCancel }) {
    const dialogRef = useRef(null)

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
        <dialog ref={dialogRef} className="confirm-dialog" aria-labelledby="confirm-title" onCancel={handleCancel}>
            <h2 id="confirm-title">{title}</h2>
            <p>{message}</p>
            <div className="confirm-buttons">
                <button type="button" className="button outline" onClick={onCancel} disabled={busy}>Cancel</button>
                <button type="button" className="button danger" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
            </div>
        </dialog>
    )
}
