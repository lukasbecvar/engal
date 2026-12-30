import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'

// engal components
import UploadComponent from './component/UploadComponent'
import LogoutComponent from './component/auth/LogoutComponent'
import DashboardComponent from './component/DashboardComponent'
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
                <Route element={<LayoutComponent/>}>
                    {/* default components */}
                    <Route path="/" element={<DashboardComponent/>}/>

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
