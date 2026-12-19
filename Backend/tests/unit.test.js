/**
 * Unit tests: no database and no network needed.
 * Run: npm run test:unit
 */
process.env.NODE_ENV = "test"
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/unit"
process.env.JWT_SECRET = "x".repeat(40)

const test = require("node:test")
const assert = require("node:assert/strict")
const { sampleReport } = require("./helpers")
const { registerSchema, loginSchema } = require("../src/validators/auth.validator")
const { generateReportSchema } = require("../src/validators/interview.validator")
const { interviewReportSchema, parseJsonText, sanitizeHtml } = require("../src/services/ai.service")
const { resetEnvCache, getEnv } = require("../src/config/env")

test("register schema accepts valid input and normalises email", () => {
    const r = registerSchema.parse({ username: "rudra_01", email: " Rudra@Example.COM ", password: "longenough1" })
    assert.equal(r.email, "rudra@example.com")
})

test("register schema rejects short password, bad email, bad username", () => {
    assert.equal(registerSchema.safeParse({ username: "rudra", email: "a@b.co", password: "short" }).success, false)
    assert.equal(registerSchema.safeParse({ username: "rudra", email: "nope", password: "longenough1" }).success, false)
    assert.equal(registerSchema.safeParse({ username: "a b", email: "a@b.co", password: "longenough1" }).success, false)
    assert.equal(registerSchema.safeParse({}).success, false)
})

test("login schema requires email and password", () => {
    assert.equal(loginSchema.safeParse({ email: "a@b.co" }).success, false)
    assert.equal(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success, true)
})

test("report schema requires a real job description", () => {
    assert.equal(generateReportSchema.safeParse({ jobDescription: "short" }).success, false)
    assert.equal(generateReportSchema.safeParse({ jobDescription: "x".repeat(5001) }).success, false)
    const ok = generateReportSchema.parse({ jobDescription: "We are hiring a full stack developer with React and Node." })
    assert.equal(ok.selfDescription, "")
})

test("AI report schema accepts a well-formed report", () => {
    const parsed = interviewReportSchema.parse(sampleReport)
    assert.equal(parsed.matchScore, 72)
    assert.equal(parsed.technicalQuestions.length, 8)
})

test("AI report schema rejects out-of-range score, bad severity, missing fields", () => {
    assert.equal(interviewReportSchema.safeParse({ ...sampleReport, matchScore: 140 }).success, false)
    assert.equal(interviewReportSchema.safeParse({ ...sampleReport, skillGaps: [ { skill: "X", severity: "critical" } ] }).success, false)
    assert.equal(interviewReportSchema.safeParse({ ...sampleReport, technicalQuestions: [] }).success, false)
    const { title, ...noTitle } = sampleReport
    assert.equal(interviewReportSchema.safeParse(noTitle).success, false)
})

test("parseJsonText strips markdown fences and rejects garbage", () => {
    assert.deepEqual(parseJsonText('```json\n{"a":1}\n```'), { a: 1 })
    assert.deepEqual(parseJsonText('{"a":2}'), { a: 2 })
    assert.throws(() => parseJsonText("not json"))
    assert.throws(() => parseJsonText(""))
})

test("sanitizeHtml removes scripts, inline handlers and external embeds", () => {
    const dirty = '<div onclick="x()">Hi</div><script>alert(1)</script><iframe src="http://evil"></iframe><link rel="stylesheet" href="http://evil/x.css">'
    const clean = sanitizeHtml(dirty)
    assert.ok(!/script|onclick|iframe|<link/i.test(clean))
    assert.ok(clean.includes("Hi"))
})

test("env validation fails fast on a short JWT secret and requires CLIENT_ORIGIN in production", () => {
    const saved = { ...process.env }
    try {
        process.env.JWT_SECRET = "short"
        resetEnvCache()
        assert.throws(() => getEnv(), /JWT_SECRET/)

        process.env.JWT_SECRET = "y".repeat(40)
        process.env.NODE_ENV = "production"
        delete process.env.CLIENT_ORIGIN
        resetEnvCache()
        assert.throws(() => getEnv(), /CLIENT_ORIGIN/)

        process.env.CLIENT_ORIGIN = "https://a.vercel.app/, https://b.example.com"
        resetEnvCache()
        assert.deepEqual(getEnv().CLIENT_ORIGINS, [ "https://a.vercel.app", "https://b.example.com" ])
    } finally {
        process.env = saved
        resetEnvCache()
    }
})

/* ---------- email verification / password reset ---------- */
test("verify + reset schemas: 6-digit code, normalised email, password rules", () => {
    const { emailOnlySchema, verifyEmailSchema, resetPasswordSchema } = require("../src/validators/auth.validator")
    assert.equal(verifyEmailSchema.parse({ email: " A@B.CO ", otp: " 123456 " }).email, "a@b.co")
    for (const bad of [ "12345", "1234567", "12345a", "", "123 456" ]) {
        assert.equal(verifyEmailSchema.safeParse({ email: "a@b.co", otp: bad }).success, false, `should reject "${bad}"`)
    }
    assert.equal(emailOnlySchema.safeParse({ email: "nope" }).success, false)
    assert.equal(resetPasswordSchema.safeParse({ email: "a@b.co", otp: "123456", password: "short" }).success, false)
    assert.equal(resetPasswordSchema.safeParse({ email: "a@b.co", otp: "123456", password: "longenough1" }).success, true)
})

test("env: Gmail app password is accepted with spaces; email counts as configured only with user AND pass", () => {
    const keep = { ...process.env }
    try {
        process.env.SMTP_USER = " me@gmail.com "
        process.env.SMTP_PASS = "abcd efgh ijkl mnop"
        resetEnvCache()
        const env = getEnv()
        assert.equal(env.SMTP_USER, "me@gmail.com")
        assert.equal(env.SMTP_PASS, "abcdefghijklmnop")
        assert.equal(env.EMAIL_CONFIGURED, true)
        assert.equal(env.SMTP_HOST, "smtp.gmail.com")
        assert.equal(env.SMTP_PORT, 465)

        process.env.SMTP_PASS = ""
        resetEnvCache()
        assert.equal(getEnv().EMAIL_CONFIGURED, false)
    } finally {
        for (const k of [ "SMTP_USER", "SMTP_PASS" ]) { if (keep[ k ] === undefined) delete process.env[ k ]; else process.env[ k ] = keep[ k ] }
        resetEnvCache()
    }
})

test("generated codes are always 6 digits (including leading zeros)", () => {
    const { __test } = require("../src/services/otp.service")
    for (let i = 0; i < 2000; i++) assert.match(__test.generateCode(), /^\d{6}$/)
    assert.notEqual(__test.hashCode("a@b.co", "verify_email", "123456"), __test.hashCode("a@b.co", "reset_password", "123456"))
    assert.notEqual(__test.hashCode("a@b.co", "verify_email", "123456"), __test.hashCode("c@d.co", "verify_email", "123456"))
})
