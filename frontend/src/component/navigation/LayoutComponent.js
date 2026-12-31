import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation, useSearchParams } from 'react-router-dom'

// engal config
import { APP_VERSION, DEV_MODE } from '../../config'

// engal utils
import { apiRequest } from '../../util/ApiUtils'
import { compareNames } from '../../util/ViewUtils'
import { formatCount, formatMediaCounts } from '../../util/MediaUtils'

// engal components
import SidebarComponent from './SidebarComponent'
import TitleBarComponent from './TitleBarComponent'
import LoadingComponent from '../sub-component/LoadingComponent'
import UploadStatusComponent from '../upload/UploadStatusComponent'
import ErrorMessageComponent from '../error/ErrorMessageComponent'

/**
 * Component shell around all pages of logged user
 */
export default function LayoutComponent() {
    const location = useLocation()
    const [searchParams] = useSearchParams()

    // data states
    const [userStatus, setUserStatus] = useState(null)
    const [galleries, setGalleries] = useState([])
    const [mediaVersion, setMediaVersion] = useState(0)

    // status states
    const [error, setError] = useState(null)
    const [loading, setLoading] = useState(true)
    const [menuOpen, setMenuOpen] = useState(false)

    // fetch data shared by all pages
    const reloadGalleries = useCallback(async () => {
        try {
            const [status, list] = await Promise.all([
                apiRequest('/api/user/status'),
                apiRequest('/api/gallery/list')
            ])
            setUserStatus(status)
            setGalleries(list.gallery_list.sort((a, b) => compareNames(a.name, b.name)))
        } catch (error) {
            if (DEV_MODE) {
                console.log('Error to fetch user data: ' + error)
            }
            setError('Unable to load galleries')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        reloadGalleries()
    }, [reloadGalleries])

    // refresh galleries and opened gallery after change made outside of it
    const handleMediaChanged = useCallback(() => {
        reloadGalleries()
        setMediaVersion((version) => version + 1)
    }, [reloadGalleries])

    // show loading
    if (loading) {
        return <LoadingComponent/>
    }

    // show error message
    if (error) {
        return <ErrorMessageComponent message={error}/>
    }

    // get name of the opened page
    const currentGallery = location.pathname === '/gallery' || location.pathname === '/video' ? searchParams.get('name') : null
    const pageName = location.pathname === '/upload' ? 'Upload' : currentGallery

    return (
        <div className="layout">
            <TitleBarComponent location={pageName} onMenuOpen={() => setMenuOpen(true)}/>
            <SidebarComponent
                galleries={galleries}
                mediaCount={userStatus.stats.images_count + userStatus.stats.videos_count}
                currentGallery={currentGallery}
                user={userStatus.user_status}
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                onChanged={handleMediaChanged}
            />
            <main className="content">
                <Outlet context={{ galleries, reloadGalleries, mediaVersion }}/>
            </main>
            <footer className="status-bar">
                <span>
                    {formatMediaCounts(userStatus.stats.images_count, userStatus.stats.videos_count)}
                    &nbsp; · &nbsp;{formatCount(galleries.length, 'gallery', 'galleries')}
                </span>
                <UploadStatusComponent onUploaded={handleMediaChanged}/>
                <span>Engal {APP_VERSION}</span>
            </footer>
        </div>
    )
}
