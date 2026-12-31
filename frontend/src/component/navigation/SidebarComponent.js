import { useCallback, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'

// engal utils
import { apiPost, apiRequest, deleteMedia } from '../../util/ApiUtils'
import { formatCount, getGalleryPath } from '../../util/MediaUtils'

// engal components
import IconComponent from '../sub-component/IconComponent'
import DialogComponent from '../sub-component/DialogComponent'
import RenameComponent from '../sub-component/RenameComponent'
import ConfirmComponent from '../sub-component/ConfirmComponent'
import ThumbnailComponent from '../sub-component/ThumbnailComponent'
import ContextMenuComponent, { getMenuPosition } from '../sub-component/ContextMenuComponent'

/**
 * Component side panel with user galleries
 */
export default function SidebarComponent({ galleries, mediaCount, currentGallery, user, open, onClose, onChanged }) {
    const navigate = useNavigate()

    // context menu: { gallery, position }, action: { type (rename, delete), gallery }
    const [menu, setMenu] = useState(null)
    const [action, setAction] = useState(null)
    const [error, setError] = useState(null)
    const [deleting, setDeleting] = useState(false)
    const closeMenu = useCallback(() => setMenu(null), [])

    // open dialog
    const openAction = (type, gallery) => {
        setError(null)
        setAction({ type, gallery })
    }

    // rename gallery
    const renameGallery = async (newName) => {
        const { name } = action.gallery
        await apiPost('/api/gallery/rename', { gallery_name: name, new_name: newName })
        setAction(null)
        onChanged()
        if (name === currentGallery) {
            navigate(getGalleryPath(newName), { replace: true })
        }
    }

    // delete gallery with all media
    const deleteGallery = async () => {
        const { name } = action.gallery
        setError(null)
        setDeleting(true)
        try {
            const data = await apiRequest('/api/gallery/data?gallery_name=' + encodeURIComponent(name))
            await deleteMedia(data.gallery_data.map((item) => item.token))
            setAction(null)
            if (name === currentGallery) {
                navigate('/', { replace: true })
            }
        } catch (error) {
            setError('Unable to delete gallery: ' + error.message)
        }
        setDeleting(false)
        onChanged()
    }

    return (
        <>
            {open && <div className="sidebar-scrim" onClick={onClose}/>}
            <aside className={`sidebar ${open ? 'open' : ''}`}>
                <nav className="sidebar-nav" onClick={onClose}>
                    {/* main home link */}
                    <NavLink to="/" end className="sidebar-item sidebar-home">
                        <IconComponent name="images"/>
                        <span className="sidebar-name">All photos</span>
                        <span className="sidebar-count">{mediaCount}</span>
                    </NavLink>

                    {/* gallery list */}
                    <h2 className="sidebar-title">Galleries</h2>
                    <div className="sidebar-list">
                        {galleries.length === 0 && <p className="sidebar-empty">No galleries</p>}
                        {galleries.map((gallery) => (
                            <NavLink
                                key={gallery.name}
                                to={getGalleryPath(gallery.name)}
                                title={gallery.name}
                                onContextMenu={(event) => {
                                    event.preventDefault()
                                    setMenu({ gallery, position: getMenuPosition(event) })
                                }}
                                className={() => `sidebar-item ${gallery.name === currentGallery ? 'active' : ''}`}
                            >
                                <ThumbnailComponent token={gallery.first_token}/>
                                <span className="sidebar-name">{gallery.name}</span>
                                <span className="sidebar-count">{gallery.images_count + gallery.videos_count}</span>
                            </NavLink>
                        ))}
                    </div>
                </nav>

                {/* logged user */}
                <div className="sidebar-footer">
                    <IconComponent name="user"/>
                    <span className="sidebar-name">{user.username}</span>
                    {user.roles.includes('ROLE_ADMIN') && <span className="badge">admin</span>}
                </div>
            </aside>

            {/* gallery actions */}
            {menu !== null &&
                <ContextMenuComponent position={menu.position} onClose={closeMenu} items={[
                    { icon: 'folder', label: 'Open', onClick: () => navigate(getGalleryPath(menu.gallery.name)) },
                    { icon: 'upload', label: 'Upload here', onClick: () => navigate('/upload?name=' + encodeURIComponent(menu.gallery.name)) },
                    { icon: 'edit', label: 'Rename', onClick: () => openAction('rename', menu.gallery) },
                    { icon: 'trash', label: 'Delete', danger: true, onClick: () => openAction('delete', menu.gallery) }
                ]}/>
            }
            {action?.type === 'rename' &&
                <DialogComponent title="Rename gallery" onCancel={() => setAction(null)}>
                    <RenameComponent name={action.gallery.name} label="Gallery name" onSave={renameGallery} onCancel={() => setAction(null)}/>
                </DialogComponent>
            }
            {action?.type === 'delete' &&
                <ConfirmComponent
                    title={`Delete gallery “${action.gallery.name}”?`}
                    message={`${formatCount(action.gallery.images_count + action.gallery.videos_count, 'item', 'items')} will be permanently deleted from the storage.`}
                    error={error}
                    confirmLabel="Delete"
                    busy={deleting}
                    onConfirm={deleteGallery}
                    onCancel={() => setAction(null)}
                />
            }
        </>
    )
}
