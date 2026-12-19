import { api } from "../../../lib/api"

// These functions let errors propagate: the caller decides how to show them.

export async function register({ username, email, password }) {
    const response = await api.post("/api/auth/register", { username, email, password })
    return response.data
}

export async function login({ email, password }) {
    const response = await api.post("/api/auth/login", { email, password })
    return response.data
}

export async function verifyEmail({ email, otp }) {
    const response = await api.post("/api/auth/verify-email", { email, otp })
    return response.data
}

export async function resendVerification({ email }) {
    const response = await api.post("/api/auth/resend-verification", { email })
    return response.data
}

export async function forgotPassword({ email }) {
    const response = await api.post("/api/auth/forgot-password", { email })
    return response.data
}

export async function resetPassword({ email, otp, password }) {
    const response = await api.post("/api/auth/reset-password", { email, otp, password })
    return response.data
}

export async function logout() {
    const response = await api.get("/api/auth/logout")
    return response.data
}

export async function getMe() {
    const response = await api.get("/api/auth/get-me")
    return response.data
}
