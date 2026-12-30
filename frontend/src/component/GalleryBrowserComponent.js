import { Link, useSearchParams } from 'react-router-dom'
import { useEffect, useMemo, useRef, useState } from 'react'

// light gallery styles
// Use bundle css without sourcemap references (avoids lightgallery SCSS warnings)
import 'lightgallery/css/lightgallery-bundle.min.css'

// light gallery components
import LightGallery from 'lightgallery/react'
import lgZoom from 'lightgallery/plugins/zoom'
import lgAutoplay from 'lightgallery/plugins/autoplay'
import lgThumbnail from 'lightgallery/plugins/thumbnail'
import lgFullscreen from 'lightgallery/plugins/fullscreen'

// engal config
import { DEV_MODE, ELEMENTS_PER_PAGE } from '../config'

// engal utils
import { apiRequest } from '../util/ApiUtils'
import { matchesSearch, useViewSettings } from '../util/ViewUtils'
import { formatMediaCounts, getContentUrl, getThumbnailUrl, getVideoPath, isImage, parseApiTime } from '../util/MediaUtils'

// engal components
import IconComponent from './sub-component/IconComponent'
import EmptyComponent from './sub-component/EmptyComponent'
import LoadingComponent from './sub-component/LoadingComponent'
import ToolbarComponent from './sub-component/ToolbarComponent'
import ErrorMessageComponent from './error/ErrorMessageComponent'
import ThumbnailComponent from './sub-component/ThumbnailComponent'

// supported media orders
const SORT_MODES = { default: 'Photos first', newest: 'Newest first', oldest: 'Oldest first', name: 'Name' }

// light gallery plugins (must be static, new array would restart the viewer)
const VIEWER_PLUGINS = [lgZoom, lgThumbnail, lgFullscreen, lgAutoplay]

/**
 * Component gallery browser with photo viewer
 */
