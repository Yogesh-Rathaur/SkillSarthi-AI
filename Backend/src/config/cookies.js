const { getEnv } = require("./env")

const SESSION_TTL_SECONDS = 60 * 60 * 24 // 1 day, used for both the JWT and the cookie

function baseOptions() {
    const env = getEnv()
    // Frontend (Vercel) and backend (Render) are different sites in production,
    // so the cookie must be SameSite=None; Secure there.
    const sameSite = env.COOKIE_SAMESITE || (env.IS_PROD ? "none" : "lax")
    const secure = env.IS_PROD || sameSite === "none"
    return { httpOnly: true, secure, sameSite, path: "/" }
}

function authCookieOptions() {
    return { ...baseOptions(), maxAge: SESSION_TTL_SECONDS * 1000 }
}

function clearCookieOptions() {
    return baseOptions()
}

module.exports = { SESSION_TTL_SECONDS, authCookieOptions, clearCookieOptions }
