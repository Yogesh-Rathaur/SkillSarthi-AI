const jwt = require("jsonwebtoken")
const tokenBlacklistModel = require("../models/blacklist.model")
const { getEnv } = require("../config/env")

async function authUser(req, res, next) {

    const token = req.cookies?.token

    if (!token) {
        return res.status(401).json({ message: "Please log in to continue." })
    }

    let decoded
    try {
        decoded = jwt.verify(token, getEnv().JWT_SECRET, { algorithms: [ "HS256" ] })
    } catch (err) {
        const message = err.name === "TokenExpiredError" ? "Your session has expired. Please log in again." : "Invalid session. Please log in again."
        return res.status(401).json({ message })
    }

    const isTokenBlacklisted = await tokenBlacklistModel.exists({ token })
    if (isTokenBlacklisted) {
        return res.status(401).json({ message: "Your session has ended. Please log in again." })
    }

    req.user = decoded
    next()
}

module.exports = { authUser }
