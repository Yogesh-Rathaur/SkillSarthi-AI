import Logo from "../../../components/Logo"
import "../auth.form.scss"

/** Shared two-column layout for the login and register pages. */
const AuthShell = ({ title, subtitle, children, footer }) => (
    <main className="auth-page">
        <section className="auth-hero" aria-hidden="true">
            <Logo size={44} />
            <h2>Your AI-Powered <span>Career Companion</span></h2>
            <p>Bridge your skill gap. Prepare for your next role.</p>
            <ul>
                <li>Match score against any job description</li>
                <li>Role-specific technical and behavioral questions</li>
                <li>Skill-gap analysis and a day-wise roadmap</li>
                <li>ATS-friendly resume tailored to the role</li>
            </ul>
        </section>
        <section className="auth-panel">
            <div className="auth-card">
                <div className="auth-card__brand"><Logo /></div>
                <h1>{title}</h1>
                <p className="auth-card__subtitle">{subtitle}</p>
                {children}
                <p className="auth-card__footer">{footer}</p>
            </div>
        </section>
    </main>
)

export default AuthShell
