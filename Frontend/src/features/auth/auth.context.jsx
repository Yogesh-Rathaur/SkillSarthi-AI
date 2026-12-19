import { createContext, useCallback, useEffect, useState } from "react"
import { getMe, login, register, logout, verifyEmail, resendVerification, forgotPassword, resetPassword } from "./services/auth.api"
import { SESSION_EXPIRED_EVENT, getErrorMessage } from "../../lib/api"
import { useToast } from "../../components/Toast"

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {

    const toast = useToast()
    const [ user, setUser ] = useState(null)
    const [ loading, setLoading ] = useState(true)       // true only while restoring the session on first load
    const [ submitting, setSubmitting ] = useState(false) // true while a login/register/logout request is running

    // Restore the session after a page refresh (the httpOnly cookie is sent automatically).
    useEffect(() => {
        let cancelled = false
        getMe()
            .then((data) => { if (!cancelled) setUser(data.user) })
            .catch(() => { /* not logged in */ })
            .finally(() => { if (!cancelled) setLoading(false) })
        return () => { cancelled = true }
    }, [])

    // The API client fires this when any protected request returns 401 (expired JWT).
    useEffect(() => {
        const onExpired = () => {
            setUser((current) => {
                if (current) toast.info("Your session has expired. Please log in again.")
                return null
            })
        }
        window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
        return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
    }, [ toast ])

    /**
     * Runs an auth request; returns { ok, error, code, data }. Prevents duplicate submissions.
     * `code` is the machine-readable error code from the API (e.g. "EMAIL_NOT_VERIFIED"), if any.
     */
    const run = useCallback(async (request, onSuccess) => {
        if (submitting) return { ok: false, error: null, code: null, data: null }
        setSubmitting(true)
        try {
            const data = await request()
            onSuccess?.(data)
            return { ok: true, error: null, code: null, data }
        } catch (err) {
            return { ok: false, error: getErrorMessage(err), code: err?.response?.data?.code ?? null, data: null }
        } finally {
            setSubmitting(false)
        }
    }, [ submitting ])

    const handleLogin = useCallback((credentials) => run(() => login(credentials), (d) => setUser(d.user)), [ run ])
    // Registering does not log in: the account must be verified first (see handleVerifyEmail).
    const handleRegister = useCallback((details) => run(() => register(details)), [ run ])
    const handleVerifyEmail = useCallback((payload) => run(() => verifyEmail(payload), (d) => setUser(d.user)), [ run ])
    const handleResendVerification = useCallback((payload) => run(() => resendVerification(payload)), [ run ])
    const handleForgotPassword = useCallback((payload) => run(() => forgotPassword(payload)), [ run ])
    const handleResetPassword = useCallback((payload) => run(() => resetPassword(payload)), [ run ])
    const handleLogout = useCallback(async () => {
        const result = await run(() => logout(), () => setUser(null))
        if (!result.ok && result.error) toast.error(result.error)
        return result.ok
    }, [ run, toast ])

    return (
        <AuthContext.Provider value={{
            user, loading, submitting,
            handleLogin, handleRegister, handleLogout,
            handleVerifyEmail, handleResendVerification, handleForgotPassword, handleResetPassword,
        }}>
            {children}
        </AuthContext.Provider>
    )
}
