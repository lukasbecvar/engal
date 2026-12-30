import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'

// engal config
import { DEV_MODE } from '../config'

// engal utils
import { apiRequest, getApiUrl } from '../util/ApiUtils'
import { formatCount, formatSize, getGalleryPath } from '../util/MediaUtils'

// engal components
import IconComponent from './sub-component/IconComponent'
import LoadingComponent from './sub-component/LoadingComponent'
import ErrorMessageComponent from './error/ErrorMessageComponent'

/*
 * Media (images/videos) upload form component
*/
export default function UploadComponent() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const { galleries, reloadGalleries } = useOutletContext()

    // upload file list
    const [files, setFiles] = useState([])
    const fileInputRef = useRef(null)

    // upload states
    const [apiError, setApiError] = useState(null)
    const [error, setError] = useState(null)
    const [progress, setProgress] = useState(null)
    const [dragOver, setDragOver] = useState(false)
    const [uploadPolicy, setUploadPolicy] = useState(null)

    // gallery select data
    const [selectedGallery, setSelectedGallery] = useState(searchParams.get('name') ?? '')
    const [newGalleryName, setNewGalleryName] = useState('')
    const [isNewGallery, setIsNewGallery] = useState(galleries.length === 0)

    const uploading = progress !== null
    const totalSize = files.reduce((total, file) => total + file.size, 0)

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

    // add files to upload list
    const addFiles = (fileList) => {
        const newFiles = Array.from(fileList)
        setError(null)

        // file extension check
        const allowedExtensions = uploadPolicy.ALLOWED_FILE_EXTENSIONS.map((extension) => extension.toLowerCase())
        const invalidFile = newFiles.find((file) => !allowedExtensions.includes(file.name.split('.').pop().toLowerCase()))
        if (invalidFile) {
            setError(`File ${invalidFile.name} has an invalid extension.`)
            return
        }

        // file count check
        if (files.length + newFiles.length > uploadPolicy.MAX_FILES_COUNT) {
            setError(`Maximum number of allowable file uploads (${uploadPolicy.MAX_FILES_COUNT}) has been exceeded.`)
            return
        }

        setFiles([...files, ...newFiles])
    }

    // handle remove file from list
    const removeFile = (index) => {
        setFiles(files.filter((_, i) => i !== index))
    }

    // handle files dropped to the page
    const handleDrop = (event) => {
        event.preventDefault()
        setDragOver(false)
        if (!uploading) {
            addFiles(event.dataTransfer.files)
        }
    }

    // handle upload submit
    const handleSubmit = async (event) => {
        event.preventDefault()
        setError(null)

        // check file list set
        if (files.length < 1) {
            setError('Please add input files')
            return
        }

        // check if gallery name seted
        const galleryName = (isNewGallery ? newGalleryName : selectedGallery).trim()
        if (galleryName === '') {
            setError('Please select gallery name')
            return
        }

        // check file list size
        if (totalSize > uploadPolicy.MAX_FILES_SIZE * 1024 * 1024 * 1024) {
            setError(`Maximum file list size (${uploadPolicy.MAX_FILES_SIZE} GB) has been exceeded.`)
            return
        }

        // build request data
        const formData = new FormData()
        formData.append('gallery_name', galleryName)
        files.forEach((file) => formData.append('files[]', file))

        // main upload process
        setProgress(0)
        try {
            await axios.post(getApiUrl() + '/api/upload', formData, {
                withCredentials: true,
                onUploadProgress: (progressEvent) => {
                    setProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total))
                }
            })

            // preload thumbnails for gallery after upload
            apiRequest('/api/thumbnail/preload?gallery_name=' + encodeURIComponent(galleryName)).catch((error) => {
                if (DEV_MODE) {
                    console.log('Error to preload thumbnails: ' + error)
                }
            })

            await reloadGalleries()
            navigate(getGalleryPath(galleryName))
        } catch (error) {
            if (DEV_MODE) {
                console.log('Upload failed: ' + error)
            }
            setProgress(null)
            setError(error.response?.data?.message ?? 'Unknown upload error')
        }
    }

    // show error message component
    if (apiError !== null) {
        return <ErrorMessageComponent message={apiError}/>
    }

    // show loading component
    if (uploadPolicy === null) {
        return <LoadingComponent/>
    }

    return (
        <form className="page upload-page" onSubmit={handleSubmit}>
            <div className="page-header">
                <h1>Upload</h1>
            </div>

            {/* error message */}
            {error && <p className="message error" role="alert">{error}</p>}

            {/* gallery select */}
            <fieldset className="panel" disabled={uploading}>
                <label className="field">
                    <span className="field-label">Gallery</span>
                    {isNewGallery ? (
                        <input
                            type="text"
                            value={newGalleryName}
                            onChange={(event) => setNewGalleryName(event.target.value)}
                            placeholder="Enter new gallery name"
                            maxLength={uploadPolicy.MAX_GALLERY_NAME_LENGTH}
                        />
                    ) : (
                        <select value={selectedGallery} onChange={(event) => setSelectedGallery(event.target.value)}>
                            <option value="">Select gallery</option>
                            {galleries.map((gallery) => (
                                <option key={gallery.name} value={gallery.name}>{gallery.name}</option>
                            ))}
                        </select>
                    )}
                </label>
                {galleries.length > 0 &&
                    <button type="button" className="button outline" onClick={() => setIsNewGallery(!isNewGallery)}>
                        {isNewGallery ? 'Select existing' : 'New gallery'}
                    </button>
                }
            </fieldset>

            {/* file input */}
            <button
                type="button"
                className={`drop-zone ${dragOver ? 'drag-over' : ''}`}
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={(event) => {
                    event.preventDefault()
                    setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
            >
                <IconComponent name="upload" size={32}/>
                <span>Drop photos and videos here</span>
                <span className="media-info">or click to choose files</span>
            </button>
            <input
                ref={fileInputRef}
                className="display-none"
                type="file"
                multiple
                onChange={(event) => {
                    addFiles(event.target.files)
                    event.target.value = ''
                }}
            />

            {/* file list */}
            {files.length > 0 &&
                <div className="panel file-list">
                    {files.map((file, index) => (
                        <div key={index} className="file-item">
                            <span className="media-name">{file.name}</span>
                            <span className="media-info">{formatSize(file.size)}</span>
                            <button
                                type="button"
                                className="icon-button"
                                disabled={uploading}
                                onClick={() => removeFile(index)}
                                aria-label={'Remove ' + file.name}
                                title="Remove"
                            >
                                <IconComponent name="close" size={16}/>
                            </button>
                        </div>
                    ))}
                </div>
            }

            {/* progress and submit */}
            <div className="upload-footer">
                {uploading ? (
                    <div className="progress">
                        <span>{progress < 100 ? `Uploading files ${progress}%` : 'Data processing…'}</span>
                        <div className="progress-track">
                            <div className="progress-fill" style={{ width: progress + '%' }}/>
                        </div>
                    </div>
                ) : (
                    <span className="media-info">
                        {files.length > 0 && `${formatCount(files.length, 'file', 'files')} · ${formatSize(totalSize)}`}
                    </span>
                )}
                <button type="submit" className="button primary" disabled={uploading || files.length === 0}>Upload</button>
            </div>
        </form>
    )
}
