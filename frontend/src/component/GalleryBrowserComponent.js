import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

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
import { apiPost, apiRequest, deleteMedia } from '../util/ApiUtils'
import { compareNames, matchesSearch, useViewSettings } from '../util/ViewUtils'
import { formatCount, formatMediaCounts, getContentUrl, getGalleryPath, getThumbnailUrl, getVideoPath, isImage, parseApiTime } from '../util/MediaUtils'

// engal components
import IconComponent from './sub-component/IconComponent'
import EmptyComponent from './sub-component/EmptyComponent'
import DialogComponent from './sub-component/DialogComponent'
import RenameComponent from './sub-component/RenameComponent'
import ConfirmComponent from './sub-component/ConfirmComponent'
import LoadingComponent from './sub-component/LoadingComponent'
import ToolbarComponent from './sub-component/ToolbarComponent'
import ErrorMessageComponent from './error/ErrorMessageComponent'
import ThumbnailComponent from './sub-component/ThumbnailComponent'
import ContextMenuComponent, { getMenuPosition } from './sub-component/ContextMenuComponent'

// supported media orders
const SORT_MODES = { default: 'Photos first', newest: 'Newest first', oldest: 'Oldest first', name: 'Name' }

// light gallery plugins (must be static, new array would restart the viewer)
const VIEWER_PLUGINS = [lgZoom, lgThumbnail, lgFullscreen, lgAutoplay]

/**
 * Component gallery browser with photo viewer (without gallery name shows media from all galleries)
 */
