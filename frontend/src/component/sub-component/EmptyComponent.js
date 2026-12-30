// engal components
import IconComponent from './IconComponent'

/**
 * Component placeholder for pages without content
 */
export default function EmptyComponent({ icon = 'images', message, children }) {
    return (
        <div className="empty-container">
            <IconComponent name={icon} size={40}/>
            <p>{message}</p>
            {children}
        </div>
    )
}
