import { memo, useEffect, useState } from 'react'

// engal utils
import { formatSize } from '../../util/MediaUtils'

// engal components
import IconComponent from '../sub-component/IconComponent'

/**
 * Component one file in the upload list
 */
export default memo(function UploadItemComponent({ item, disabled, onRemove }) {
    const { file, status, progress, error } = item
    const [preview, setPreview] = useState(null)

    // create preview directly from the local file
    useEffect(() => {
        if (!file.type.startsWith('image/')) {
            return
        }
        const url = URL.createObjectURL(file)
        setPreview(url)
        return () => URL.revokeObjectURL(url)
    }, [file])

    return (
        <li className={`upload-item ${status}`} title={error ?? file.name}>
            <div className="upload-preview">
                {preview !== null ?
                    <img src={preview} alt="" loading="lazy" decoding="async" onError={() => setPreview(null)}/> :
                    <IconComponent name={file.type.startsWith('image/') ? 'images' : 'play'} size={28}/>
                }
                {status === 'uploading' &&
                    <div className="upload-overlay">
                        <span>{progress < 1 ? Math.floor(progress * 100) + '%' : 'Processing…'}</span>
                        <div className="progress-track">
                            <div className="progress-fill" style={{ width: progress * 100 + '%' }}/>
                        </div>
                    </div>
                }
                {!disabled &&
                    <button type="button" className="upload-remove" onClick={() => onRemove(item.id)} aria-label={'Remove ' + file.name} title="Remove">
                        <IconComponent name="close" size={14}/>
                    </button>
                }
            </div>
            <span className="media-name">{file.name}</span>
            <span className="media-info">{error ?? formatSize(file.size)}</span>
        </li>
    )
})