export default function GalleryBrowserComponent() {
    const [searchParams] = useSearchParams()
    const galleryName = searchParams.get('name')
    const { reloadGalleries, mediaVersion } = useOutletContext()
    const navigate = useNavigate()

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

    // edit states (selected is null if selection is not active)
    const [selected, setSelected] = useState(null)
    const [renaming, setRenaming] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [deletingTokens, setDeletingTokens] = useState(null)
    const [renamingMedia, setRenamingMedia] = useState(null)
    const [actionError, setActionError] = useState(null)

    // context menu: { item, position }
    const [menu, setMenu] = useState(null)
    const closeMenu = useCallback(() => setMenu(null), [])

    // get url of media list
    const mediaPath = galleryName === null ? '/api/gallery/all' : '/api/gallery/data?gallery_name=' + encodeURIComponent(galleryName)

    // get gallery data
    useEffect(() => {
        let active = true
        const fetchData = async () => {
            setLoading(true)
            setError(null)
            setSearch('')
            setSelected(null)
            setRenaming(false)
            setRenamingMedia(null)
            setDeletingTokens(null)
            setActionError(null)
            setVisibleCount(ELEMENTS_PER_PAGE)
            try {
                const data = await apiRequest(mediaPath)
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
    }, [mediaPath])

    // add new media after upload finished in background
    const loadedVersionRef = useRef(mediaVersion)
    useEffect(() => {
        if (loadedVersionRef.current === mediaVersion) {
            return
        }
        loadedVersionRef.current = mediaVersion
        apiRequest(mediaPath).then((data) => setMedia(data.gallery_data)).catch(() => {})
    }, [mediaVersion, mediaPath])

    // get media matching search in selected order
    const visibleMedia = useMemo(() => {
        const list = media.filter((item) => matchesSearch(item.name, search))
        switch (view.sort) {
        case 'newest':
            return list.sort((a, b) => parseApiTime(b.uploadTime) - parseApiTime(a.uploadTime))
        case 'oldest':
            return list.sort((a, b) => parseApiTime(a.uploadTime) - parseApiTime(b.uploadTime))
        case 'name':
            return list.sort((a, b) => compareNames(a.name, b.name))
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

    // add or remove media from selection
    const toggleSelected = (item) => {
        const tokens = new Set(selected)
        if (!tokens.delete(item.token)) {
            tokens.add(item.token)
        }
        setSelected(tokens)
    }

    // open context menu of media
    const openMenu = (event, item) => {
        event.preventDefault()
        setMenu({ item, position: getMenuPosition(event) })
        if (selected && !selected.has(item.token)) {
            toggleSelected(item)
        }
    }

    // download original file
    const downloadMedia = (item) => {
        const link = document.createElement('a')
        link.href = getContentUrl(item.token) + '&download=1'
        link.download = item.name
        link.click()
    }

    // rename photo or video
    const renameMedia = async (newName) => {
        const { token } = renamingMedia
        await apiPost('/api/media/rename', { media_token: token, new_name: newName })
        setMedia((media) => media.map((item) => item.token === token ? { ...item, name: newName } : item))
        setRenamingMedia(null)
    }

    // delete media confirmed by user
    const deleteConfirmed = async () => {
        const deleted = new Set()
        setDeleting(true)
        setActionError(null)
        try {
            await deleteMedia(deletingTokens, (tokens) => tokens.forEach((token) => deleted.add(token)))
            setSelected(null)
        } catch (error) {
            setSelected(new Set(deletingTokens.filter((token) => !deleted.has(token))))
            setActionError('Unable to delete media: ' + error.message)
        }
        setDeleting(false)
        setDeletingTokens(null)
        reloadGalleries()

        // empty gallery does not exist
        const remaining = media.filter((item) => !deleted.has(item.token))
        setMedia(remaining)
        if (remaining.length === 0) {
            navigate('/', { replace: true })
        }
    }

    // rename opened gallery
    const renameGallery = async (newName) => {
        await apiPost('/api/gallery/rename', { gallery_name: galleryName, new_name: newName })
        reloadGalleries()
        navigate(getGalleryPath(newName), { replace: true })
    }

    // start hiding of viewer controls (viewer stops it on every slide until the mouse is moved)
    const hideViewerControls = () => {
        const outer = viewerRef.current?.outer
        if (outer && !outer.hasClass('lg-hide-items')) {
            outer.trigger('mousemove.lg')
        }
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
            {selected && <span className="select-badge"><IconComponent name={selected.has(item.token) ? 'check' : null} size={16}/></span>}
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
                {renaming ? (
                    <RenameComponent name={galleryName} label="Gallery name" onSave={renameGallery} onCancel={() => setRenaming(false)}/>
                ) : selected ? (
                    <>
                        <h1>{formatCount(selected.size, 'item', 'items')} selected</h1>
                        <button type="button" className="button" onClick={() => setSelected(new Set(visibleMedia.map((item) => item.token)))}>
                            <IconComponent name="check-circle" size={18}/>
                            <span>Select all</span>
                        </button>
                        <button type="button" className="button danger-text" disabled={selected.size === 0} onClick={() => setDeletingTokens([...selected])}>
                            <IconComponent name="trash" size={18}/>
                            <span>Delete</span>
                        </button>
                        <button type="button" className="button" onClick={() => setSelected(null)}>
                            <IconComponent name="close" size={18}/>
                            <span>Cancel</span>
                        </button>
                    </>
                ) : (
                    <>
                        <h1 title={galleryName}>{galleryName ?? 'All photos'}</h1>
                        {photos.length > 0 &&
                            <button type="button" className="button" onClick={startSlideshow}>
                                <IconComponent name="presentation" size={18}/>
                                <span>Slideshow</span>
                            </button>
                        }
                        {galleryName !== null &&
                            <button type="button" className="button" onClick={() => setRenaming(true)}>
                                <IconComponent name="edit" size={18}/>
                                <span>Rename</span>
                            </button>
                        }
                        {media.length > 0 &&
                            <button type="button" className="button" onClick={() => setSelected(new Set())}>
                                <IconComponent name="check-circle" size={18}/>
                                <span>Select</span>
                            </button>
                        }
                        <Link to={galleryName === null ? '/upload' : '/upload?name=' + encodeURIComponent(galleryName)} className="button">
                            <IconComponent name="upload" size={18}/>
                            <span>Upload</span>
                        </Link>
                    </>
                )}
            </div>
            {actionError && <p className="action-error" role="alert">{actionError}</p>}
            <ToolbarComponent
                info={formatMediaCounts(photosCount, media.length - photosCount)}
                search={search}
                onSearch={setSearch}
                searchPlaceholder={galleryName === null ? 'Search in all photos…' : 'Search in gallery…'}
                sortModes={SORT_MODES}
                view={view}
                onViewChange={setView}
            />

            {/* empty states */}
            {media.length === 0 &&
                <EmptyComponent message="No photos found.">
                    <Link to="/upload" className="button primary">Upload first files</Link>
                </EmptyComponent>
            }
            {media.length > 0 && visibleMedia.length === 0 &&
                <EmptyComponent icon="search" message={`No photo or video is called “${search}”`}/>
            }

            {/* media list */}
            <div className={view.grid ? 'media-grid' : 'media-list'} style={{ '--thumb-size': view.thumbSize + 'px' }}>
                {visibleMedia.slice(0, visibleCount).map((item) => (
                    selected ? (
                        <button
                            type="button"
                            key={item.token}
                            className={`${itemClass} ${selected.has(item.token) ? 'selected' : ''}`}
                            aria-pressed={selected.has(item.token)}
                            onClick={() => toggleSelected(item)}
                            onContextMenu={(event) => openMenu(event, item)}
                        >
                            {renderMedia(item)}
                        </button>
                    ) : isImage(item) ? (
                        <button
                            type="button"
                            key={item.token}
                            className={itemClass}
                            onClick={() => openViewer(item)}
                            onContextMenu={(event) => openMenu(event, item)}
                        >
                            {renderMedia(item)}
                        </button>
                    ) : (
                        <Link
                            key={item.token}
                            className={itemClass}
                            to={getVideoPath(item.galleryName, item.token)}
                            onContextMenu={(event) => openMenu(event, item)}
                        >
                            {renderMedia(item)}
                        </Link>
                    )
                ))}
            </div>
            {visibleCount < visibleMedia.length && <div ref={loadMoreRef} className="load-more"/>}

            {/* context menu */}
            {menu !== null &&
                <ContextMenuComponent position={menu.position} onClose={closeMenu} items={selected ? [
                    { icon: 'check-circle', label: 'Select all', onClick: () => setSelected(new Set(visibleMedia.map((item) => item.token))) },
                    { icon: 'close', label: 'Cancel selection', onClick: () => setSelected(null) },
                    { icon: 'trash', label: `Delete ${formatCount(selected.size, 'item', 'items')}`, danger: true, onClick: () => setDeletingTokens([...selected]) }
                ] : [
                    {
                        icon: isImage(menu.item) ? 'maximize' : 'play',
                        label: isImage(menu.item) ? 'Open' : 'Play',
                        onClick: () => isImage(menu.item) ? openViewer(menu.item) : navigate(getVideoPath(menu.item.galleryName, menu.item.token))
                    },
                    galleryName === null && { icon: 'folder', label: 'Go to gallery', onClick: () => navigate(getGalleryPath(menu.item.galleryName)) },
                    { icon: 'download', label: 'Download', onClick: () => downloadMedia(menu.item) },
                    { icon: 'edit', label: 'Rename', onClick: () => setRenamingMedia(menu.item) },
                    { icon: 'check-circle', label: 'Select', onClick: () => setSelected(new Set([menu.item.token])) },
                    { icon: 'trash', label: 'Delete', danger: true, onClick: () => setDeletingTokens([menu.item.token]) }
                ]}/>
            }

            {/* rename of photo or video */}
            {renamingMedia !== null &&
                <DialogComponent title={isImage(renamingMedia) ? 'Rename photo' : 'Rename video'} onCancel={() => setRenamingMedia(null)}>
                    <RenameComponent name={renamingMedia.name} label="Name" onSave={renameMedia} onCancel={() => setRenamingMedia(null)}/>
                </DialogComponent>
            }

            {/* delete confirmation */}
            {deletingTokens !== null &&
                <ConfirmComponent
                    title={deletingTokens.length === 1 ?
                        `Delete “${media.find((item) => item.token === deletingTokens[0])?.name}”?` :
                        `Delete ${deletingTokens.length} items?`
                    }
                    message="Photos and videos will be permanently deleted from the storage."
                    confirmLabel="Delete"
                    busy={deleting}
                    onConfirm={deleteConfirmed}
                    onCancel={() => setDeletingTokens(null)}
                />
            }

            {/* photo viewer */}
            <LightGallery
                licenseKey="open-source-license"
                plugins={VIEWER_PLUGINS}
                dynamic={true}
                dynamicEl={viewerItems}
                onInit={(detail) => {
                    viewerRef.current = detail.instance
                }}
                onAfterSlide={hideViewerControls}
                speed={150}
                preload={2}
                download={true}
                allowMediaOverlap={true}
                showBarsAfter={0}
                hideBarsDelay={3000}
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
