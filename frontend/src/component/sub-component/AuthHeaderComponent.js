/**
 * Component logo and title of auth forms
 */
export default function AuthHeaderComponent({ title }) {
    return (
        <div className="auth-header">
            <img src="/favicon.png" alt="" width="56" height="56"/>
            <h1>{title}</h1>
        </div>
    )
}
