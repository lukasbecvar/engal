import axios from 'axios'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

// engal config
import { DEV_MODE, UPLOAD_CONCURRENCY } from '../../config'

// engal utils
import { apiRequest, getApiUrl } from '../../util/ApiUtils'

const UploadContext = createContext(null)

/**
 * Hook for access to the upload queue
 *
 * @returns {Object} - The upload state and functions
 */
export function useUpload() {
    return useContext(UploadContext)
}

/**
 * Component keeping the upload queue, so upload continues while user browses other pages
 */
export default function UploadProvider({ children }) {
    // file list: { id, file, status (waiting, uploading, error), progress (0 - 1), error }
    const [items, setItems] = useState([])

    // running upload: { gallery, startTime, filesCount, totalSize, doneCount, doneSize }
    const [batch, setBatch] = useState(null)

    // result of the last upload: { gallery, doneCount, failedCount, canceled }
    const [result, setResult] = useState(null)

    // references
    const nextIdRef = useRef(0)
    const controllerRef = useRef(null)

    // warn before closing of the page, stop upload on logout
    const uploading = batch !== null
    useEffect(() => {
        if (!uploading) {
            return
        }
        const handleUnload = (event) => event.preventDefault()
        window.addEventListener('beforeunload', handleUnload)
        return () => window.removeEventListener('beforeunload', handleUnload)
    }, [uploading])
    useEffect(() => () => controllerRef.current?.abort(), [])

    const updateItem = useCallback((id, changes) => {
        setItems((items) => items.map((item) => item.id === id ? { ...item, ...changes } : item))
    }, [])

    const addFiles = useCallback((files) => {
        setResult(null)
        setItems((items) => [
            ...items,
            ...files.map((file) => ({ id: nextIdRef.current++, file, status: 'waiting', progress: 0, error: null }))
        ])
    }, [])

    const removeItem = useCallback((id) => setItems((items) => items.filter((item) => item.id !== id)), [])
    const clearItems = useCallback(() => setItems([]), [])
    const clearResult = useCallback(() => setResult(null), [])
    const cancelUpload = useCallback(() => controllerRef.current?.abort(), [])

    // upload all files from list, every file has own request
    const startUpload = async (gallery) => {
        const queue = [...items]
        const controller = new AbortController()
        controllerRef.current = controller
        let doneCount = 0
        let failedCount = 0

        setResult(null)
        setItems(queue.map((item) => ({ ...item, status: 'waiting', progress: 0, error: null })))
        setBatch({
            gallery,
            startTime: Date.now(),
            filesCount: queue.length,
            totalSize: queue.reduce((total, item) => total + item.file.size, 0),
            doneCount: 0,
            doneSize: 0
        })

        const uploadItem = async ({ id, file }) => {
            const formData = new FormData()
            formData.append('gallery_name', gallery)
            formData.append('files[]', file)

            updateItem(id, { status: 'uploading' })
            try {
                await axios.post(getApiUrl() + '/api/upload', formData, {
                    signal: controller.signal,
                    withCredentials: true,
                    onUploadProgress: ({ loaded, total }) => updateItem(id, { progress: total ? loaded / total : 0 })
                })
                doneCount++
                setBatch((batch) => ({ ...batch, doneCount: batch.doneCount + 1, doneSize: batch.doneSize + file.size }))
                removeItem(id)
            } catch (error) {
                if (axios.isCancel(error)) {
                    updateItem(id, { status: 'waiting', progress: 0 })
                    return
                }
                if (DEV_MODE) {
                    console.log('Upload failed: ' + error)
                }
                failedCount++
                updateItem(id, { status: 'error', progress: 0, error: error.response?.data?.message ?? 'Connection error' })
            }
        }

        // process queue by more workers at once
        const processQueue = async () => {
            while (queue.length > 0 && !controller.signal.aborted) {
                await uploadItem(queue.shift())
            }
        }
        await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, processQueue))

        // preload thumbnails for gallery after upload
        if (doneCount > 0) {
            apiRequest('/api/thumbnail/preload?gallery_name=' + encodeURIComponent(gallery)).catch((error) => {
                if (DEV_MODE) {
                    console.log('Error to preload thumbnails: ' + error)
                }
            })
        }
        setBatch(null)
        setResult({ gallery, doneCount, failedCount, canceled: controller.signal.aborted })
    }

    // get progress of the running upload
    const stats = useMemo(() => {
        if (batch === null) {
            return null
        }
        const sentSize = items.reduce((total, item) => total + item.file.size * item.progress, batch.doneSize)
        const speed = sentSize / Math.max((Date.now() - batch.startTime) / 1000, 0.5)
        return {
            ...batch,
            sentSize,
            speed,
            percent: batch.totalSize > 0 ? Math.min(100, Math.floor(sentSize / batch.totalSize * 100)) : 0,
            remaining: speed > 0 ? (batch.totalSize - sentSize) / speed : Infinity
        }
    }, [batch, items])

    const value = { items, stats, result, uploading, addFiles, removeItem, clearItems, clearResult, startUpload, cancelUpload }
    return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>
}
