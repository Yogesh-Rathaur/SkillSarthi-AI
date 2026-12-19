const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const helmet = require("helmet")
const { getEnv } = require("./config/env")
const { apiLimiter } = require("./middlewares/rateLimit.middleware")
const { notFound, errorHandler } = require("./middlewares/error.middleware")

const env = getEnv()
const app = express()

// Render / Vercel sit behind a proxy: needed for correct client IPs (rate limiting) and secure cookies.
if (env.IS_PROD) app.set("trust proxy", 1)
app.disable("x-powered-by")

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }))
app.use(cors({
    origin: (origin, callback) => {
        // Requests without an Origin header (curl, health checks, same-origin) are allowed.
        if (!origin || env.CLIENT_ORIGINS.includes(origin)) return callback(null, true)
        callback(null, false)
    },
    credentials: true,
    exposedHeaders: [ "Content-Disposition" ],
}))
app.use(express.json({ limit: "100kb" }))
app.use(cookieParser())

/* health check (used by Render) */
app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok", uptime: process.uptime() })
})

app.use("/api", apiLimiter)

/* require all the routes here */
const authRouter = require("./routes/auth.routes")
const interviewRouter = require("./routes/interview.routes")

/* using all the routes here */
app.use("/api/auth", authRouter)
app.use("/api/interview", interviewRouter)

app.use(notFound)
app.use(errorHandler)

module.exports = app
