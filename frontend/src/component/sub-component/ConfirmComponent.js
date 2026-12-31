// engal components
import DialogComponent from './DialogComponent'

/**
 * Component dialog for confirmation of dangerous actions
 */
export default function ConfirmComponent({ title, message, error, confirmLabel, busy, onConfirm, onCancel }) {
    return (
        <DialogComponent title={title} busy={busy} onCancel={onCancel}>
            <p>{message}</p>
            {error && <p className="rename-error" role="alert">{error}</p>}
            <div className="dialog-buttons">
                <button type="button" className="button outline" onClick={onCancel} disabled={busy}>Cancel</button>
                <button type="button" className="button danger" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
            </div>
        </DialogComponent>
    )
}
