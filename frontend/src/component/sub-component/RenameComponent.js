import { useState } from 'react'

// engal utils
import { apiPost } from '../../util/ApiUtils'

/**
 * Component form for rename of gallery
 */
export default function RenameComponent({ galleryName, onRenamed, onCancel }) {
    const [name, setName] = useState(galleryName)
    const [error, setError] = useState(null)
    const [saving, setSaving] = useState(false)

    // save new name
    const handleSubmit = async (event) => {
        event.preventDefault()
        const newName = name.trim()
        if (newName === galleryName) {
            onCancel()
            return
        }

        setSaving(true)
        try {
            await apiPost('/api/gallery/rename', { gallery_name: galleryName, new_name: newName })
            onRenamed(newName)
        } catch (error) {
            setError(error.message)
            setSaving(false)
        }
    }

    return (
        <form className="rename-form" onSubmit={handleSubmit} onKeyDown={(event) => event.key === 'Escape' && onCancel()}>
            <input
                type="text"
                value={name}
                aria-label="Gallery name"
                onChange={(event) => setName(event.target.value)}
                autoFocus
            />
            <button type="submit" className="button primary" disabled={saving || name.trim() === ''}>Save</button>
            <button type="button" className="button" onClick={onCancel} disabled={saving}>Cancel</button>
            {error && <span className="rename-error" role="alert">{error}</span>}
        </form>
    )
}
