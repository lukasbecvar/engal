import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'

// engal utils
import { formatCount, getGalleryPath } from '../../util/MediaUtils'

// engal components
import { useUpload } from './UploadProvider'
import IconComponent from '../sub-component/IconComponent'

/**
 * Component upload progress in the status bar
 */
export default function UploadStatusComponent({ onUploaded }) {
    const { stats, result, clearResult } = useUpload()
    const location = useLocation()

    // show new media after upload
    const handledResultRef = useRef(null)
    useEffect(() => {
        if (result !== null && result !== handledResultRef.current && result.doneCount > 0) {
            onUploaded()
        }
        handledResultRef.current = result
    }, [result, onUploaded])

    // upload page has own progress
    if (location.pathname === '/upload') {
        return null
    }

    // running upload
    if (stats !== null) {
        return (
            <Link to="/upload" className="upload-status">
                <span>Uploading {stats.doneCount} / {stats.filesCount}</span>
                <span className="progress-track">
                    <span className="progress-fill" style={{ width: stats.percent + '%' }}/>
                </span>
                <span>{stats.percent}%</span>
            </Link>
        )
    }

    // failed upload
    if (result !== null && result.failedCount > 0) {
        return <Link to="/upload" className="upload-status error">{formatCount(result.failedCount, 'file', 'files')} failed to upload</Link>
    }

    // finished upload
    if (result !== null && result.doneCount > 0) {
        return (
            <Link to={getGalleryPath(result.gallery)} className="upload-status" onClick={clearResult}>
                <IconComponent name="check" size={14}/>
                <span>{formatCount(result.doneCount, 'file', 'files')} uploaded to {result.gallery}</span>
            </Link>
        )
    }

    return null
}
