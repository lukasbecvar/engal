import React, { useState } from 'react'
import { Link } from 'react-router-dom'

// engal components
import ErrorMessageComponent from '../error/ErrorMessageComponent'
import AuthFooterComponent from '../sub-component/AuthFooterComponent'
import AuthHeaderComponent from '../sub-component/AuthHeaderComponent'

// engal config
import { DEV_MODE } from '../../config'

/**
 * Component Auth/user login
 */
export default function LoginComponent() {
    // get api url form local storage
    let apiUrl = localStorage.getItem('api-url')
    
    // input states
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')

    // status states
    const [error, setError] = useState('')
    const [status, setStatus] = useState(null)

    // login submit
    const handleSubmit = async (e) => {
        e.preventDefault()

        // check if input data is set
        if (username.length < 1 || password.length < 1) {
            setError('Username & password is required inputs')
        } else {
            
            // update process status
            setStatus('Processing…')

            try {
                // build login POST request
                const response = await fetch(apiUrl + '/api/login', {
                    method: 'POST',
                    credentials: 'include',
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ username, password })
                })
    
                try {
                    // decode response data
                    const data = await response.json()
            
                    // check if respone is valid
                    if (response.ok) {
                        // token is stored in httpOnly cookie, just reload app
                        window.location.href = '/'
                    } else {
                        setError(data.message)
                    }
                } catch (error) {
                    if (DEV_MODE) {
                        console.log('Error in login request: ' + error)
                    }
                    setError('API connection error')
                }
            } catch (error) {
                if (DEV_MODE) {
                    console.log('Error in login request: ' + error)
                }
                setError('API connection error')
            }

            // reset process status
            setStatus(null)
        }
    }

    // handle api error component
    if (error == 'API connection error') {
        return <ErrorMessageComponent message={error}/>
    }

    return (
        <div className="auth-container">
            {/* login form */}
            <form onSubmit={handleSubmit} className="auth-form">
                <AuthHeaderComponent title="Login to Engal"/>

                {/* error message box */}
                {error && <p className="message error" role="alert">{error}</p>}

                <label className="field">
                    <span className="field-label">Username</span>
                    <input
                        type="text"
                        value={username}
                        autoComplete="username"
                        autoFocus
                        onChange={(e) => setUsername(e.target.value)}
                    />
                </label>
                <label className="field">
                    <span className="field-label">Password</span>
                    <input
                        type="password"
                        value={password}
                        autoComplete="current-password"
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </label>
                <button type="submit" className="button primary" disabled={status !== null}>{status ?? 'Login'}</button>
                <p className="form-link">Don't have an account? <Link to="/register">Register here</Link></p>
            </form>
            <AuthFooterComponent/>
        </div>
    )
}
