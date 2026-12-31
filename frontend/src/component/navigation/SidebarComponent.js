import { NavLink } from 'react-router-dom'

// engal utils
import { getGalleryPath } from '../../util/MediaUtils'

// engal components
import IconComponent from '../sub-component/IconComponent'
import ThumbnailComponent from '../sub-component/ThumbnailComponent'

/**
 * Component side panel with user galleries
 */
export default function SidebarComponent({ galleries, mediaCount, currentGallery, user, open, onClose }) {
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
        </>
    )
}
