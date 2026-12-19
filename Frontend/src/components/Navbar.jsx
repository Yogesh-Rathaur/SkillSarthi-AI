import { useNavigate } from "react-router"
import Logo from "./Logo"
import { useAuth } from "../features/auth/hooks/useAuth"

const Navbar = () => {
    const { user, handleLogout, submitting } = useAuth()
    const navigate = useNavigate()

    const onLogout = async () => {
        const ok = await handleLogout()
        if (ok) navigate("/login", { replace: true })
    }

    return (
        <header className="navbar">
            <div className="navbar__inner">
                <Logo />
                <div className="navbar__right">
                    {user && <span className="navbar__user" title={user.email}>{user.username}</span>}
                    <button type="button" className="button ghost-button" onClick={onLogout} disabled={submitting}>
                        {submitting ? "Signing out..." : "Log out"}
                    </button>
                </div>
            </div>
        </header>
    )
}

export default Navbar
