import React from 'react'
import ReactDOM from 'react-dom/client'

// import main app component
import App from './App'

// import engal utils
import { applyTheme } from './util/ThemeUtils'

// set theme before first render
applyTheme()

// render app root
const root = ReactDOM.createRoot(document.getElementById('root'))
root.render(
    <React.StrictMode>
        <App/>
    </React.StrictMode>
)
