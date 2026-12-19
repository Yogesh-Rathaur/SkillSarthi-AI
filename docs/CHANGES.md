# Change Log, Modified Files and Known Limitations

## Findings from the inspection of the original code

| # | Issue in original | Fix |
|---|---|---|
| 1 | `generateResumePdfController` used `findById` - any logged-in user could generate/download another user's resume | `findOne({_id, user})` |
| 2 | `connectToDB` swallowed errors, server listened anyway | DB first; exit(1) on failure |
| 3 | Hard-coded `localhost` in CORS and both Axios instances, port 3000 fixed | env-driven (`CLIENT_ORIGIN`, `PORT`, `VITE_API_URL`) |
| 4 | Cookies set without httpOnly/secure/sameSite/maxAge | `config/cookies.js` |
| 5 | No input validation; controller crashed (`req.file.buffer`) with no upload | Zod validators, explicit checks |
| 6 | Multer accepted any file type; frontend advertised DOCX/5 MB while backend allowed 3 MB and has no DOCX parser | PDF-only (MIME + extension + magic bytes), 5 MB both sides |
| 7 | AI output used with a bare `JSON.parse`, no validation, no timeout/quota handling, client created at import (crash if key missing) | Zod-validated, retry once, timeout, error mapping, lazy client |
| 8 | Puppeteer launched with defaults, JS enabled and network allowed on model-generated HTML | `--no-sandbox`, JS off, requests blocked, sanitiser, `finally` close, queue |
| 9 | Frontend swallowed all errors; `useInterview` returned `response.interviewReport` on null (crash); data re-fetched by every hook usage | Errors surfaced via toasts, state in context, explicit loaders |
| 10 | Login/Register navigated to `/` even on failure | navigate only on success |
| 11 | Fake controls: footer links to `#`, "0 / 5000" counter static, hard-coded "Strong match" text | removed / made real |
| 12 | `Home.jsx` had no validation; submit never disabled | validation + disabled state |
| 13 | No SPA rewrite - refreshing `/interview/:id` on Vercel would 404 | `Frontend/vercel.json` |
| 14 | Blacklisted tokens never expired; no unique index | TTL + unique index |
| 15 | Behavioral question model error message said "Technical question" | corrected |

## Modified / added files

**Backend** - modified: `package.json`, `server.js`, `.gitignore`, `src/app.js`, `src/config/database.js`, `src/controllers/auth.controller.js`, `src/controllers/interview.controller.js`, `src/middlewares/auth.middleware.js`, `src/middlewares/file.middleware.js`, `src/models/user.model.js`, `src/models/blacklist.model.js`, `src/models/interviewReport.model.js`, `src/routes/auth.routes.js`, `src/routes/interview.routes.js`, `src/services/ai.service.js`.
Added: `.env.example`, `.puppeteerrc.cjs`, `src/config/env.js`, `src/config/cookies.js`, `src/utils/AppError.js`, `src/validators/auth.validator.js`, `src/validators/interview.validator.js`, `src/middlewares/validate.middleware.js`, `src/middlewares/rateLimit.middleware.js`, `src/middlewares/error.middleware.js`, `tests/helpers.js`, `tests/unit.test.js`, `tests/api.test.js`.

**Frontend** - modified: `index.html`, `package.json`, `.gitignore`, `src/main.jsx` (unchanged content, imports the new `style.scss`), `src/App.jsx`, `src/app.routes.jsx`, `src/style.scss`, `src/features/auth/*` (context, hook, service, Protected, Login, Register, styles), `src/features/interview/*` (context, hook, service, Home, Interview, styles).
Added: `.env.example`, `vercel.json`, `public/logo.svg`, `src/lib/api.js`, `src/components/{Logo,Navbar,Spinner,Toast}.jsx`, `src/style/{tokens,base,components}.scss`, `src/features/auth/components/AuthShell.jsx`, `src/features/interview/components/{ResumeDropzone,ScoreRing}.jsx`.
Removed: `public/vite.svg`, `README.md` (Vite default), `src/style/button.scss` was rewritten.

**Root** - added: `README.md`, `.gitignore`, `render.yaml`, `docs/*`.

**Dependency changes** - Backend added `helmet`, `express-rate-limit`, dev `nodemon`; scripts `start`, `dev`, `test`. Frontend: none. **Run `npm install` in both folders** to refresh the lock files.

## Preserved behaviour

All routes and paths are unchanged (`/api/auth/*`, `/api/interview`, `/api/interview/report/:id`, `/api/interview/resume/pdf/:id`), existing environment variable names (`MONGO_URI`, `JWT_SECRET`, `GOOGLE_GENAI_API_KEY`) and the database collections/field names are unchanged, so existing data keeps working. Intentional behaviour changes: login failures now return 401 (was 400); duplicate registration returns 409 (was 400); passwords of new accounts must be 8+ characters; upload limit 5 MB (was 3 MB).

## Known limitations

- Nothing has been run end to end (see TESTING.md); expect small integration fixes on first run.
- PDF resumes only; scanned/image PDFs are not OCR'd.
- Cross-site cookie issue between Vercel and Render (DEPLOYMENT.md section 5).
- Rate limiting and PDF queue are in-memory: they reset on restart and are per instance.
- JWT sessions last 1 day with no refresh token. Email verification and password reset exist (see below), but a password reset does not revoke sessions that are already logged in.
- Gmail SMTP does not work from Render's free plan (outbound SMTP ports are blocked); see DEPLOYMENT.md.
- Chrome on small Render instances may run out of memory.
- Gemini model name defaults to the original `gemini-3-flash-preview`; availability depends on your key.
- No screenshots are included; the README has a placeholder.

## Email verification and password reset (added later)

Signup now requires confirming a 6-digit emailed code; forgot/reset password uses the same mechanism; email is sent with Nodemailer over Gmail SMTP.

**Behaviour changes:** `POST /auth/register` no longer logs the user in (201 without a cookie; the user is logged in by `POST /auth/verify-email`). `POST /auth/login` can answer `403` with `code: "EMAIL_NOT_VERIFIED"`. Error bodies may now include a `code` field. Existing accounts keep working without verification.

**Backend** - added: `src/models/otp.model.js`, `src/services/email.service.js`, `src/services/otp.service.js`. Modified: `package.json` (+`nodemailer`), `server.js`, `.env.example`, `src/config/env.js`, `src/models/user.model.js` (`emailVerified`, timestamps, TTL index for unverified accounts), `src/controllers/auth.controller.js`, `src/routes/auth.routes.js`, `src/validators/auth.validator.js`, `src/middlewares/rateLimit.middleware.js`, `src/middlewares/error.middleware.js`, `tests/*`.

**Frontend** - added: `pages/{VerifyEmail,ForgotPassword,ResetPassword}.jsx`, `components/{OtpInput,ResendCode}.jsx`, `hooks/useCooldown.js`. Modified: `app.routes.jsx`, `auth.context.jsx`, `auth.api.js`, `Login.jsx` ("Forgot password?" link, redirect when unverified), `Register.jsx` (goes to the verify page), `auth.form.scss`, `lib/api.js`.

**Render:** `render.yaml` gained `SMTP_USER` and `SMTP_PASS`. Run `npm install` in `Backend` to get `nodemailer`.
