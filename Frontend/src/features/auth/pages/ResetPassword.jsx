import { useState } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router"
import { useAuth } from "../hooks/useAuth"
import { useCooldown } from "../hooks/useCooldown"
import { useToast } from "../../../components/Toast"
import AuthShell from "../components/AuthShell"
import OtpInput from "../components/OtpInput"
import ResendCode from "../components/ResendCode"
import Spinner from "../../../components/Spinner"

const RESEND_SECONDS = 60

const ResetPassword = () => {

    const { user, submitting, handleResetPassword, handleForgotPassword } = useAuth()
    const location = useLocation()
    const navigate = useNavigate()
    const toast = useToast()

    const email = location.state?.email
    const [ otp, setOtp ] = useState("")
    const [ password, setPassword ] = useState("")
    const [ errors, setErrors ] = useState({})
    const [ formError, setFormError ] = useState("")
    const [ seconds, startCooldown ] = useCooldown(RESEND_SECONDS)

    if (user) return <Navigate to="/" replace />
    if (!email) return <Navigate to="/forgot-password" replace />

    const validate = () => {
        const next = {}
        if (!/^\d{6}$/.test(otp)) next.otp = "Enter the 6-digit code from your email."
        if (password.length < 8) next.password = "Password must be at least 8 characters."
        else if (password.length > 72) next.password = "Password must be at most 72 characters."
        setErrors(next)
        return Object.keys(next).length === 0
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setFormError("")
        if (submitting || !validate()) return
        const result = await handleResetPassword({ email, otp, password })
        if (result.ok) {
            toast.success("Password updated. Please log in with your new password.")
            navigate("/login", { replace: true })
        } else if (result.error) {
            setFormError(result.error)
        }
    }

    const onResend = async () => {
        setFormError("")
        const result = await handleForgotPassword({ email })
        if (result.ok) {
            toast.info("If an account exists for that email, a new code is on its way.")
            startCooldown(RESEND_SECONDS)
        } else if (result.error) {
            setFormError(result.error)
        }
    }

    return (
        <AuthShell
            title="Reset your password"
            subtitle={<>Enter the 6-digit code we sent to <strong>{email}</strong> and choose a new password.</>}
            footer={<>Changed your mind? <Link to="/login">Back to log in</Link></>}
        >
            <form onSubmit={handleSubmit} noValidate>
                {formError && <div className="form-alert" role="alert">{formError}</div>}

                <OtpInput value={otp} onChange={setOtp} error={errors.otp} />

                <div className="input-group">
                    <label htmlFor="password">New password</label>
                    <input id="password" name="password" type="password" autoComplete="new-password" placeholder="At least 8 characters"
                        value={password} onChange={(e) => setPassword(e.target.value)}
                        aria-invalid={!!errors.password} aria-describedby="password-hint" />
                    {errors.password
                        ? <p className="field-error" id="password-hint">{errors.password}</p>
                        : <p className="field-hint" id="password-hint">Minimum 8 characters.</p>}
                </div>

                <button type="submit" className="button primary-button button--block" disabled={submitting}>
                    {submitting ? <><Spinner size={16} label="Updating password" /> Updating...</> : "Update password"}
                </button>

                <ResendCode seconds={seconds} disabled={submitting} onResend={onResend} />
            </form>
        </AuthShell>
    )
}

export default ResetPassword
