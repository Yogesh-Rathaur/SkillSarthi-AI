import { useState } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router"
import { useAuth } from "../hooks/useAuth"
import { useToast } from "../../../components/Toast"
import AuthShell from "../components/AuthShell"
import Spinner from "../../../components/Spinner"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ForgotPassword = () => {

    const { user, submitting, handleForgotPassword } = useAuth()
    const location = useLocation()
    const navigate = useNavigate()
    const toast = useToast()

    const [ email, setEmail ] = useState(location.state?.email || "")
    const [ error, setError ] = useState("")
    const [ formError, setFormError ] = useState("")

    if (user) return <Navigate to="/" replace />

    const handleSubmit = async (e) => {
        e.preventDefault()
        setFormError("")
        if (submitting) return
        if (!EMAIL_RE.test(email.trim())) return setError("Enter a valid email address.")
        setError("")
        const clean = email.trim().toLowerCase()
        const result = await handleForgotPassword({ email: clean })
        if (result.ok) {
            // The API answers the same way whether or not the account exists, and so does the UI.
            toast.info("If an account exists for that email, we've sent a 6-digit code.")
            navigate("/reset-password", { state: { email: clean } })
        } else if (result.error) {
            setFormError(result.error)
        }
    }

    return (
        <AuthShell
            title="Forgot your password?"
            subtitle="Enter your email and we'll send you a 6-digit code to reset it."
            footer={<>Remembered it? <Link to="/login">Back to log in</Link></>}
        >
            <form onSubmit={handleSubmit} noValidate>
                {formError && <div className="form-alert" role="alert">{formError}</div>}

                <div className="input-group">
                    <label htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" autoFocus
                        value={email} onChange={(e) => setEmail(e.target.value)}
                        aria-invalid={!!error} aria-describedby={error ? "email-error" : undefined} />
                    {error && <p className="field-error" id="email-error">{error}</p>}
                </div>

                <button type="submit" className="button primary-button button--block" disabled={submitting}>
                    {submitting ? <><Spinner size={16} label="Sending code" /> Sending code...</> : "Send reset code"}
                </button>
            </form>
        </AuthShell>
    )
}

export default ForgotPassword
