/**
 * Get active theme
 *
 * @returns {string} - The theme name (dark or light)
 */
export function getTheme() {
    return localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
}

/**
 * Save and apply theme
 *
 * @param {string} theme - The theme name (dark or light)
 */
export function setTheme(theme) {
    localStorage.setItem('theme', theme)
    applyTheme()
}

/**
 * Apply active theme to the document
 */
export function applyTheme() {
    document.documentElement.dataset.theme = getTheme()
}
