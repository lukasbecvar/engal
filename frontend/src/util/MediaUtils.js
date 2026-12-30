// engal utils
import { getApiUrl } from './ApiUtils'

/**
 * Get url of media thumbnail
 *
 * @param {string} token - The media token
 * @returns {string} - The thumbnail url
 */
export function getThumbnailUrl(token) {
    return `${getApiUrl()}/api/thumbnail?token=${encodeURIComponent(token)}`
}

/**
 * Get url of media content
 *
 * @param {string} token - The media token
 * @returns {string} - The content url
 */
export function getContentUrl(token) {
    return `${getApiUrl()}/api/media/content?media_token=${encodeURIComponent(token)}`
}

/**
 * Get app path of gallery page
 *
 * @param {string} name - The gallery name
 * @returns {string} - The gallery path
 */
export function getGalleryPath(name) {
    return '/gallery?name=' + encodeURIComponent(name)
}

/**
 * Get app path of video player page
 *
 * @param {string} galleryName - The gallery name
 * @param {string} token - The video token
 * @returns {string} - The video player path
 */
export function getVideoPath(galleryName, token) {
    return `/video?media_token=${encodeURIComponent(token)}&name=${encodeURIComponent(galleryName)}`
}

/**
 * Check if media is image
 *
 * @param {Object} media - The media data
 * @returns {boolean} - True if media is image, false otherwise
 */
export function isImage(media) {
    return media.type.includes('image')
}

/**
 * Format number with a noun
 *
 * @param {number} count - The number of items
 * @param {string} singular - The noun for one item
 * @param {string} plural - The noun for more items
 * @returns {string} - The formatted text
 */
export function formatCount(count, singular, plural) {
    return `${count} ${count === 1 ? singular : plural}`
}

/**
 * Format numbers of photos and videos
 *
 * @param {number} images - The number of photos
 * @param {number} videos - The number of videos
 * @returns {string} - The formatted text
 */
export function formatMediaCounts(images, videos) {
    const counts = []
    if (images > 0 || videos === 0) {
        counts.push(formatCount(images, 'photo', 'photos'))
    }
    if (videos > 0) {
        counts.push(formatCount(videos, 'video', 'videos'))
    }
    return counts.join(' · ')
}

/**
 * Format time in seconds (1:02:03)
 *
 * @param {number} seconds - The time in seconds
 * @returns {string} - The formatted time
 */
export function formatTime(seconds) {
    if (!Number.isFinite(seconds)) {
        return '0:00'
    }
    const total = Math.floor(seconds)
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor(total / 60) % 60
    const rest = String(total % 60).padStart(2, '0')
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}

/**
 * Format file size
 *
 * @param {number} bytes - The size in bytes
 * @returns {string} - The formatted size
 */
export function formatSize(bytes) {
    const units = ['B', 'KB', 'MB', 'GB']
    let size = bytes
    let unit = 0
    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024
        unit++
    }
    return `${unit === 0 ? size : size.toFixed(1)} ${units[unit]}`
}

/**
 * Convert api time (dd.mm.yyyy hh:mm:ss) to sortable number
 *
 * @param {string} time - The time from api
 * @returns {number} - The timestamp or 0 if time is not valid
 */
export function parseApiTime(time) {
    const parts = /^(\d+)\.(\d+)\.(\d+) (\d+):(\d+):(\d+)$/.exec(time ?? '')
    if (parts === null) {
        return 0
    }
    const [day, month, year, hours, minutes, seconds] = parts.slice(1).map(Number)
    return new Date(year, month - 1, day, hours, minutes, seconds).getTime()
}
