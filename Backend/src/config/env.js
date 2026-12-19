const { z } = require("zod")

const envSchema = z.object({
    NODE_ENV: z.enum([ "development", "test", "production" ]).default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    MONGO_URI: z.string().min(1, "MONGO_URI is required"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    CLIENT_ORIGIN: z.string().optional(),
    COOKIE_SAMESITE: z.enum([ "lax", "strict", "none" ]).optional(),
    GOOGLE_GENAI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default("gemini-3-flash-preview"),
    GEMINI_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
    MAX_UPLOAD_MB: z.coerce.number().positive().default(5),

    // Email (Gmail SMTP via Nodemailer). Optional in development: without them OTP codes are printed to the console.
    SMTP_HOST: z.string().default("smtp.gmail.com"),
    SMTP_PORT: z.coerce.number().int().positive().default(465),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
}).superRefine((value, ctx) => {
    if (value.NODE_ENV === "production" && !value.CLIENT_ORIGIN) {
        ctx.addIssue({ code: "custom", path: [ "CLIENT_ORIGIN" ], message: "CLIENT_ORIGIN is required in production" })
    }
})

let cached = null

/**
 * Reads and validates environment variables once. Throws a readable error
 * (listing variable NAMES only, never values) when configuration is invalid.
 */
function getEnv() {
    if (cached) return cached

    const parsed = envSchema.safeParse(process.env)
    if (!parsed.success) {
        const problems = parsed.error.issues.map(i => `  - ${i.path.join(".")}: ${i.message}`).join("\n")
        throw new Error(`Invalid environment configuration:\n${problems}`)
    }

    const env = parsed.data
    env.CLIENT_ORIGINS = (env.CLIENT_ORIGIN || "http://localhost:5173")
        .split(",").map(s => s.trim().replace(/\/$/, "")).filter(Boolean)
    env.IS_PROD = env.NODE_ENV === "production"
    // Gmail shows app passwords in groups of four separated by spaces; accept them pasted as-is.
    env.SMTP_USER = env.SMTP_USER?.trim() || undefined
    env.SMTP_PASS = env.SMTP_PASS?.replace(/\s+/g, "") || undefined
    env.EMAIL_CONFIGURED = Boolean(env.SMTP_USER && env.SMTP_PASS)

    cached = env
    return cached
}

/** Test helper: forget the cached configuration. */
function resetEnvCache() {
    cached = null
}

module.exports = { getEnv, resetEnvCache }
