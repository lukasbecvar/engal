import { useState } from 'react'
import { Link } from 'react-router-dom'

// engal utils
import { getTheme, setTheme } from '../../util/ThemeUtils'

// engal components
import IconComponent from '../sub-component/IconComponent'

/**
 * Component top bar with app name and global actions
 */
export default function TitleBarComponent({ location, onMenuOpen }) {
    // theme state
    const [theme, setThemeState] = useState(getTheme())

    // switch between dark and light theme
    const toggleTheme = () => {
        const newTheme = theme === 'dark' ? 'light' : 'dark'
        setTheme(newTheme)
        setThemeState(newTheme)
    }

    return (
        <header className="title-bar">
            <button type="button" className="icon-button menu-button" onClick={onMenuOpen} aria-label="Galleries">
                <IconComponent name="menu"/>
            </button>
            <Link to="/" className="app-name">
                <img src="/favicon.png" alt="" width="22" height="22"/>
                Engal
            </Link>
            {location && <span className="title-location">—&nbsp; {location}</span>}

            <div className="title-actions">
                <button
                    type="button"
                    className="icon-button"
                    onClick={toggleTheme}
                    aria-label={theme === 'dark' ? 'Light theme' : 'Dark theme'}
                    title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
                >
                    <IconComponent name={theme === 'dark' ? 'sun' : 'moon'} size={18}/>
                </button>
                <Link to="/upload" className="icon-button" aria-label="Upload" title="Upload">
                    <IconComponent name="upload" size={18}/>
                </Link>
                <Link to="/logout" className="icon-button" aria-label="Logout" title="Logout">
                    <IconComponent name="logout" size={18}/>
                </Link>
            </div>
        </header>
    )
}
