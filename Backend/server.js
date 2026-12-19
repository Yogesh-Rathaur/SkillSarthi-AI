require("dotenv").config()
const mongoose = require("mongoose")

async function start() {
    // Validate configuration first: fails fast with a readable message.
    const { getEnv } = require("./src/config/env")
    const env = getEnv()

    const connectToDB = require("./src/config/database")
    await connectToDB()          // throws -> server never starts without a database

    if (!env.GOOGLE_GENAI_API_KEY) {
        console.warn("GOOGLE_GENAI_API_KEY is not set: AI endpoints will return 503.")
    }

    if (!env.EMAIL_CONFIGURED) {
        console.warn(env.IS_PROD
            ? "SMTP_USER / SMTP_PASS are not set: signup and password reset will fail until email is configured."
            : "SMTP_USER / SMTP_PASS are not set: one-time codes will be printed to this console instead of emailed.")
    }

    const app = require("./src/app")
    const server = app.listen(env.PORT, () => {
        console.log(`Server is running on port ${env.PORT} (${env.NODE_ENV})`)
    })

    const shutdown = (signal) => {
        console.log(`${signal} received, shutting down`)
        server.close(async () => {
            await mongoose.disconnect()
            process.exit(0)
        })
        setTimeout(() => process.exit(1), 10000).unref()
    }
    process.on("SIGTERM", () => shutdown("SIGTERM"))
    process.on("SIGINT", () => shutdown("SIGINT"))
}

start().catch((err) => {
    console.error("Failed to start server:", err.message)
    process.exit(1)
})
