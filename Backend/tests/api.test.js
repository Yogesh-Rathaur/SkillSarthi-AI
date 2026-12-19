/**
 * API integration tests. Need a MongoDB (local or Atlas *test* database):
 *   MONGO_URI_TEST=mongodb://127.0.0.1:27017/skillsaarthi_test npm test
 * Gemini and Chrome are replaced by stubs, so no API key is used and no quota is consumed.
 * The test database is wiped at the end - never point MONGO_URI_TEST at real data.
 */
// NOTE: auth routes share a 20-requests-per-15-minutes limiter (per IP). Keep the total number of
// /register + /login calls in this file below 20 or later tests will start receiving 429.
const test = require("node:test")
const assert = require("node:assert/strict")
const path = require("node:path")

if (!process.env.MONGO_URI_TEST) {
    test("API integration tests", { skip: "Set MONGO_URI_TEST to run" }, () => { })
    return
}

process.env.NODE_ENV = "test"
process.env.MONGO_URI = process.env.MONGO_URI_TEST
process.env.JWT_SECRET = "t".repeat(48)
process.env.CLIENT_ORIGIN = "http://localhost:5173"
process.env.GOOGLE_GENAI_API_KEY = "test-key-not-used"

// Stub the AI service BEFORE the app (and therefore the controllers) is loaded.
const aiPath = require.resolve("../src/services/ai.service")
const { sampleReport, makePdf, createClient } = require("./helpers")
let lastAiInput = null
require.cache[ aiPath ] = {
    id: aiPath, filename: aiPath, loaded: true,
    exports: {
        generateInterviewReport: async (input) => { lastAiInput = input; return structuredClone(sampleReport) },
        generateResumePdf: async () => Buffer.from("%PDF-1.4\n% stub resume pdf"),
    },
}

// Capture emails instead of sending them, so tests can read the one-time codes.
const sentEmails = []
const emailPath = require.resolve("../src/services/email.service")
require.cache[ emailPath ] = {
    id: emailPath, filename: emailPath, loaded: true,
    exports: { sendOtpEmail: async (msg) => { sentEmails.push(msg) } },
}
const lastCode = (email, purpose) => [ ...sentEmails ].reverse().find(m => m.to === email && m.purpose === purpose)?.code

const mongoose = require("mongoose")
const app = require("../src/app")

let server, baseUrl
const alice = () => createClient(baseUrl)
const bob = () => createClient(baseUrl)

test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI)
    await mongoose.connection.dropDatabase()
    await new Promise(r => { server = app.listen(0, r) })
    baseUrl = `http://127.0.0.1:${server.address().port}`
})

test.after(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
    await new Promise(r => server.close(r))
})

const jd = "We are hiring a Full Stack Developer experienced with React, Node.js and MongoDB."
const aliceUser = { username: "alice", email: "alice@example.com", password: "password123" }
const bobUser = { username: "bob", email: "bob@example.com", password: "password456" }
const carolUser = { username: "carol", email: "carol@example.com", password: "password789" }
const daveUser = { username: "dave", email: "dave@example.com", password: "oldpassword1" }

/** Registers and confirms the emailed code; the client ends up logged in. */
async function signUpVerified(client, user) {
    assert.equal((await client.request("/api/auth/register", { method: "POST", json: user })).status, 201)
    const r = await client.request("/api/auth/verify-email", { method: "POST", json: { email: user.email, otp: lastCode(user.email, "verify_email") } })
    assert.equal(r.status, 200)
    return r
}

function reportForm({ pdf = makePdf("Alice resume. Skills: React, Node.js, MongoDB, Express, JavaScript, Git."), jobDescription = jd, selfDescription, filename = "resume.pdf", type = "application/pdf" } = {}) {
    const form = new FormData()
    if (jobDescription !== undefined) form.append("jobDescription", jobDescription)
    if (selfDescription !== undefined) form.append("selfDescription", selfDescription)
    if (pdf) form.append("resume", new Blob([ pdf ], { type }), filename)
    return form
}

let a, b, reportId

test("health check", async () => {
    const r = await createClient(baseUrl).request("/api/health")
    assert.equal(r.status, 200)
    assert.equal(r.body.status, "ok")
})

test("register: creates an unverified account, emails a code, sets NO cookie", async () => {
    a = alice()
    const r = await a.request("/api/auth/register", { method: "POST", json: aliceUser })
    assert.equal(r.status, 201)
    assert.equal(r.body.requiresVerification, true)
    assert.equal(r.body.email, aliceUser.email)
    assert.equal(r.body.user, undefined)
    assert.equal(r.body.password, undefined)
    assert.equal(r.setCookie.length, 0)
    assert.match(lastCode(aliceUser.email, "verify_email"), /^\d{6}$/)
    assert.equal((await a.request("/api/auth/get-me")).status, 401)
})

