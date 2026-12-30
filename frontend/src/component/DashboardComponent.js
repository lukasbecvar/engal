import { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'

// engal utils
import { matchesSearch, useViewSettings } from '../util/ViewUtils'
import { formatCount, formatMediaCounts, getGalleryPath } from '../util/MediaUtils'

// engal components
import IconComponent from './sub-component/IconComponent'
import EmptyComponent from './sub-component/EmptyComponent'
import ToolbarComponent from './sub-component/ToolbarComponent'
import ThumbnailComponent from './sub-component/ThumbnailComponent'

// supported gallery orders
const SORT_MODES = { default: 'Oldest first', newest: 'Newest first', name: 'Name', largest: 'Largest first' }

/**
 * Component main app (user) dashboard
 */
export default function DashboardComponent() {
    const { galleries } = useOutletContext()

    // view states
    const [search, setSearch] = useState('')
    const [view, setView] = useViewSettings('dashboard-view', SORT_MODES)

    // get visible galleries
    const visibleGalleries = useMemo(() => {
        const list = galleries.filter((gallery) => matchesSearch(gallery.name, search))
        const mediaCount = (gallery) => gallery.images_count + gallery.videos_count
        switch (view.sort) {
        case 'newest':
            return list.reverse()
        case 'name':
            return list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        case 'largest':
            return list.sort((a, b) => mediaCount(b) - mediaCount(a))
        default:
            return list
        }
    }, [galleries, search, view.sort])

    return (
        <div className="page">
            <div className="page-header">
                <h1>All galleries</h1>
                <Link to="/upload" className="button">
                    <IconComponent name="upload" size={18}/>
                    <span>Upload</span>
                </Link>
            </div>
            <ToolbarComponent
                info={formatCount(galleries.length, 'gallery', 'galleries')}
                search={search}
                onSearch={setSearch}
                searchPlaceholder="Search galleries…"
                sortModes={SORT_MODES}
                view={view}
                onViewChange={setView}
            />

            {/* empty states */}
            {galleries.length === 0 &&
                <EmptyComponent message="No galleries found.">
                    <Link to="/upload" className="button primary">Upload first files</Link>
                </EmptyComponent>
            }
            {galleries.length > 0 && visibleGalleries.length === 0 &&
                <EmptyComponent icon="search" message={`No gallery is called “${search}”`}/>
            }

            {/* gallery list */}
            <div className={view.grid ? 'media-grid' : 'media-list'} style={{ '--thumb-size': view.thumbSize + 'px' }}>
                {visibleGalleries.map((gallery) => (
                    <Link to={getGalleryPath(gallery.name)} key={gallery.name} className={view.grid ? 'tile gallery-tile' : 'row'}>
                        <ThumbnailComponent token={gallery.first_token} alt={gallery.name}/>
                        <span className={view.grid ? 'tile-label' : 'row-label'}>
                            <span className="media-name">{gallery.name}</span>
                            <span className="media-info">{formatMediaCounts(gallery.images_count, gallery.videos_count)}</span>
                        </span>
                    </Link>
                ))}
            </div>
        </div>
    )
}
