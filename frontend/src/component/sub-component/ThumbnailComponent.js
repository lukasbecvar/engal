import { useState } from 'react'

// engal utils
import { getThumbnailUrl } from '../../util/MediaUtils'

// engal components
import IconComponent from './IconComponent'

/**
 * Component lazy loaded media thumbnail
 */
export default function ThumbnailComponent({ token, alt = '' }) {
    // status state: loading, loaded, error
    const [status, setStatus] = useState(token ? 'loading' : 'error')

    return (
        <span className={`thumbnail ${status}`}>
            {status === 'error' ? <IconComponent name="images" size={28}/> :
                <img
                    src={getThumbnailUrl(token)}
                    alt={alt}
                    loading="lazy"
                    decoding="async"
                    onLoad={() => setStatus('loaded')}
                    onError={() => setStatus('error')}
                />
            }
        </span>
    )
}