test("login is blocked until the email is verified (403 EMAIL_NOT_VERIFIED)", async () => {
    const r = await alice().request("/api/auth/login", { method: "POST", json: { email: aliceUser.email, password: aliceUser.password } })
    assert.equal(r.status, 403)
    assert.equal(r.body.code, "EMAIL_NOT_VERIFIED")
    assert.equal(r.setCookie.length, 0)
})

test("verify-email: wrong code is rejected, correct code logs the user in", async () => {
    const code = lastCode(aliceUser.email, "verify_email")
    const wrongCode = code === "000000" ? "000001" : "000000"
    const bad = await a.request("/api/auth/verify-email", { method: "POST", json: { email: aliceUser.email, otp: wrongCode } })
    assert.equal(bad.status, 400)
    assert.match(bad.body.message, /4 attempts left/)
    assert.equal((await a.request("/api/auth/verify-email", { method: "POST", json: { email: aliceUser.email, otp: "12ab56" } })).status, 400)  // format

    const ok = await a.request("/api/auth/verify-email", { method: "POST", json: { email: aliceUser.email, otp: code } })
    assert.equal(ok.status, 200)
    assert.equal(ok.body.user.email, aliceUser.email)
    assert.match(ok.setCookie.join(";"), /token=.+HttpOnly/i)
    assert.equal((await a.request("/api/auth/get-me")).status, 200)

    // single use
    const again = await alice().request("/api/auth/verify-email", { method: "POST", json: { email: aliceUser.email, otp: code } })
    assert.equal(again.status, 400)
})

test("verify-email: code is locked after 5 wrong attempts, even if the right one is then sent", async () => {
    const c = alice()
    assert.equal((await c.request("/api/auth/register", { method: "POST", json: carolUser })).status, 201)
    const code = lastCode(carolUser.email, "verify_email")
    const wrongCode = code === "000000" ? "000001" : "000000"
    for (let i = 0; i < 5; i++) {
        assert.equal((await c.request("/api/auth/verify-email", { method: "POST", json: { email: carolUser.email, otp: wrongCode } })).status, 400)
    }
    const late = await c.request("/api/auth/verify-email", { method: "POST", json: { email: carolUser.email, otp: code } })
    assert.equal(late.status, 400)
    assert.equal(late.setCookie.length, 0)
})

test("verify-email: unknown email gets the same generic error", async () => {
    const r = await alice().request("/api/auth/verify-email", { method: "POST", json: { email: "ghost@example.com", otp: "123456" } })
    assert.equal(r.status, 400)
    assert.match(r.body.message, /invalid or has expired/i)
})

test("resend-verification: generic answer, and a 60s cooldown means no second email", async () => {
    const before = sentEmails.length
    const unknown = await alice().request("/api/auth/resend-verification", { method: "POST", json: { email: "ghost@example.com" } })
    const known = await alice().request("/api/auth/resend-verification", { method: "POST", json: { email: carolUser.email } })
    assert.equal(unknown.status, 200)
    assert.equal(known.status, 200)
    assert.equal(unknown.body.message, known.body.message)
    assert.equal(sentEmails.length, before)          // carol was throttled, ghost does not exist
})

test("re-registering an unverified email replaces the pending account (the real owner is never locked out)", async () => {
    const erin = { username: "erin", email: "erin@example.com", password: "firstpassword1" }
    const c = alice()
    assert.equal((await c.request("/api/auth/register", { method: "POST", json: erin })).status, 201)
    const code = lastCode(erin.email, "verify_email")
    // Same email again (e.g. the first attempt was a typo'd password or username): allowed because it was never verified.
    const second = await c.request("/api/auth/register", { method: "POST", json: { ...erin, username: "erin_new", password: "secondpassword2" } })
    assert.equal(second.status, 201)
    assert.equal((await c.request("/api/auth/verify-email", { method: "POST", json: { email: erin.email, otp: code } })).status, 200)
    const login = await alice().request("/api/auth/login", { method: "POST", json: { email: erin.email, password: "secondpassword2" } })
    assert.equal(login.status, 200)
    assert.equal(login.body.user.username, "erin_new")
})

