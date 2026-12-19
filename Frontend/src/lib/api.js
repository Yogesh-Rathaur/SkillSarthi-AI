import axios from "axios"

/**
 * Single Axios instance shared by every service.
 * - Base URL comes from VITE_API_URL (see .env.example), never hard-coded.
 * - withCredentials is required because the JWT travels in an httpOnly cookie.
 */
const baseURL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "")

export const api = axios.create({
    baseURL,
    withCredentials: true,
    timeout: 120000, // AI generation can take a while
})

export const SESSION_EXPIRED_EVENT = "skillsaarthi:session-expired"

// Auth endpoints legitimately answer 401 (wrong password, not logged in yet), so they never mean "session expired".
const AUTH_URL_PREFIX = "/api/auth/"

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status
        const url = error.config?.url || ""
        if (status === 401 && !url.startsWith(AUTH_URL_PREFIX)) {
            window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
        }
        return Promise.reject(error)
    }
)

/** Turns any thrown value into a message that is safe and useful to show to the user. */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
    if (error?.code === "ECONNABORTED") return "The request timed out. Please try again."
    if (error?.response) {
        const data = error.response.data
        if (data && typeof data === "object" && !(data instanceof Blob) && data.message) return data.message
        if (error.response.status === 429) return "Too many requests. Please wait a moment and try again."
        if (error.response.status >= 500) return "The server had a problem. Please try again shortly."
        return fallback
    }
    if (error?.request) return "Cannot reach the server. Check your internet connection and try again."
    return error?.message || fallback
}

/** For blob responses (PDF download) the error body is a Blob that must be parsed first. */
export async function getBlobErrorMessage(error, fallback) {
    const data = error?.response?.data
    if (data instanceof Blob) {
        try {
            const parsed = JSON.parse(await data.text())
            if (parsed?.message) return parsed.message
        } catch { /* fall through */ }
    }
    return getErrorMessage(error, fallback)
}
