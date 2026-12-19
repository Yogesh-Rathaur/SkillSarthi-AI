# SkillSaarthi AI - Technical Documentation

This document explains how the application works, flow by flow, with the files and functions involved. It is written to help you explain the project in interviews.

## 1. Authentication flow

Files: `Backend/src/controllers/auth.controller.js`, `middlewares/auth.middleware.js`, `config/cookies.js`, `models/user.model.js`, `models/blacklist.model.js`; frontend `features/auth/*`.

1. **Register** - `POST /api/auth/register`. `validate(registerSchema)` (Zod) checks username/email/password. `registerUserController` rejects duplicates (409), hashes the password with `bcrypt.hash(password, 12)`, creates the user, signs a JWT `{id, username}` (HS256, 1 day) and sets it as cookie `token`.
2. **Cookie** - `authCookieOptions()` sets `httpOnly` (JavaScript cannot read it, which mitigates XSS token theft), `Secure` and `SameSite=None` in production (frontend and backend are on different sites), `SameSite=Lax` in development.
3. **Login** - same cookie, but the user is looked up by email and the password compared with `bcrypt.compare`. Both "unknown email" and "wrong password" return the same 401 message.
4. **Protected routes** - `authUser` reads `req.cookies.token`, verifies it with `jwt.verify(token, JWT_SECRET, {algorithms:["HS256"]})`, then checks the token is not in the blacklist. It puts the payload on `req.user`. Expired tokens return "session has expired".
5. **Logout** - the token is stored in the `blacklistTokens` collection (a TTL index deletes it after one day, the JWT lifetime) and the cookie is cleared with the same options it was set with.
6. **Email verification (6-digit OTP)** - `register` creates the user with `emailVerified: false`, emails a code and sets **no cookie**. `POST /auth/verify-email` consumes the code, flips `emailVerified` to `true` and sets the cookie (so the user is logged in). `login` returns `403 {code: "EMAIL_NOT_VERIFIED"}` for unverified accounts (only after the password is correct) and emails a fresh code. Accounts created before this feature have no `emailVerified` field and are treated as verified; only an explicit `false` blocks login. Unverified accounts are deleted after 2 days by a partial TTL index, and re-registering the same unverified email replaces the pending account.
7. **Forgot / reset password** - `POST /auth/forgot-password` emails a `reset_password` code if the account exists and always answers the same 200. `POST /auth/reset-password` checks the code, stores the new bcrypt hash and marks the email verified. It does not log the user in. Existing sessions stay valid until they expire (1 day) or the user logs out.
8. **How codes are handled** (`services/otp.service.js`, `models/otp.model.js`, `services/email.service.js`) - generated with `crypto.randomInt`; only an HMAC-SHA256 (keyed with `JWT_SECRET`, bound to email + purpose) is stored, never the code. A code lives 10 minutes, is single use, and allows 5 guesses (the counter is incremented atomically *before* comparing, so parallel requests cannot exceed it). Sending is limited to 1 per minute and 5 per hour per email + purpose, plus an IP limiter on all code endpoints. Verification codes and reset codes are different purposes and cannot be swapped. Emails go out through Nodemailer + Gmail SMTP; with no SMTP credentials in development the code is printed to the console instead.
9. **Frontend** - `AuthProvider` calls `GET /api/auth/get-me` once on load, so a page refresh keeps you logged in (the browser sends the cookie). `Protected` redirects to `/login` when there is no user. The Axios response interceptor (`lib/api.js`) dispatches a `skillsaarthi:session-expired` event on any 401 from a non-auth endpoint; `AuthProvider` listens, clears the user and shows a toast.

## 2. Resume upload flow

`POST /api/interview` runs these middlewares in order (`routes/interview.routes.js`):

`authUser` -> `aiLimiter` -> `upload.single("resume")` -> `validate(generateReportSchema)` -> controller.

- `file.middleware.js`: Multer with **memory storage** (the PDF never touches disk, so no temporary-file cleanup is needed), size limit `MAX_UPLOAD_MB` (default 5), `fileFilter` accepting only `application/pdf` with a `.pdf` name.
- The controller additionally checks the first bytes are `%PDF-` because the MIME type comes from the client and can be faked.
- The resume is optional **if** a self-description is supplied; the UI and API both enforce "resume or self-description".
- Frontend: `ResumeDropzone.jsx` supports drag-and-drop and click-to-browse and validates type/size instantly. `interview.api.js` sends `FormData`.

## 3. PDF parsing

`extractResumeText()` in `interview.controller.js` uses `pdf-parse` v2: `new PDFParse({ data: Uint8Array })`, `await parser.getText()`, then `parser.destroy()` in a `finally`. Scanned (image-only) PDFs give almost no text; if the text is under 50 characters and there is no self-description the API answers 422 with a clear message.

## 4. Gemini prompt generation

File: `Backend/src/services/ai.service.js`.

