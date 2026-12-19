const mongoose = require("mongoose")

// Accounts that never confirm their email are removed automatically after this long.
const UNVERIFIED_TTL_SECONDS = 60 * 60 * 24 * 2

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        unique: [ true, "username already taken" ],
        required: true,
        trim: true,
    },

    email: {
        type: String,
        unique: [ true, "Account already exists with this email address" ],
        required: true,
        trim: true,
        lowercase: true,
    },

    password: {
        type: String,
        required: true
    },

    // Deliberately has NO default: accounts created before email verification existed have the field
    // missing, and the code treats "missing" as verified (only an explicit `false` blocks login).
    emailVerified: {
        type: Boolean,
    },
}, {
    timestamps: true
})

// Partial TTL index: only documents with emailVerified === false are ever deleted.
userSchema.index(
    { createdAt: 1 },
    { expireAfterSeconds: UNVERIFIED_TTL_SECONDS, partialFilterExpression: { emailVerified: false } }
)

const userModel = mongoose.model("users", userSchema)

module.exports = userModel
