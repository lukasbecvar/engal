// engal components
import IconComponent from '../sub-component/IconComponent'

/**
 * Component custom error message
 */
export default function ErrorMessageComponent(props) {
    // error message
    let message = props.message == null ? 'Unknown error' : props.message

    // app reload
    function reload() {
        window.location.href = '/'
    }

    return (
        <div className="error-container">
            <IconComponent name="alert" size={40}/>
            <h1 className="error-title">{message}</h1>
            <div className="error-buttons">
                <button type="button" className="button primary" onClick={reload}>Reload</button>
            </div>
        </div>
    )
}
