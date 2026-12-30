// engal components
import IconComponent from '../sub-component/IconComponent'

/**
 * Component API error
 */
export default function ApiErrorComponent() {
    // storage data
    let apiUrl = localStorage.getItem('api-url')

    // app reload
    function reload() {
        window.location.href = '/'
    }

    // reset api url
    function removeApiUrl() {
        localStorage.removeItem('api-url')
        window.location.href = '/'
    }

    return (
        <div className="error-container">
            <IconComponent name="alert" size={40}/>
            <h1 className="error-title">API connection error</h1>
            <p className="error-info">
                Your API server ({apiUrl}) is unreachable <br/>
                Please wait and try again later, or you can set up a different API server
            </p>

            <div className="error-buttons">
                <button type="button" className="button primary" onClick={reload}>Reload</button>
                <button type="button" className="button outline" onClick={removeApiUrl}>Set new API</button>
            </div>
        </div>
    )
}
