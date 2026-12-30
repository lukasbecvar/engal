import { describe, expect, it } from 'vitest'

// engal utils
import { matchesSearch } from '../../src/util/ViewUtils'
import { isValidUrl, normalizeUrl } from '../../src/util/UrlUtil'

describe('ViewUtils', () => {
    it('ignores case and diacritics in search', () => {
        expect(matchesSearch('Šumava 2025', ' sumava ')).toBe(true)
        expect(matchesSearch('Alps', 'sumava')).toBe(false)
    })
})

describe('UrlUtil', () => {
    it('validates and normalizes api url', () => {
        expect(isValidUrl('http://localhost:1337')).toBe(true)
        expect(isValidUrl('localhost')).toBe(false)
        expect(normalizeUrl(' http://localhost:1337// ')).toBe('http://localhost:1337')
    })
})