export default function GalleryBrowserComponent() {
    const [searchParams] = useSearchParams()
    const galleryName = searchParams.get('name')

    // references
    const viewerRef = useRef(null)
    const loadMoreRef = useRef(null)

    // data states
    const [media, setMedia] = useState([])
    const [error, setError] = useState(null)
    const [loading, setLoading] = useState(true)

    // view states
    const [search, setSearch] = useState('')
    const [visibleCount, setVisibleCount] = useState(ELEMENTS_PER_PAGE)
    const [view, setView] = useViewSettings('gallery-view', SORT_MODES)

    // get gallery data
    useEffect(() => {
        let active = true
        const fetchData = async () => {
            setLoading(true)
            setError(null)
            setSearch('')
            setVisibleCount(ELEMENTS_PER_PAGE)
            try {
                const data = await apiRequest('/api/gallery/data?gallery_name=' + encodeURIComponent(galleryName ?? ''))
                if (active) {
                    setMedia(data.gallery_data)
                }
            } catch (error) {
                if (DEV_MODE) {
                    console.error('Error fetching gallery: ' + error)
                }
                if (active) {
                    setError('Unable to load gallery')
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }
        fetchData()
        return () => {
            active = false
        }
    }, [galleryName])

    // get media matching search in selected order
    const visibleMedia = useMemo(() => {
        const list = media.filter((item) => matchesSearch(item.name, search))
        switch (view.sort) {
        case 'newest':
            return list.sort((a, b) => parseApiTime(b.uploadTime) - parseApiTime(a.uploadTime))
        case 'oldest':
            return list.sort((a, b) => parseApiTime(a.uploadTime) - parseApiTime(b.uploadTime))
        case 'name':
            return list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        default:
            return list
        }
    }, [media, search, view.sort])

    // get photos for viewer
    const photos = useMemo(() => visibleMedia.filter(isImage), [visibleMedia])
    const viewerItems = useMemo(() => photos.map((photo) => {
        const caption = document.createElement('span')
        caption.textContent = photo.name
        return {
            src: getContentUrl(photo.token),
            thumb: getThumbnailUrl(photo.token),
            downloadUrl: getContentUrl(photo.token) + '&download=1',
            subHtml: caption.outerHTML
        }
    }), [photos])

    // render next elements when the end of list is near
    useEffect(() => {
        const element = loadMoreRef.current
        if (element === null) {
            return
        }
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                setVisibleCount((count) => count + ELEMENTS_PER_PAGE)
            }
        }, { rootMargin: '600px' })
        observer.observe(element)
        return () => observer.disconnect()
    }, [visibleCount, visibleMedia])

    // open photo viewer
    const openViewer = (item) => {
        viewerRef.current?.openGallery(photos.indexOf(item))
    }

    // open photo viewer and play all photos
    const startSlideshow = () => {
        const viewer = viewerRef.current
        if (viewer === null) {
            return
        }
        viewer.LGel.once('lgAfterOpen.slideshow', () => viewer.outer.find('.lg-autoplay-button').first().trigger('click'))
        viewer.openGallery(0)
    }

    // show loading component
    if (loading) {
        return <LoadingComponent/>
    }

    // show error message
    if (error) {
        return <ErrorMessageComponent message={error}/>
    }

    // media tile or row content
    const renderMedia = (item) => (
        <>
            <ThumbnailComponent token={item.token} alt={item.name}/>
            {!isImage(item) && <span className="play-badge"><IconComponent name="play"/></span>}
            {!isImage(item) && view.grid && <span className="length-badge">{item.length}</span>}
            <span className={view.grid ? 'tile-label' : 'row-label'}>
                <span className="media-name">{item.name}</span>
                {!view.grid && <span className="media-info">{isImage(item) ? 'Photo' : `Video · ${item.length}`}</span>}
            </span>
            {!view.grid && <span className="row-time">{item.uploadTime}</span>}
        </>
    )

    const photosCount = media.filter(isImage).length
    const itemClass = view.grid ? 'tile' : 'row'

    return (
        <div className="page">
            <div className="page-header">
                <h1 title={galleryName}>{galleryName}</h1>
                {photos.length > 0 &&
                    <button type="button" className="button" onClick={startSlideshow}>
                        <IconComponent name="presentation" size={18}/>
                        <span>Slideshow</span>
                    </button>
                }
                <Link to={'/upload?name=' + encodeURIComponent(galleryName)} className="button">
                    <IconComponent name="upload" size={18}/>
                    <span>Upload</span>
                </Link>
            </div>
            <ToolbarComponent
                info={formatMediaCounts(photosCount, media.length - photosCount)}
                search={search}
                onSearch={setSearch}
                searchPlaceholder="Search in gallery…"
                sortModes={SORT_MODES}
                view={view}
                onViewChange={setView}
            />

            {visibleMedia.length === 0 &&
                <EmptyComponent icon="search" message={`No photo or video is called “${search}”`}/>
            }

            {/* media list */}
            <div className={view.grid ? 'media-grid' : 'media-list'} style={{ '--thumb-size': view.thumbSize + 'px' }}>
                {visibleMedia.slice(0, visibleCount).map((item) => (
                    isImage(item) ? (
                        <button type="button" key={item.token} className={itemClass} onClick={() => openViewer(item)}>
                            {renderMedia(item)}
                        </button>
                    ) : (
                        <Link key={item.token} className={itemClass} to={getVideoPath(galleryName, item.token)}>
                            {renderMedia(item)}
                        </Link>
                    )
                ))}
            </div>
            {visibleCount < visibleMedia.length && <div ref={loadMoreRef} className="load-more"/>}

            {/* photo viewer */}
            <LightGallery
                licenseKey="open-source-license"
                plugins={VIEWER_PLUGINS}
                dynamic={true}
                dynamicEl={viewerItems}
                onInit={(detail) => {
                    viewerRef.current = detail.instance
                }}
                speed={150}
                preload={2}
                download={true}
                thumbWidth={72}
                thumbHeight="56px"
                thumbMargin={6}
                slideShowInterval={5000}
                progressBar={false}
                mobileSettings={{ controls: false, showCloseIcon: true, download: true }}
            />
        </div>
    )
}
