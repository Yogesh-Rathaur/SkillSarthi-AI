import { useState } from "react"
import { useNavigate, useLocation, Link, Navigate } from "react-router"
import { useAuth } from "../hooks/useAuth"
import { useToast } from "../../../components/Toast"
import AuthShell from "../components/AuthShell"
import Spinner from "../../../components/Spinner"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const Login = () => {

    const { user, submitting, handleLogin } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const toast = useToast()

    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")
    const [ errors, setErrors ] = useState({})
    const [ formError, setFormError ] = useState("")

    if (user) return <Navigate to={location.state?.from || "/"} replace />

    const validate = () => {
        const next = {}
        if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address."
        if (!password) next.password = "Enter your password."
        setErrors(next)
        return Object.keys(next).length === 0
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setFormError("")
        if (submitting || !validate()) return
        const { ok, error, code } = await handleLogin({ email: email.trim(), password })
        if (ok) {
            toast.success("Welcome back!")
            navigate(location.state?.from || "/", { replace: true })
        } else if (code === "EMAIL_NOT_VERIFIED") {
            toast.info("Please verify your email first. We've sent you a code.")
            navigate("/verify-email", { state: { email: email.trim().toLowerCase(), from: location.state?.from } })
        } else if (error) {
            setFormError(error)
        }
    }

    return (
        <AuthShell
            title="Welcome back"
            subtitle="Log in to continue your interview preparation."
            footer={<>New to SkillSaarthi AI? <Link to="/register">Create an account</Link></>}
        >
            <form onSubmit={handleSubmit} noValidate>
                {formError && <div className="form-alert" role="alert">{formError}</div>}

                <div className="input-group">
                    <label htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com"
                        value={email} onChange={(e) => setEmail(e.target.value)}
                        aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
                    {errors.email && <p className="field-error" id="email-error">{errors.email}</p>}
                </div>

                <div className="input-group">
                    <label htmlFor="password">Password</label>
                    <input id="password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password"
                        value={password} onChange={(e) => setPassword(e.target.value)}
                        aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} />
                    {errors.password && <p className="field-error" id="password-error">{errors.password}</p>}
                    <p className="field-aside"><Link to="/forgot-password" state={{ email: email.trim() }}>Forgot password?</Link></p>
                </div>

                <button type="submit" className="button primary-button button--block" disabled={submitting}>
                    {submitting ? <><Spinner size={16} label="Logging in" /> Logging in...</> : "Log in"}
                </button>
            </form>
        </AuthShell>
    )
}

export default Login