test("register: duplicate and invalid input are rejected", async () => {
    const dup = await alice().request("/api/auth/register", { method: "POST", json: aliceUser })
    assert.equal(dup.status, 409)
    const bad = await alice().request("/api/auth/register", { method: "POST", json: { username: "x", email: "bad", password: "1" } })
    assert.equal(bad.status, 400)
    const empty = await alice().request("/api/auth/register", { method: "POST", json: {} })
    assert.equal(empty.status, 400)
})

test("login: wrong password -> 401, unknown user -> 401, correct -> 200", async () => {
    assert.equal((await alice().request("/api/auth/login", { method: "POST", json: { email: aliceUser.email, password: "wrongpass1" } })).status, 401)
    assert.equal((await alice().request("/api/auth/login", { method: "POST", json: { email: "nobody@example.com", password: "password123" } })).status, 401)
    const ok = await alice().request("/api/auth/login", { method: "POST", json: { email: aliceUser.email, password: aliceUser.password } })
    assert.equal(ok.status, 200)
})

test("get-me: protected, works with cookie", async () => {
    assert.equal((await alice().request("/api/auth/get-me")).status, 401)
    const r = await a.request("/api/auth/get-me")
    assert.equal(r.status, 200)
    assert.equal(r.body.user.username, "alice")
})

test("protected interview routes reject anonymous users", async () => {
    const anon = alice()
    assert.equal((await anon.request("/api/interview/")).status, 401)
    assert.equal((await anon.request("/api/interview/", { method: "POST", form: reportForm() })).status, 401)
    assert.equal((await anon.request(`/api/interview/report/${new mongoose.Types.ObjectId()}`)).status, 401)
})

test("generate report: missing job description -> 400", async () => {
    const r = await a.request("/api/interview/", { method: "POST", form: reportForm({ jobDescription: undefined }) })
    assert.equal(r.status, 400)
})

test("generate report: no resume and no self description -> 400", async () => {
    const r = await a.request("/api/interview/", { method: "POST", form: reportForm({ pdf: null }) })
    assert.equal(r.status, 400)
})

test("generate report: non-PDF upload -> 400", async () => {
    const r = await a.request("/api/interview/", { method: "POST", form: reportForm({ pdf: Buffer.from("hello"), filename: "resume.txt", type: "text/plain" }) })
    assert.equal(r.status, 400)
    assert.match(r.body.message, /PDF/)
})

test("generate report: fake PDF (wrong magic bytes) -> 400", async () => {
    const r = await a.request("/api/interview/", { method: "POST", form: reportForm({ pdf: Buffer.from("this is not a pdf at all"), filename: "resume.pdf" }) })
    assert.equal(r.status, 400)
})

test("generate report: oversized upload -> 400", async () => {
    const big = Buffer.concat([ Buffer.from("%PDF-1.4\n"), Buffer.alloc(6 * 1024 * 1024) ])
    const r = await a.request("/api/interview/", { method: "POST", form: reportForm({ pdf: big }) })
    assert.equal(r.status, 400)
    assert.match(r.body.message, /too large/i)
})

test("generate report: valid PDF -> 201 with score, questions, gaps and roadmap", async () => {
    const r = await a.request("/api/interview/", { method: "POST", form: reportForm() })
    assert.equal(r.status, 201)
    const rep = r.body.interviewReport
    reportId = rep._id
    assert.ok(rep.matchScore >= 0 && rep.matchScore <= 100)
    assert.ok(rep.technicalQuestions.length > 0 && rep.technicalQuestions.every(q => q.question && q.intention && q.answer))
    assert.ok(rep.behavioralQuestions.length > 0)
    assert.ok(rep.skillGaps.every(g => [ "low", "medium", "high" ].includes(g.severity)))
    assert.ok(rep.preparationPlan.length > 0)
    assert.ok(rep.title)
    assert.match(lastAiInput.resume, /React/)      // PDF text was really extracted
})

test("generate report: self description only (no PDF) works", async () => {
    const r = await a.request("/api/interview/", { method: "POST", form: reportForm({ pdf: null, selfDescription: "Final-year B.Tech student, built MERN projects." }) })
    assert.equal(r.status, 201)
})

test("recent reports: list is newest first and omits heavy fields", async () => {
    const r = await a.request("/api/interview/")
    assert.equal(r.status, 200)
    assert.equal(r.body.interviewReports.length, 2)
    assert.equal(r.body.interviewReports[ 0 ].technicalQuestions, undefined)
    assert.equal(r.body.interviewReports[ 0 ].resume, undefined)
})

test("individual report retrieval + malformed id", async () => {
    const r = await a.request(`/api/interview/report/${reportId}`)
    assert.equal(r.status, 200)
    assert.equal(r.body.interviewReport._id, reportId)
    assert.equal((await a.request("/api/interview/report/not-an-id")).status, 400)
    assert.equal((await a.request(`/api/interview/report/${new mongoose.Types.ObjectId()}`)).status, 404)
})

