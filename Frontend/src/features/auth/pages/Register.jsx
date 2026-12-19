import { useState } from "react"
import { useNavigate, Link, Navigate } from "react-router"
import { useAuth } from "../hooks/useAuth"
import { useToast } from "../../../components/Toast"
import AuthShell from "../components/AuthShell"
import Spinner from "../../../components/Spinner"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[a-zA-Z0-9_.-]+$/

const Register = () => {

    const { user, submitting, handleRegister } = useAuth()
    const navigate = useNavigate()
    const toast = useToast()

    const [ username, setUsername ] = useState("")
    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")
    const [ errors, setErrors ] = useState({})
    const [ formError, setFormError ] = useState("")

    if (user) return <Navigate to="/" replace />

    const validate = () => {
        const next = {}
        const u = username.trim()
        if (u.length < 3 || u.length > 30) next.username = "Username must be 3-30 characters."
        else if (!USERNAME_RE.test(u)) next.username = "Use letters, numbers, dot, dash or underscore only."
        if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address."
        if (password.length < 8) next.password = "Password must be at least 8 characters."
        else if (password.length > 72) next.password = "Password must be at most 72 characters."
        setErrors(next)
        return Object.keys(next).length === 0
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setFormError("")
        if (submitting || !validate()) return
        const { ok, error } = await handleRegister({ username: username.trim(), email: email.trim(), password })
        if (ok) {
            toast.success("Account created. Check your email for a 6-digit code.")
            navigate("/verify-email", { replace: true, state: { email: email.trim().toLowerCase() } })
        } else if (error) {
            setFormError(error)
        }
    }

    return (
        <AuthShell
            title="Create your account"
            subtitle="Start preparing for your next role in minutes."
            footer={<>Already have an account? <Link to="/login">Log in</Link></>}
        >
            <form onSubmit={handleSubmit} noValidate>
                {formError && <div className="form-alert" role="alert">{formError}</div>}

                <div className="input-group">
                    <label htmlFor="username">Username</label>
                    <input id="username" name="username" type="text" autoComplete="username" placeholder="e.g. rudra_singh"
                        value={username} onChange={(e) => setUsername(e.target.value)}
                        aria-invalid={!!errors.username} aria-describedby={errors.username ? "username-error" : undefined} />
                    {errors.username && <p className="field-error" id="username-error">{errors.username}</p>}
                </div>

                <div className="input-group">
                    <label htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com"
                        value={email} onChange={(e) => setEmail(e.target.value)}
                        aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
                    {errors.email && <p className="field-error" id="email-error">{errors.email}</p>}
                </div>

                <div className="input-group">
                    <label htmlFor="password">Password</label>
                    <input id="password" name="password" type="password" autoComplete="new-password" placeholder="At least 8 characters"
                        value={password} onChange={(e) => setPassword(e.target.value)}
                        aria-invalid={!!errors.password} aria-describedby="password-hint" />
                    {errors.password
                        ? <p className="field-error" id="password-hint">{errors.password}</p>
                        : <p className="field-hint" id="password-hint">Minimum 8 characters.</p>}
                </div>

                <button type="submit" className="button primary-button button--block" disabled={submitting}>
                    {submitting ? <><Spinner size={16} label="Creating account" /> Creating account...</> : "Create account"}
                </button>
            </form>
        </AuthShell>
    )
}

export default Register
