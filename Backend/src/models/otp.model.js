const mongoose = require("mongoose")

const OTP_PURPOSES = [ "verify_email", "reset_password" ]

/**
 * One document per (email, purpose). Only a keyed hash of the code is stored,
 * never the code itself. MongoDB's TTL monitor removes the document after `expiresAt`.
 */
const otpSchema = new mongoose.Schema({
    email: { type: String, required: true, trim: true, lowercase: true },
    purpose: { type: String, required: true, enum: OTP_PURPOSES },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },       // wrong + right guesses made against the current code
    expiresAt: { type: Date, required: true },
    lastSentAt: { type: Date, required: true },
    firstSentAt: { type: Date, required: true },  // start of the current "burst", used for the hourly send cap
    sendCount: { type: Number, default: 1 },
})

otpSchema.index({ email: 1, purpose: 1 }, { unique: true })
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const otpModel = mongoose.model("otps", otpSchema)

module.exports = otpModel
module.exports.OTP_PURPOSES = OTP_PURPOSES