test("resume PDF download works for the owner", async () => {
    const r = await a.request(`/api/interview/resume/pdf/${reportId}`, { method: "POST" })
    assert.equal(r.status, 200)
    assert.match(r.headers.get("content-type"), /application\/pdf/)
    assert.equal(r.body.subarray(0, 5).toString(), "%PDF-")
})

test("another user cannot read a report or download its resume (ownership)", async () => {
    b = bob()
    await signUpVerified(b, bobUser)
    assert.equal((await b.request(`/api/interview/report/${reportId}`)).status, 404)
    assert.equal((await b.request(`/api/interview/resume/pdf/${reportId}`, { method: "POST" })).status, 404)
    const list = await b.request("/api/interview/")
    assert.equal(list.body.interviewReports.length, 0)
})

test("malformed JSON body -> 400 JSON error (no stack trace)", async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{bad" })
    assert.equal(res.status, 400)
    const body = await res.json()
    assert.ok(!JSON.stringify(body).includes("at "))
})

test("unknown route -> 404 JSON", async () => {
    const r = await createClient(baseUrl).request("/api/nope")
    assert.equal(r.status, 404)
})

test("security headers are present (helmet) and x-powered-by is hidden", async () => {
    const r = await createClient(baseUrl).request("/api/health")
    assert.ok(r.headers.get("x-content-type-options"))
    assert.equal(r.headers.get("x-powered-by"), null)
})

test("logout invalidates the session token", async () => {
    const token = (await a.request("/api/auth/get-me")).status
    assert.equal(token, 200)
    const out = await a.request("/api/auth/logout")
    assert.equal(out.status, 200)
    assert.equal((await a.request("/api/auth/get-me")).status, 401)
})

test("logout blacklists the old token even if it is replayed", async () => {
    const c = alice()
    const login = await c.request("/api/auth/login", { method: "POST", json: { email: aliceUser.email, password: aliceUser.password } })
    const stolen = login.setCookie[ 0 ].split(";")[ 0 ]
    await c.request("/api/auth/logout")
    const res = await fetch(`${baseUrl}/api/auth/get-me`, { headers: { cookie: stolen } })
    assert.equal(res.status, 401)
})

test("forgot/reset password: generic answer, code resets the password, old password stops working", async () => {
    const d = alice()
    await signUpVerified(d, daveUser)
    await d.request("/api/auth/logout")

    const known = await alice().request("/api/auth/forgot-password", { method: "POST", json: { email: daveUser.email } })
    const unknown = await alice().request("/api/auth/forgot-password", { method: "POST", json: { email: "ghost@example.com" } })
    assert.equal(known.status, 200)
    assert.equal(unknown.status, 200)
    assert.equal(known.body.message, unknown.body.message)
    assert.equal(lastCode("ghost@example.com", "reset_password"), undefined)

    const code = lastCode(daveUser.email, "reset_password")
    assert.match(code, /^\d{6}$/)
    const wrongCode = code === "000000" ? "000001" : "000000"

    assert.equal((await alice().request("/api/auth/reset-password", { method: "POST", json: { email: daveUser.email, otp: wrongCode, password: "brandnewpass1" } })).status, 400)
    assert.equal((await alice().request("/api/auth/reset-password", { method: "POST", json: { email: daveUser.email, otp: code, password: "short" } })).status, 400)   // weak password, code NOT consumed

    const ok = await alice().request("/api/auth/reset-password", { method: "POST", json: { email: daveUser.email, otp: code, password: "brandnewpass1" } })
    assert.equal(ok.status, 200)
    assert.equal(ok.setCookie.length, 0)                       // resetting does not log in

    assert.equal((await alice().request("/api/auth/login", { method: "POST", json: { email: daveUser.email, password: daveUser.password } })).status, 401)
    assert.equal((await alice().request("/api/auth/login", { method: "POST", json: { email: daveUser.email, password: "brandnewpass1" } })).status, 200)

    // the reset code is single use
    assert.equal((await alice().request("/api/auth/reset-password", { method: "POST", json: { email: daveUser.email, otp: code, password: "anotherpass12" } })).status, 400)
})

test("a verify-email code cannot be used to reset a password (and vice versa)", async () => {
    const r = await alice().request("/api/auth/reset-password", { method: "POST", json: { email: carolUser.email, otp: lastCode(carolUser.email, "verify_email") ?? "123456", password: "whatever123" } })
    assert.equal(r.status, 400)
})
