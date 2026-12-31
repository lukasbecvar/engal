import { useState } from 'react'

// view settings used until user changes them
const DEFAULT_VIEW = { grid: true, sort: 'default', thumbSize: 190 }

/**
 * Hook for view settings (grid/list, sorting, thumbnail size) stored in browser
 *
 * @param {string} key - The storage key
 * @param {Object} sortModes - The supported sort modes
 * @returns {Array} - The view settings and function for changing them
 */
export function useViewSettings(key, sortModes) {
    const [view, setView] = useState(() => {
        try {
            const stored = { ...DEFAULT_VIEW, ...JSON.parse(localStorage.getItem(key)) }
            return stored.sort in sortModes ? stored : { ...stored, sort: DEFAULT_VIEW.sort }
        } catch {
            return DEFAULT_VIEW
        }
    })

    const updateView = (changes) => {
        const updated = { ...view, ...changes }
        localStorage.setItem(key, JSON.stringify(updated))
        setView(updated)
    }

    return [view, updateView]
}

/**
 * Check if name contains searched text, without regard to case and diacritics
 *
 * @param {string} name - The name
 * @param {string} search - The searched text
 * @returns {boolean} - True if name matches, false otherwise
 */
export function matchesSearch(name, search) {
    const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    return normalize(name).includes(normalize(search.trim()))
}

/**
 * Compare names like a file manager (numbers by value, without regard to case)
 *
 * @param {string} a - The first name
 * @param {string} b - The second name
 * @returns {number} - The order of names for sort function
 */
export function compareNames(a, b) {
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}
