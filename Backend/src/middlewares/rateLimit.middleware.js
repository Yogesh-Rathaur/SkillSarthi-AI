const { rateLimit } = require("express-rate-limit")

function limiter({ windowMs, limit, message, keyGenerator }) {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        ...(keyGenerator ? { keyGenerator } : {}),
        handler: (req, res) => res.status(429).json({ message }),
    })
}

/** Login / register: slows down password guessing. */
const authLimiter = limiter({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: "Too many attempts. Please try again in a few minutes.",
})

/** Code verification / resend / forgot / reset. Separate from authLimiter so it does not eat the login budget. */
const otpLimiter = limiter({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    message: "Too many attempts. Please try again in a few minutes.",
})

/** Gemini-backed endpoints are slow and cost quota, so limit per signed-in user. */
const aiLimiter = limiter({
    windowMs: 60 * 60 * 1000,
    limit: 15,
    message: "You have reached the hourly limit for AI generation. Please try again later.",
    keyGenerator: (req) => `user:${req.user?.id ?? "anonymous"}`,
})

/** Generic API limiter. */
const apiLimiter = limiter({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: "Too many requests. Please slow down.",
})

module.exports = { authLimiter, otpLimiter, aiLimiter, apiLimiter }