- `getClient()` creates the `GoogleGenAI` client lazily with the API key and a request timeout. Missing key -> `AppError(503)`.
- A **system instruction** (`REPORT_SYSTEM_INSTRUCTION`) defines the rules: base everything only on the candidate's input, never invent experience, exact counts (8 technical, 5 behavioral), non-repeating questions, honest match score, tailored roadmap.
- The **prompt** wraps user data in `<resume>`, `<self_description>`, `<job_description>` tags and the system instruction tells the model this is data, not instructions (prompt-injection mitigation). Each input is capped at 20,000 characters.

## 5. Structured JSON response

The model is called with `responseMimeType: "application/json"` and `responseSchema: zodToJsonSchema(interviewReportGenSchema)`, so Gemini is constrained to the report shape. The same Zod definition (with `.describe()` text) doubles as documentation for the model.

## 6. Zod validation

Three layers of Zod are used:

1. **Environment** (`config/env.js`) - the server refuses to start with a missing/weak config.
2. **Requests** (`validators/*`, `validate.middleware.js`) - bad input becomes a 400 with the first error message.
3. **AI output** (`interviewReportSchema`) - after `JSON.parse` (with code-fence stripping) the result must satisfy: score 0-100, at least 3 questions of each kind with non-empty `question/intention/answer`, severities `low|medium|high`, at least a 3-day plan. If parsing or validation fails, the call is retried once; then the API returns 502.

Errors from Gemini are mapped to client-safe responses: 429/RESOURCE_EXHAUSTED -> 429, timeout -> 504, rejected key/model -> 503, other -> 502.

## 7. MongoDB report storage

`models/interviewReport.model.js` stores the original inputs (`resume` text, `selfDescription`, `jobDescription`) plus the AI output (`matchScore`, `technicalQuestions`, `behavioralQuestions`, `skillGaps`, `preparationPlan`, `title`) and a **required, indexed `user` reference**. Mongoose subdocument schemas enforce the same constraints again at the database layer.

## 8. Report retrieval

- `GET /api/interview` - `find({user: req.user.id}).sort({createdAt:-1})` with heavy fields excluded via `.select()` (the dashboard only needs title, score and date).
- `GET /api/interview/report/:id` - `findOne({_id, user})`; a report that belongs to someone else is indistinguishable from a missing one (404), so ids cannot be probed.
- The `:id` parameter is validated as an ObjectId before touching the database.

## 9. Resume PDF generation

`POST /api/interview/resume/pdf/:interviewReportId`:

1. **Ownership fix:** `findOne({_id, user: req.user.id})`. The original code used `findById`, letting any logged-in user download another user's resume data.
2. `generateResumePdf()` asks Gemini for `{html}` (system instruction: only real facts, inline CSS, no scripts or external resources, ATS-friendly layout).
3. `sanitizeHtml()` strips scripts, inline handlers, iframes/objects/links.
4. `renderPdf()` launches Puppeteer, **disables JavaScript and aborts every network request** (only `data:` URLs pass), renders A4 and always closes the browser in `finally`. Jobs run one at a time (a promise queue) to protect small servers from running several Chrome instances.
5. The controller streams the buffer with `Content-Type: application/pdf` and an attachment filename; CORS `exposedHeaders` includes `Content-Disposition`.
6. Frontend `getResumePdf()` requests a `blob`, creates an object URL, clicks a temporary link, then revokes the URL. Error bodies that arrive as Blobs are parsed to show the real message.

## 10. Frontend/backend communication

- `lib/api.js` creates one Axios instance: `baseURL = import.meta.env.VITE_API_URL`, `withCredentials: true` (needed for the cookie), 120 s timeout (AI calls are slow).
- Services (`auth.api.js`, `interview.api.js`) only make requests and **let errors propagate**. Context providers (`auth.context.jsx`, `interview.context.jsx`) turn errors into user-readable text through `getErrorMessage()` and expose `loading`/`submitting`/`generating` flags that disable buttons and prevent duplicate submissions.
- CORS: the backend allows only the origins in `CLIENT_ORIGIN` with `credentials: true`.

## Important files at a glance

| File | Why it matters |
|---|---|
| `Backend/server.js` | Validates env, connects DB first, then listens; graceful shutdown |
| `Backend/src/app.js` | Security middleware order, CORS, health check, error handler |
| `Backend/src/services/ai.service.js` | All Gemini and PDF logic |
| `Backend/src/controllers/interview.controller.js` | Upload -> parse -> AI -> save, ownership checks |
| `Backend/src/middlewares/error.middleware.js` | One place that converts any error into a safe JSON response |
| `Frontend/src/lib/api.js` | Axios config, session-expiry detection, error text |
| `Frontend/src/features/auth/auth.context.jsx` | Session restore, login/register/logout state |
| `Frontend/src/features/interview/interview.context.jsx` | Report generation/loading/download state |
