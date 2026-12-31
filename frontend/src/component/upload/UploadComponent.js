import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'

// engal config
import { DEV_MODE } from '../../config'

// engal utils
import { apiRequest } from '../../util/ApiUtils'
import { compareNames } from '../../util/ViewUtils'
import { formatCount, formatSize, getGalleryPath } from '../../util/MediaUtils'
import { checkFiles, formatRemaining, readDroppedFiles } from '../../util/UploadUtils'

// engal components
import { useUpload } from './UploadProvider'
import UploadItemComponent from './UploadItemComponent'
import IconComponent from '../sub-component/IconComponent'
import LoadingComponent from '../sub-component/LoadingComponent'
import ErrorMessageComponent from '../error/ErrorMessageComponent'

/**
 * Component media (images/videos) upload page
 */
export default function UploadComponent() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const { galleries } = useOutletContext()
    const { items, stats, result, uploading, addFiles, removeItem, clearItems, clearResult, startUpload, cancelUpload } = useUpload()

    // references
    const fileInputRef = useRef(null)
    const folderInputRef = useRef(null)

    // form states
    const [uploadPolicy, setUploadPolicy] = useState(null)
    const [apiError, setApiError] = useState(null)
    const [error, setError] = useState(null)
    const [notices, setNotices] = useState([])
    const [dragOver, setDragOver] = useState(false)
    const [galleryName, setGalleryName] = useState(stats?.gallery ?? result?.gallery ?? searchParams.get('name') ?? '')

    const trimmedName = galleryName.trim()
    const isExisting = galleries.some((gallery) => gallery.name === trimmedName)
    const totalSize = items.reduce((total, item) => total + item.file.size, 0)
    const failedCount = items.filter((item) => item.status === 'error').length

    // get backend upload policy config
    useEffect(() => {
        apiRequest('/api/upload/config/policy')
            .then((data) => setUploadPolicy(data.policy))
            .catch((error) => {
                if (DEV_MODE) {
                    console.log('Error to get upload policy: ' + error)
                }
                setApiError('Error to get upload policy')
            })
    }, [])

    // open gallery after successful upload
    useEffect(() => {
        if (result !== null && result.doneCount > 0 && result.failedCount === 0 && !result.canceled) {
            clearResult()
            navigate(getGalleryPath(result.gallery))
        }
    }, [result, clearResult, navigate])

    // add files to upload list, folder name is used as gallery name
    const handleFiles = useCallback((files, folder = null) => {
        if (uploadPolicy === null || uploading || files.length === 0) {
            return
        }
        const { accepted, messages } = checkFiles(files, items.map((item) => item.file), uploadPolicy)
        setError(null)
        setNotices(messages)
        addFiles(accepted.sort((a, b) => compareNames(a.name, b.name)))
        if (folder !== null && accepted.length > 0) {
            setGalleryName((name) => name.trim() === '' ? folder.slice(0, uploadPolicy.MAX_GALLERY_NAME_LENGTH) : name)
        }
    }, [uploadPolicy, uploading, items, addFiles])

    // files can be dropped anywhere on the page or pasted from clipboard
    useEffect(() => {
        const hasFiles = (event) => event.dataTransfer?.types.includes('Files')
        const handleDragOver = (event) => {
            if (hasFiles(event)) {
                event.preventDefault()
                setDragOver(true)
            }
        }
        const handleDragLeave = (event) => {
            // null means that the cursor left the window
            if (event.relatedTarget === null) {
                setDragOver(false)
            }
        }
        const handleDrop = async (event) => {
            if (!hasFiles(event)) {
                return
            }
            event.preventDefault()
            setDragOver(false)
            try {
                const { files, folder } = await readDroppedFiles(event.dataTransfer)
                handleFiles(files, folder)
            } catch (error) {
                setError('Unable to read dropped files')
            }
        }
        const handlePaste = (event) => handleFiles(Array.from(event.clipboardData?.files ?? []))

        window.addEventListener('dragover', handleDragOver)
        window.addEventListener('dragleave', handleDragLeave)
        window.addEventListener('drop', handleDrop)
        window.addEventListener('paste', handlePaste)
        return () => {
            window.removeEventListener('dragover', handleDragOver)
            window.removeEventListener('dragleave', handleDragLeave)
            window.removeEventListener('drop', handleDrop)
            window.removeEventListener('paste', handlePaste)
        }
    }, [handleFiles])

    // handle files selected by input
    const handleInput = (event) => {
        const files = Array.from(event.target.files)
        const folder = files[0]?.webkitRelativePath.split('/')[0]
        handleFiles(files, folder ? folder : null)
        event.target.value = ''
    }

    // handle upload submit
    const handleSubmit = (event) => {
        event.preventDefault()
        if (trimmedName === '') {
            setError('Please enter gallery name')
            return
        }
        setError(null)
        setNotices([])
        startUpload(trimmedName)
    }

    // show error message component
    if (apiError !== null) {
        return <ErrorMessageComponent message={apiError}/>
    }

    // show loading component
    if (uploadPolicy === null) {
        return <LoadingComponent/>
    }

    // upload can be disabled in backend config
    if (uploadPolicy.FILE_UPLOAD_STATUS !== 'true') {
        return <ErrorMessageComponent message="File upload is disabled by server admin"/>
    }

    return (
        <form className="page upload-page" onSubmit={handleSubmit}>
            <div className="page-header">
                <h1>Upload</h1>
            </div>

            {/* messages */}
            {error && <p className="message error" role="alert">{error}</p>}
            {result !== null && (result.failedCount > 0 || result.canceled) &&
                <p className={`message ${result.failedCount > 0 ? 'error' : 'info'}`} role="status">
                    {result.canceled ? 'Upload canceled. ' : ''}
                    {formatCount(result.doneCount, 'file', 'files')} uploaded
                    {result.failedCount > 0 && `, ${result.failedCount} failed`}
                    {result.doneCount > 0 && <>. <Link to={getGalleryPath(result.gallery)} onClick={clearResult}>Open gallery</Link></>}
                </p>
            }
            {notices.length > 0 && <p className="message info" role="status">{notices.join(' · ')}</p>}

            {/* gallery name */}
            <label className="field">
                <span className="field-label">Gallery</span>
                <input
                    type="text"
                    list="gallery-names"
                    value={galleryName}
                    placeholder="Choose existing gallery or enter new name"
                    maxLength={uploadPolicy.MAX_GALLERY_NAME_LENGTH}
                    disabled={uploading}
                    autoComplete="off"
                    onChange={(event) => setGalleryName(event.target.value)}
                />
                <datalist id="gallery-names">
                    {galleries.map((gallery) => <option key={gallery.name} value={gallery.name}/>)}
                </datalist>
                <span className="media-info">
                    {trimmedName === '' ? '\u00a0' : isExisting ? 'Files will be added to this gallery' : 'New gallery will be created'}
                </span>
            </label>

            {/* file list */}
            {items.length > 0 &&
                <ul className="upload-list">
                    {items.map((item) => (
                        <UploadItemComponent key={item.id} item={item} disabled={uploading} onRemove={removeItem}/>
                    ))}
                </ul>
            }

            {/* file input, under the list of added files */}
            {!uploading &&
                <div className={`drop-zone ${items.length > 0 ? 'compact' : ''}`}>
                    <IconComponent name="upload" size={items.length > 0 ? 22 : 34}/>
                    <span>Drop photos, videos or folders anywhere on this page</span>
                    <div className="drop-buttons">
                        <button type="button" className="button outline" onClick={() => fileInputRef.current?.click()}>Choose files</button>
                        <button type="button" className="button outline" onClick={() => folderInputRef.current?.click()}>Choose folder</button>
                    </div>
                </div>
            }
            <input ref={fileInputRef} className="display-none" type="file" accept="image/*,video/*" multiple onChange={handleInput}/>
            <input ref={folderInputRef} className="display-none" type="file" webkitdirectory="" onChange={handleInput}/>

            {/* progress and submit */}
            {uploading ? (
                <div className="upload-footer">
                    <div className="progress" role="status">
                        <span>
                            {stats.doneCount} of {stats.filesCount} files · {formatSize(stats.sentSize)} of {formatSize(stats.totalSize)}
                            {stats.sentSize > 0 && ` · ${formatSize(stats.speed)}/s · ${formatRemaining(stats.remaining)}`}
                        </span>
                        <div className="progress-track">
                            <div className="progress-fill" style={{ width: stats.percent + '%' }}/>
                        </div>
                        <span>You can browse other pages, upload will continue.</span>
                    </div>
                    <button type="button" className="button outline" onClick={cancelUpload}>Cancel</button>
                </div>
            ) : items.length > 0 &&
                <div className="upload-footer">
                    <span className="media-info">{formatCount(items.length, 'file', 'files')} · {formatSize(totalSize)}</span>
                    <div className="drop-buttons">
                        <button type="button" className="button" onClick={clearItems}>Clear</button>
                        <button type="submit" className="button primary">
                            {failedCount === items.length ? 'Retry' : `Upload ${formatCount(items.length, 'file', 'files')}`}
                        </button>
                    </div>
                </div>
            }

            {/* shown while files are dragged over the page */}
            {dragOver && !uploading &&
                <div className="drop-overlay">
                    <IconComponent name="upload" size={48}/>
                    <span>Drop files to add them</span>
                </div>
            }
        </form>
    )
}
