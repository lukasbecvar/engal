// engal utils
import { DELETE_BATCH_SIZE, DEV_MODE } from "../config"

/**
 * Get url of the configured API
 * @returns {string|null} - The API url or null if it is not set.
 */
export function getApiUrl() {
    return localStorage.getItem('api-url')
}

/**
 * Send authenticated request to the API.
 * @param {string} path - The API path.
 * @param {Object} options - The fetch options.
 * @returns {Object} - The response data.
 * @throws {Error} - If the request is not successful.
 */
export async function apiRequest(path, options = {}) {
    const response = await fetch(getApiUrl() + path, {
        credentials: 'include',
        headers: { 'Accept': 'application/json' },
        ...options
    })

    // login expired, app start shows login form
    if (response.status === 401) {
        window.location.href = '/'
    }

    const data = await response.json()
    if (!response.ok || data.status !== 'success') {
        throw new Error(data.message ?? 'Unknown error')
    }
    return data
}

/**
 * Send form data to the API.
 * @param {string} path - The API path.
 * @param {Object} data - The form values, arrays are sent as name[].
 * @returns {Object} - The response data.
 * @throws {Error} - If the request is not successful.
 */
export function apiPost(path, data) {
    const formData = new FormData()
    Object.entries(data).forEach(([name, value]) => {
        if (Array.isArray(value)) {
            value.forEach((item) => formData.append(name + '[]', item))
        } else {
            formData.append(name, value)
        }
    })
    return apiRequest(path, { method: 'POST', body: formData })
}

/**
 * Checks if the API at the specified URL is available.
 * @param {string} url - The URL of the API.
 * @returns {boolean} - True if the API is available, false otherwise.
 */
export async function isApiAvailable(url) {
    try {
        const response = await fetch(url, { method: 'HEAD' })
        if (response.ok) {
            return true
        } else {
            return false
        }
    } catch (error) {
        return false
    }
}

/**
 * Retrieves the status of the API at the specified URL.
 * @param {string} url - The URL of the API.
 * @returns {Object} - An object containing the status, message, and backend version of the API.
 */
export async function getApiStatus(url) {
    try {
        const response = await fetch(url)
        
        // check if the response is OK and the content type is JSON
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
            if (DEV_MODE) {
                console.log("API connection error: Unknown error")
            }
            return {
                status: 'error',
                message: 'Unknown error',
                backend_version: null
            }
        } else {
            const data = await response.json()
        
            // check if the response contains the required fields
            if (data.status === "success") {
                return {
                    status: 'success',
                    message: data.message,
                    backend_version: data.backend_version
                }
            } else {
                return {
                    status: 'error',
                    message: data.message,
                    backend_version: null
                }
            }    
        }
    } catch (error) {
        if (DEV_MODE) {
            console.log("API connection error: Unknown error")
        }
        return {
            status: 'error',
            message: 'Unknown error',
            backend_version: null
        }
    }
}

/**
 * Delete media (api accepts limited count of media in one request)
 *
 * @param {string[]} tokens - The media tokens
 * @param {Function} [onDeleted] - The function called with tokens of every deleted part
 */
export async function deleteMedia(tokens, onDeleted) {
    for (let i = 0; i < tokens.length; i += DELETE_BATCH_SIZE) {
        const batch = tokens.slice(i, i + DELETE_BATCH_SIZE)
        await apiPost('/api/media/delete', { tokens: batch })
        onDeleted?.(batch)
    }
}
