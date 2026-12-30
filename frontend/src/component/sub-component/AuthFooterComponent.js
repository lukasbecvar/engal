import { Link } from 'react-router-dom'

/*
 * Auth components footer element
*/
export default function AuthFooterComponent() {
    return (
        <footer className="auth-footer">
            <Link to="/reset/api">Change API server</Link>

            {/* developer website link */}
            <a href="https://becvar.xyz/" target="_blank" rel="noreferrer">Lukáš Bečvář</a>
        </footer>
    )
}
