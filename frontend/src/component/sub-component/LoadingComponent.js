/**
 * Component element loading
 */
export default function LoadingComponent() {
    return (
        <div className="loading-container" role="status">
            <div className="loading-ring" aria-hidden="true"/>
            <div className="loading-text">Loading…</div>
        </div>
    )
}
