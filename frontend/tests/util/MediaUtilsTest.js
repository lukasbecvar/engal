import { describe, expect, it } from 'vitest'

// engal utils
import { formatMediaCounts, formatSize, formatTime, getContentUrl, getGalleryPath, isImage, parseApiTime } from '../../src/util/MediaUtils'

describe('MediaUtils', () => {
    it('encodes names and tokens in urls', () => {
        localStorage.setItem('api-url', 'http://api')
        expect(getGalleryPath("Tom & Jerry's")).toBe("/gallery?name=Tom%20%26%20Jerry's")
        expect(getContentUrl('a&b')).toBe('http://api/api/media/content?media_token=a%26b')
    })

    it('detects images', () => {
        expect(isImage({ type: 'image/png' })).toBe(true)
        expect(isImage({ type: 'video/mp4' })).toBe(false)
    })

    it('formats media counts', () => {
        expect(formatMediaCounts(0, 0)).toBe('0 photos')
        expect(formatMediaCounts(1, 2)).toBe('1 photo · 2 videos')
        expect(formatMediaCounts(0, 1)).toBe('1 video')
    })

    it('formats time and size', () => {
        expect(formatTime(NaN)).toBe('0:00')
        expect(formatTime(65.9)).toBe('1:05')
        expect(formatTime(3723)).toBe('1:02:03')
        expect(formatSize(512)).toBe('512 B')
        expect(formatSize(1536)).toBe('1.5 KB')
    })

    it('sorts api times', () => {
        expect(parseApiTime('01.02.2026 10:00:00')).toBeGreaterThan(parseApiTime('31.01.2026 23:59:59'))
        expect(parseApiTime('non-edited')).toBe(0)
    })
})
