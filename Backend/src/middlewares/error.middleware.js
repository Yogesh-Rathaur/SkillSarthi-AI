const multer = require("multer")
const { getEnv } = require("../config/env")

function notFound(req, res) {
    res.status(404).json({ message: "Route not found" })
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
    if (res.headersSent) return next(err)

    // Known, client-safe errors
    if (err.name === "AppError") {
        return res.status(err.status).json({
            message: err.message,
            ...(err.code ? { code: err.code } : {}),
            ...(err.details ? { details: err.details } : {}),
        })
    }

    if (err instanceof multer.MulterError) {
        const maxMb = getEnv().MAX_UPLOAD_MB
        const message = err.code === "LIMIT_FILE_SIZE"
            ? `Resume is too large. Maximum size is ${maxMb} MB.`
            : "Invalid file upload."
        return res.status(400).json({ message })
    }

    // body-parser errors (malformed JSON, payload too large)
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Malformed JSON in request body" })
    }
    if (err.type === "entity.too.large") {
        return res.status(413).json({ message: "Request body is too large" })
    }

    // Mongoose
    if (err.name === "CastError") return res.status(400).json({ message: "Invalid id" })
    if (err.code === 11000) return res.status(409).json({ message: "Account already exists with this email address or username" })

    // Unknown: log only the message/stack, never the request body or cookies.
    console.error("Unhandled error:", err.stack || err.message)
    res.status(500).json({ message: "Something went wrong. Please try again." })
}

module.exports = { notFound, errorHandler }
