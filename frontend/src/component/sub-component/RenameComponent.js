import { useState } from 'react'

/**
 * Component form for rename of gallery or media
 */
export default function RenameComponent({ name, label, onSave, onCancel }) {
    const [newName, setNewName] = useState(name)
    const [error, setError] = useState(null)
    const [saving, setSaving] = useState(false)

    // save new name
    const handleSubmit = async (event) => {
        event.preventDefault()
        const trimmedName = newName.trim()
        if (trimmedName === name) {
            onCancel()
            return
        }

        setSaving(true)
        try {
            await onSave(trimmedName)
        } catch (error) {
            setError(error.message)
            setSaving(false)
        }
    }

    return (
        <form className="rename-form" onSubmit={handleSubmit} onKeyDown={(event) => event.key === 'Escape' && onCancel()}>
            <input
                type="text"
                value={newName}
                aria-label={label}
                onChange={(event) => setNewName(event.target.value)}
                onFocus={(event) => event.target.select()}
                autoFocus
            />
            <button type="submit" className="button primary" disabled={saving || newName.trim() === ''}>Save</button>
            <button type="button" className="button" onClick={onCancel} disabled={saving}>Cancel</button>
            {error && <span className="rename-error" role="alert">{error}</span>}
        </form>
    )
}
