const crypto = require("node:crypto")
const otpModel = require("../models/otp.model")
const emailService = require("./email.service")
const AppError = require("../utils/AppError")
const { getEnv } = require("../config/env")

const CODE_TTL_MS = 10 * 60 * 1000       // a code is valid for 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000     // at most one email per minute...
const MAX_SENDS_PER_HOUR = 5             // ...and five per hour for the same address + purpose
const SEND_WINDOW_MS = 60 * 60 * 1000
const MAX_ATTEMPTS = 5                   // guesses allowed per code

const INVALID_MESSAGE = "That code is invalid or has expired. Please request a new one."

function generateCode() {
    // crypto.randomInt is uniform and cryptographically secure (unlike Math.random).
    return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0")
}

/** Keyed hash: a leaked database alone does not let anyone recover a live 6-digit code. */
function hashCode(email, purpose, code) {
    return crypto.createHmac("sha256", getEnv().JWT_SECRET).update(`${purpose}:${email}:${code}`).digest("hex")
}

/**
 * Creates a fresh code for (email, purpose) and emails it.
 * Returns true when an email was sent and false when it was throttled (cooldown / hourly cap).
 * Throttling is deliberately silent so callers can give the same answer whether or not an
 * account exists; the UI has its own resend countdown.
 */
async function issueOtp({ email, purpose, username }) {
    const now = Date.now()
    const existing = await otpModel.findOne({ email, purpose })

    let firstSentAt = new Date(now)
    let sendCount = 1
    if (existing) {
        if (now - existing.lastSentAt.getTime() < RESEND_COOLDOWN_MS) return false
        const inWindow = now - existing.firstSentAt.getTime() < SEND_WINDOW_MS
        if (inWindow && existing.sendCount >= MAX_SENDS_PER_HOUR) return false
        if (inWindow) {
            firstSentAt = existing.firstSentAt
            sendCount = existing.sendCount + 1
        }
    }

    const code = generateCode()
    await otpModel.findOneAndUpdate(
        { email, purpose },
        {
            $set: {
                codeHash: hashCode(email, purpose, code),
                attempts: 0,
                expiresAt: new Date(now + CODE_TTL_MS),
                lastSentAt: new Date(now),
                firstSentAt,
                sendCount,
            },
        },
        { upsert: true }
    )

    try {
        await emailService.sendOtpEmail({ to: email, code, purpose, username, expiresInMinutes: CODE_TTL_MS / 60000 })
    } catch (err) {
        // Nothing was delivered, so do not make the user wait out the cooldown for a code they never got.
        await otpModel.deleteOne({ email, purpose })
        throw err
    }
    return true
}

/**
 * Checks a code and consumes it on success. Throws AppError(400/429) otherwise.
 * The attempt counter is incremented atomically BEFORE the comparison, so parallel
 * requests cannot get more than MAX_ATTEMPTS guesses.
 */
async function verifyOtp({ email, purpose, code }) {
    const doc = await otpModel.findOneAndUpdate(
        { email, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_ATTEMPTS } },
        { $inc: { attempts: 1 } },
        { returnDocument: "after" }
    )
    if (!doc) throw new AppError(400, INVALID_MESSAGE, "OTP_INVALID")

    const expected = Buffer.from(doc.codeHash, "hex")
    const actual = Buffer.from(hashCode(email, purpose, code), "hex")
    const matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual)

    if (!matches) {
        const left = MAX_ATTEMPTS - doc.attempts
        const message = left > 0
            ? `Incorrect code. ${left} ${left === 1 ? "attempt" : "attempts"} left.`
            : "Too many incorrect attempts. Please request a new code."
        throw new AppError(400, message, left > 0 ? "OTP_INVALID" : "OTP_LOCKED")
    }

    // Single use: if two requests race with the right code, only one wins the delete.
    const consumed = await otpModel.findOneAndDelete({ _id: doc._id })
    if (!consumed) throw new AppError(400, INVALID_MESSAGE, "OTP_INVALID")
}

module.exports = { issueOtp, verifyOtp, CODE_TTL_MS, RESEND_COOLDOWN_MS, MAX_ATTEMPTS, __test: { generateCode, hashCode } }
