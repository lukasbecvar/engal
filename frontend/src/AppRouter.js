import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'

// engal components
import UploadProvider from './component/upload/UploadProvider'
import UploadComponent from './component/upload/UploadComponent'
import LogoutComponent from './component/auth/LogoutComponent'
import NotFoundComponent from './component/error/NotFoundComponent'
import LayoutComponent from './component/navigation/LayoutComponent'
import VideoPlayerComponent from './component/VideoPlayerComponent'
import GalleryBrowserComponent from './component/GalleryBrowserComponent'

/**
 * Component defining the routing structure of the application.
 */
export default function AppRouter() {
    return (
        <Router>
            <Routes>
                {/* logout component */}
                <Route path="/logout" element={<LogoutComponent/>}/>

                {/* pages with shared layout */}
                <Route element={<UploadProvider><LayoutComponent/></UploadProvider>}>
                    {/* photos from all galleries */}
                    <Route path="/" element={<GalleryBrowserComponent/>}/>

                    {/* upload component */}
                    <Route path="/upload" element={<UploadComponent/>}/>

                    {/* gallery browser */}
                    <Route path="/gallery" element={<GalleryBrowserComponent/>}/>

                    {/* video player */}
                    <Route path="/video" element={<VideoPlayerComponent/>}/>
                </Route>

                {/* not found component */}
                <Route path="*" element={<NotFoundComponent/>}/>
            </Routes>
        </Router>
    )
}
