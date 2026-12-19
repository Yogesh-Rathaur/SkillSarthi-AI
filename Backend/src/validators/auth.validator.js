const { z } = require("zod")

const email = z.string({ required_error: "Email is required" }).trim().toLowerCase().email("Enter a valid email address").max(254)

// bcrypt only uses the first 72 bytes, so cap there.
const newPassword = z.string({ required_error: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters")

const otp = z.string({ required_error: "Enter the 6-digit code" }).trim().regex(/^\d{6}$/, "Enter the 6-digit code")

const registerSchema = z.object({
    username: z.string({ required_error: "Username is required" }).trim()
        .min(3, "Username must be at least 3 characters")
        .max(30, "Username must be at most 30 characters")
        .regex(/^[a-zA-Z0-9_.-]+$/, "Username may contain letters, numbers, dot, dash and underscore only"),
    email,
    password: newPassword,
})

const loginSchema = z.object({
    email,
    password: z.string({ required_error: "Password is required" }).min(1, "Password is required").max(72),
})

const emailOnlySchema = z.object({ email })

const verifyEmailSchema = z.object({ email, otp })

const resetPasswordSchema = z.object({ email, otp, password: newPassword })

module.exports = { registerSchema, loginSchema, emailOnlySchema, verifyEmailSchema, resetPasswordSchema }
