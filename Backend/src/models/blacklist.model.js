const mongoose = require('mongoose')
const { SESSION_TTL_SECONDS } = require("../config/cookies")

const blacklistTokenSchema = new mongoose.Schema({
    token: {
        type: String,
        required: [ true, "token is required to be added in blacklist" ],
        unique: true
    }
}, {
    timestamps: true
})

// A JWT lives for SESSION_TTL_SECONDS, so there is no reason to keep it blacklisted longer.
blacklistTokenSchema.index({ createdAt: 1 }, { expireAfterSeconds: SESSION_TTL_SECONDS })

const tokenBlacklistModel = mongoose.model("blacklistTokens", blacklistTokenSchema)

module.exports = tokenBlacklistModel
