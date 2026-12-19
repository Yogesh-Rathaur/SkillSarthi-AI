# SkillSaarthi AI

**Your AI-Powered Career Companion**
*Bridge your skill gap. Prepare for your next role.*

SkillSaarthi AI is a full-stack MERN + GenAI web app. You upload your resume (PDF), paste a target job description and optionally add a short self-description. Google Gemini then produces a personalised interview-preparation report: match score, technical and behavioral questions (each with the interviewer's intention and a suggested answer), skill gaps with severity, and a day-wise roadmap. It can also generate an ATS-friendly resume PDF tailored to the role.

> **Status:** code complete, but **not yet run end-to-end** by the author of this change set (see [docs/TESTING.md](docs/TESTING.md) for exactly what was and was not verified). Nothing is deployed yet.

## Problem statement

Students and early-career developers often do not know how well their profile matches a job, which skills to close first, or what an interviewer is really asking. Generic question lists do not account for the candidate's own resume or the specific job description. SkillSaarthi AI turns those two inputs into a focused plan.

## Features

- Register / login / logout with JWT in an httpOnly cookie; session survives page refresh
- Resume upload (PDF only, drag-and-drop, type and size feedback)
- Job description + self-description forms with live validation
- AI interview report: match score (0-100), 8 technical + 5 behavioral questions with *interviewer intention* and *suggested answer*, skill gaps (low/medium/high), 7-day preparation roadmap, job title
- Recent reports list and per-report view (only the owner can open a report)
- Tailored ATS-friendly resume PDF download
- Dark responsive UI, loading / empty / error states, toast notifications, no duplicate submissions

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 7, React Router 7, Axios, SCSS |
| Backend | Node.js (>=20), Express 5, Mongoose 9 |
| Database | MongoDB (local or Atlas) |
| AI | Google Gemini via `@google/genai` (structured JSON output) |
| Validation | Zod (request bodies, env, and AI responses) |
| Security | Helmet, express-rate-limit, bcryptjs, JWT, CORS allow-list |
| Files / PDF | Multer (memory storage), pdf-parse (read), Puppeteer (write) |

## Architecture

```mermaid
flowchart LR
    U[Browser - React/Vite SPA] -- "HTTPS + httpOnly cookie" --> A[Express API]
    A -- Mongoose --> D[(MongoDB)]
    A -- "structured JSON prompt" --> G[Google Gemini]
    A -- "HTML -> PDF" --> P[Puppeteer / Chrome]
    subgraph Express API
      M1[helmet + cors + rate limit] --> M2[auth middleware] --> M3[zod validation + multer] --> C[controllers] --> S[ai.service]
    end
```

Request flow for "Generate report": `POST /api/interview` -> auth -> per-user AI rate limit -> multer (PDF only, size limit) -> Zod validation -> `pdf-parse` text extraction -> Gemini (JSON mode) -> Zod validation of the AI output -> save in MongoDB -> return report. Details: [docs/TECHNICAL.md](docs/TECHNICAL.md).

## Folder structure

```
skillsaarthi-ai/
├── Backend/
│   ├── server.js                 # validates env, connects DB, then listens
│   ├── .env.example
│   ├── .puppeteerrc.cjs          # keeps Chrome inside the project (needed on Render)
│   ├── src/
│   │   ├── app.js                # helmet, CORS, parsers, health check, routes, error handler
│   │   ├── config/               # env.js (Zod), database.js, cookies.js
│   │   ├── controllers/          # auth.controller.js, interview.controller.js
│   │   ├── middlewares/          # auth, file (multer), validate, rateLimit, error
│   │   ├── models/               # user, interviewReport, blacklist (logged-out tokens)
│   │   ├── routes/               # auth.routes.js, interview.routes.js
│   │   ├── services/ai.service.js# Gemini prompts, Zod validation, PDF rendering
│   │   ├── validators/           # Zod request schemas
│   │   └── utils/AppError.js
│   └── tests/                    # unit.test.js, api.test.js, helpers.js
├── Frontend/
│   ├── index.html, vercel.json, .env.example
│   ├── public/logo.svg
│   └── src/
│       ├── lib/api.js            # Axios instance + error helpers
│       ├── components/           # Logo, Navbar, Spinner, Toast
│       ├── style/                # design tokens, base, buttons, shared components
│       └── features/
│           ├── auth/             # context, hooks, services, pages, Protected route
│           └── interview/        # context, hooks, services, pages, components, styles
├── docs/                         # TECHNICAL.md, TESTING.md, DEPLOYMENT.md, CHANGES.md
├── render.yaml                   # optional Render blueprint
└── README.md
```

## Prerequisites

- Node.js 20 or newer and npm
- A MongoDB database (local install, or a free MongoDB Atlas cluster)
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)
- (Linux servers only) system libraries Chrome needs, if Puppeteer cannot launch

