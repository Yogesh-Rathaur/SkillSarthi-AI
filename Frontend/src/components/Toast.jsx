import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react"

const ToastContext = createContext(null)

export const ToastProvider = ({ children }) => {
    const [ toasts, setToasts ] = useState([])
    const nextId = useRef(1)

    const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

    const push = useCallback((type, message) => {
        const id = nextId.current++
        setToasts((t) => [ ...t.slice(-3), { id, type, message } ])
        setTimeout(() => dismiss(id), type === "error" ? 7000 : 4000)
    }, [ dismiss ])

    const api = useMemo(() => ({
        success: (m) => push("success", m),
        error: (m) => push("error", m),
        info: (m) => push("info", m),
    }), [ push ])

    return (
        <ToastContext.Provider value={api}>
            {children}
            <div className="toast-region" aria-live="polite" aria-atomic="false">
                {toasts.map((t) => (
                    <div key={t.id} className={`toast toast--${t.type}`} role={t.type === "error" ? "alert" : "status"}>
                        <span>{t.message}</span>
                        <button type="button" className="toast__close" aria-label="Dismiss notification" onClick={() => dismiss(t.id)}>×</button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => {
    const ctx = useContext(ToastContext)
    if (!ctx) throw new Error("useToast must be used within a ToastProvider")
    return ctx
}
