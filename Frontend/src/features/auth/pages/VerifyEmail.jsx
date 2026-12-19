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

const VerifyEmail = () => {

    const { user, submitting, handleVerifyEmail, handleResendVerification } = useAuth()
    const location = useLocation()
    const navigate = useNavigate()
    const toast = useToast()

    const email = location.state?.email
    const [ otp, setOtp ] = useState("")
    const [ error, setError ] = useState("")
    const [ seconds, startCooldown ] = useCooldown(RESEND_SECONDS) // a code was just emailed

    if (user) return <Navigate to={location.state?.from || "/"} replace />
    if (!email) return <Navigate to="/login" replace />

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")
        if (submitting) return
        if (!/^\d{6}$/.test(otp)) return setError("Enter the 6-digit code from your email.")
        const result = await handleVerifyEmail({ email, otp })
        if (result.ok) {
            toast.success("Email verified. Let's get you interview-ready!")
            navigate(location.state?.from || "/", { replace: true })
        } else if (result.error) {
            setError(result.error)
            setOtp("")
        }
    }

    const onResend = async () => {
        setError("")
        const result = await handleResendVerification({ email })
        if (result.ok) {
            toast.success("If your account is waiting for verification, a new code is on its way.")
            startCooldown(RESEND_SECONDS)
        } else if (result.error) {
            setError(result.error)
        }
    }

    return (
        <AuthShell
            title="Verify your email"
            subtitle={<>We sent a 6-digit code to <strong>{email}</strong>. It expires in 10 minutes.</>}
            footer={<>Wrong address? <Link to="/register">Start over</Link></>}
        >
            <form onSubmit={handleSubmit} noValidate>
                {error && <div className="form-alert" role="alert">{error}</div>}

                <OtpInput value={otp} onChange={setOtp} />

                <button type="submit" className="button primary-button button--block" disabled={submitting}>
                    {submitting ? <><Spinner size={16} label="Verifying" /> Verifying...</> : "Verify email"}
                </button>

                <ResendCode seconds={seconds} disabled={submitting} onResend={onResend} />
            </form>
        </AuthShell>
    )
}

export default VerifyEmail
