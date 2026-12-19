# Deployment Guide - MongoDB Atlas + Render + Vercel

> Nothing here has been deployed by the author of this change set. Follow the steps and verify each checkpoint.

## 1. MongoDB Atlas

1. Create a free **M0** cluster.
2. *Database Access* -> add a user with a strong password (read/write to any database).
3. *Network Access* -> allow access. Render free instances have no fixed IP, so `0.0.0.0/0` is the practical choice; protect the database with a strong user password.
4. *Connect -> Drivers* -> copy the `mongodb+srv://...` string, replace `<password>`, and put the database name before `?`:
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/skillsaarthi?retryWrites=true&w=majority`
   (URL-encode special characters in the password.)

## 2. Backend on Render

Create a **Web Service** from your GitHub repo (or use `render.yaml`):

| Setting | Value |
|---|---|
| Runtime | Node |
| Root Directory | `Backend` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Node version | 20 or newer (set `NODE_VERSION=22` if needed) |

Environment variables:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI` | Atlas string from step 1 |
| `JWT_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `GOOGLE_GENAI_API_KEY` | your Gemini key |
| `SMTP_USER` | the Gmail address that sends codes |
| `SMTP_PASS` | a Gmail App Password (Google Account -> Security -> 2-Step Verification -> App passwords) |
| `CLIENT_ORIGIN` | your Vercel URL, exactly, no trailing slash, e.g. `https://skillsaarthi-ai.vercel.app` |

**Email on Render (important):** Render blocks outbound SMTP on ports 25, 465 and 587 for **free** web services (since 26 Sep 2025), so Gmail SMTP times out there and signup/reset return "We couldn't send the email". Gmail SMTP works on a paid Render instance (ports 465/587), locally, and on most VPS hosts. On the free plan, swap the transport in `Backend/src/services/email.service.js` for a provider HTTPS API (Resend, Brevo, SendGrid...); nothing else in the code needs to change. Gmail also caps normal accounts at roughly 500 emails per day.

**Puppeteer on Render:** `Backend/.puppeteerrc.cjs` makes `npm install` download Chrome into `Backend/.cache/puppeteer`, which is kept for runtime. If PDF download fails with "Could not find Chrome" or missing shared libraries, switch the service to a Docker runtime using an image that includes Chrome (for example `ghcr.io/puppeteer/puppeteer`) and set `PUPPETEER_EXECUTABLE_PATH` accordingly. Chrome needs roughly 300-500 MB RAM; the free 512 MB instance may be too small for PDF generation, so test it.

**Uploaded files:** resumes are processed in memory and never written to disk, so Render's ephemeral filesystem is not a problem.

**Free-tier cold starts:** the service sleeps after inactivity; the first request can take about a minute.

Checkpoint: open `https://<your-service>.onrender.com/api/health` -> `{"status":"ok"}`.

## 3. Frontend on Vercel

Import the same repo:

| Setting | Value |
|---|---|
| Framework Preset | Vite |
| Root Directory | `Frontend` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment variable | `VITE_API_URL` = `https://<your-service>.onrender.com` (no trailing slash) |

`Frontend/vercel.json` rewrites all routes to `index.html` so refreshing `/interview/<id>` works. `VITE_*` variables are baked in at build time: redeploy after changing them.

## 4. After both are live

1. Set Render's `CLIENT_ORIGIN` to the final Vercel URL (add custom domains comma-separated) and redeploy the backend.
2. Register, log in, refresh the page (you must stay logged in), generate a report, download the PDF.

## 5. Cross-site cookie caveat (important)

Vercel and Render are different sites, so the login cookie is a *third-party cookie* (`SameSite=None; Secure`). Safari (ITP) and some Chrome privacy settings block these, which shows up as "login works but the next request is 401". Fixes, best first:

1. **Same site:** put both under one registrable domain (e.g. `app.yourdomain.com` and `api.yourdomain.com`) and set `COOKIE_SAMESITE=lax`.
2. **Proxy through Vercel:** add a rewrite in `vercel.json` from `/api/(.*)` to `https://<render-host>/api/$1`, set `VITE_API_URL` to empty/your Vercel origin, and set `COOKIE_SAMESITE=lax`. (Vercel limits proxied request duration; AI generation can exceed it on free plans, so test.)
3. Test in a Chromium browser first.

## 6. Troubleshooting

| Symptom | Likely cause |
|---|---|
| Server exits at start: "Invalid environment configuration" | Missing/short `JWT_SECRET`, missing `MONGO_URI` or `CLIENT_ORIGIN` |
| CORS error in browser | `CLIENT_ORIGIN` does not exactly match the Vercel URL |
| 401 right after login | Third-party cookie blocked (section 5) |
| 503 on generate | `GOOGLE_GENAI_API_KEY` missing/invalid or model not available to your key |
| 429 on generate | Gemini quota or the per-user hourly limit |
| PDF download fails | Chrome missing or not enough RAM (section 2) |
