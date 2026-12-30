import React, { useState } from 'react'

// engal utils
import { isValidUrl, normalizeUrl } from '../util/UrlUtil'
import { getApiStatus, isApiAvailable } from '../util/ApiUtils'

// engal components
import AuthHeaderComponent from './sub-component/AuthHeaderComponent'

/**
 * Component API url setup
 */
export default function SetupComponent() {
    // input state
    const [apiUrl, setApiUrl] = useState('')

    // status state
    const [error, setError] = useState('')

    // submit url set
    const handleSubmit = async (event) => {
        event.preventDefault()

        const normalizedUrl = normalizeUrl(apiUrl)

        // check if url is valid
        if (!isValidUrl(normalizedUrl)) {
            setError('Invalid URL')
            return
        }

        // check if API is available
        if (await isApiAvailable(normalizedUrl)) {
            // get api response
            let apiResponse = await getApiStatus(normalizedUrl)

            // check response
            if (apiResponse.status == 'success') {
                localStorage.setItem('api-url', normalizedUrl)
                window.location.reload()
            } else {
                setError(apiResponse.message)
            }
        } else {
            setError('API connection error')
        }
    }

    // render setup form component view
    return (
        <div className="auth-container">
            <form onSubmit={handleSubmit} className="auth-form">
                <AuthHeaderComponent title="Connect to API"/>

                {/* error message box */}
                {error && <p className="message error" role="alert">{error}</p>}

                {/* api url set form */}
                <label className="field">
                    <span className="field-label">API URL</span>
                    <input
                        type="text"
                        placeholder="http://localhost:1337"
                        value={apiUrl}
                        autoFocus
                        onChange={(event) => setApiUrl(event.target.value)}
                    />
                </label>
                <button type="submit" className="button primary">Connect</button>
            </form>
        </div>
    )
}