## Installation and local development

```bash
git clone <your-repo-url> skillsaarthi-ai
cd skillsaarthi-ai
```

### Backend

```bash
cd Backend
cp .env.example .env        # then fill in the values (see table below)
npm install                 # also downloads Chrome for Puppeteer into Backend/.cache
npm run dev                 # http://localhost:3000  (use `npm start` without nodemon)
```

Check it: open `http://localhost:3000/api/health` -> `{"status":"ok", ...}`.

### Frontend

```bash
cd Frontend
cp .env.example .env        # VITE_API_URL=http://localhost:3000
npm install
npm run dev                 # http://localhost:5173
```

### MongoDB

- **Local:** `MONGO_URI=mongodb://127.0.0.1:27017/skillsaarthi`
- **Atlas:** create a free cluster, a database user, and under *Network Access* allow your IP (and `0.0.0.0/0` for Render, or Render's outbound IPs). Use the `mongodb+srv://...` string and add the database name (`/skillsaarthi`) before the `?`.

If the database cannot be reached, the server exits with an error instead of starting in a broken state.

### Gemini API

Create a key in Google AI Studio and set `GOOGLE_GENAI_API_KEY`. The model defaults to `gemini-3-flash-preview` (the model used by the original code) and can be changed with `GEMINI_MODEL` without touching code. Without a key the server still starts and AI endpoints answer `503`.

## Environment variables

**Backend (`Backend/.env`)**

| Variable | Required | Description |
|---|---|---|
| `MONGO_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | >= 32 random characters |
| `GOOGLE_GENAI_API_KEY` | for AI features | Gemini API key |
| `SMTP_USER` | production | Gmail address that sends the verification / reset codes |
| `SMTP_PASS` | production | Gmail **App Password** (16 chars, spaces ignored), not your normal password. In development, leave both empty and codes are printed to the server console |
| `EMAIL_FROM` | no | Default `SkillSaarthi AI <SMTP_USER>` |
| `SMTP_HOST` / `SMTP_PORT` | no | Default `smtp.gmail.com` / `465` |
| `CLIENT_ORIGIN` | production | Allowed frontend origin(s), comma separated. Defaults to `http://localhost:5173` in development |
| `NODE_ENV` | no | `development` (default) or `production` |
| `PORT` | no | Default `3000` (Render sets this automatically) |
| `COOKIE_SAMESITE` | no | `lax`/`strict`/`none`. Default `lax` in dev, `none` in production |
| `GEMINI_MODEL` | no | Default `gemini-3-flash-preview` |
| `GEMINI_TIMEOUT_MS` | no | Default `60000` |
| `MAX_UPLOAD_MB` | no | Default `5` |
| `PUPPETEER_EXECUTABLE_PATH` | no | Use a system Chrome instead of the downloaded one |

**Frontend (`Frontend/.env`)**

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | yes | Backend base URL, no trailing slash |
| `VITE_MAX_UPLOAD_MB` | no | Upload limit shown in the UI (default 5) |

Real `.env` files are git-ignored. Never commit keys.

## API documentation

Base path: `/api`. Errors always look like `{ "message": "...", "code"?: "..." }`. Authentication uses the `token` httpOnly cookie (send requests with credentials).

| Method | Path | Auth | Body | Success | Notes |
|---|---|---|---|---|---|
| GET | `/health` | no | - | 200 `{status:"ok"}` | Used by Render health checks |
| POST | `/auth/register` | no | `{username, email, password}` | 201 `{email, requiresVerification}` (no cookie) | Emails a 6-digit code. 400 invalid, 409 duplicate. Rate limited |
| POST | `/auth/verify-email` | no | `{email, otp}` | 200 `{user}` + cookie | 400 wrong/expired code (5 attempts per code) |
| POST | `/auth/resend-verification` | no | `{email}` | 200 (always) | 1 email per minute, 5 per hour |
| POST | `/auth/login` | no | `{email, password}` | 200 `{user}` + cookie | 401 wrong credentials, 403 `code: "EMAIL_NOT_VERIFIED"` (a new code is emailed). Rate limited |
| POST | `/auth/forgot-password` | no | `{email}` | 200 (always) | Emails a reset code only if the account exists; the answer never reveals that |
| POST | `/auth/reset-password` | no | `{email, otp, password}` | 200 | 400 wrong/expired code. Does not log in |
| GET | `/auth/logout` | no | - | 200 | Clears cookie, blacklists token |
| GET | `/auth/get-me` | yes | - | 200 `{user}` | 401 if not logged in / expired |
| POST | `/interview` | yes | multipart: `jobDescription`, `selfDescription?`, `resume?` (PDF) | 201 `{interviewReport}` | 400 validation/file, 422 unreadable PDF, 429 limit, 503 AI not configured, 504 AI timeout |
| GET | `/interview` | yes | - | 200 `{interviewReports}` | Own reports, newest first (summary fields) |
| GET | `/interview/report/:interviewId` | yes | - | 200 `{interviewReport}` | 404 if missing **or owned by someone else** |
| POST | `/interview/resume/pdf/:interviewReportId` | yes | - | 200 `application/pdf` | Owner only, otherwise 404 |

Report shape: `matchScore`, `title`, `technicalQuestions[]`, `behavioralQuestions[]` (`{question, intention, answer}`), `skillGaps[]` (`{skill, severity}`), `preparationPlan[]` (`{day, focus, tasks[]}`).

## Commands

| Where | Command | Purpose |
|---|---|---|
| Backend | `npm run dev` | Start with nodemon |
| Backend | `npm start` | Production start |
| Backend | `npm run test:unit` | Unit tests (no DB needed) |
| Backend | `MONGO_URI_TEST=... npm test` | Unit + API integration tests (Gemini and Chrome are stubbed) |
| Frontend | `npm run dev` | Vite dev server |
| Frontend | `npm run build` | Production build into `dist/` |
| Frontend | `npm run lint` | ESLint |

## Production deployment (summary)

MongoDB Atlas -> Render (backend, root directory `Backend`) -> Vercel (frontend, root directory `Frontend`). Exact dashboard values are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Security considerations

- Passwords hashed with bcrypt (cost 12); generic login errors prevent account enumeration
- JWT (HS256, 1 day) in an `httpOnly` cookie, `Secure` + `SameSite=None` in production; logout blacklists the token (auto-expiring TTL index)
- Helmet headers, CORS allow-list with credentials, rate limits on auth (20 / 15 min) and AI endpoints (15 / hour / user)
- Zod validation on every input and on every AI response; unknown fields are stripped
- Uploads: PDF only (MIME + extension + `%PDF-` magic bytes), size limit, memory storage (no files on disk)
- Report and resume-PDF access always filter by the authenticated user (`{_id, user}`)
- Prompt-injection hardening: user text is delimited and declared as data; resume HTML is sanitised and rendered by Chrome with JavaScript and all network requests disabled
- Errors are sanitised; secrets, cookies and request bodies are never logged

## Future improvements

DOCX resume parsing; refresh tokens; email verification and password reset; delete-account / delete-report; streaming progress while generating; Redis-backed rate limiting for multi-instance deployments; CI pipeline; Docker image with Chrome preinstalled.

## Screenshots

_Add screenshots after running the app locally (login, dashboard, report, roadmap) in `docs/screenshots/` and link them here._

| Dashboard | Report |
|---|---|
| _screenshot pending_ | _screenshot pending_ |
