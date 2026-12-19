# Testing Report

## Honest summary

The environment this work was produced in had **no network access for `npm install`**, no MongoDB and no Gemini access. Therefore **no code was executed against Express, MongoDB, Gemini, Puppeteer or Vite**. Everything below is split into what was actually verified and what you must run.

### Verified (actually run)

| Check | Result |
|---|---|
| `node --check` on every backend `.js` file (app, server, config, controllers, middlewares, models, routes, services, validators, tests) | Pass (syntax only) |
| TypeScript parser over every frontend `.js/.jsx` file | Pass (syntax only) |
| SCSS brace balance on all `.scss` files | Pass (balanced; **not compiled**) |
| Test helper `makePdf()` output opened with `pdfjs-dist`, text extracted | Pass (so the upload tests use a genuine PDF) |
| No `localhost` literal remains in frontend source or backend source other than the dev default in `config/env.js` | Pass |

### Written but NOT executed (run these on your machine)

`Backend/tests/unit.test.js` (no DB needed) - run `npm run test:unit`:
register/login Zod schemas, job-description schema, AI report schema (valid report, bad score, bad severity, empty lists, missing title), JSON fence stripping, HTML sanitiser, env validation (short secret, production needs `CLIENT_ORIGIN`).

`Backend/tests/api.test.js` (needs a **throw-away** MongoDB) - run
`MONGO_URI_TEST=mongodb://127.0.0.1:27017/skillsaarthi_test npm test`
(the database is dropped at the end). Gemini and Chrome are stubbed. Cases:

| Requirement | Test |
|---|---|
| Backend startup / health | `GET /api/health` -> 200 |
| User registration | success + cookie is HttpOnly + no password in response; duplicate -> 409; invalid -> 400; empty -> 400 |
| User login | wrong password 401, unknown user 401, correct 200 |
| Current user | no cookie 401, with cookie 200 |
| User logout | session invalid after logout; replaying the old token -> 401 |
| Protected routes | anonymous GET/POST on interview routes -> 401 |
| Missing input validation | no job description 400; no resume and no self description 400 |
| Invalid file upload | `.txt` 400; fake PDF (wrong magic bytes) 400; > size limit 400 |
| Resume PDF upload | valid PDF -> 201 and the AI stub received the extracted text |
| Match score / technical / behavioral / skill gaps / roadmap | field-level assertions on the stored report |
| Recent reports | 2 reports, newest first, heavy fields omitted |
| Individual report | 200 for owner, 400 malformed id, 404 unknown id |
| Unauthorized report access | second user gets 404 and an empty list |
| Resume PDF download | owner gets `application/pdf` starting `%PDF-`; other user gets 404 (the original ownership bug) |
| Safe errors | malformed JSON 400 without stack trace; unknown route 404; helmet headers present |

### Needs manual verification (cannot be automated here)

1. `cd Frontend && npm install && npm run build` - must finish without errors (SCSS compilation is unverified).
2. `npm run lint` in `Frontend` (the React-hooks ESLint plugin v7 may warn about the "re-validate after first submit" effect in `Home.jsx`; it does not affect the build).
3. Real Gemini call with your key: check that the model name `gemini-3-flash-preview` is available to your key (otherwise set `GEMINI_MODEL`), that the schema produced by `zodToJsonSchema` is accepted, and that questions are good quality.
4. `pdf-parse` v2 API: the controller uses `new PDFParse({ data })`, `getText()`, `destroy()` (documented v2 API). The original code passed a bare `Uint8Array`. If your installed version differs, adjust `extractResumeText()`.
5. Real Puppeteer PDF rendering locally and on Render (Chrome download and RAM).
6. Browser pass: register, refresh (stay logged in), drag-and-drop a PDF, wrong file type message, generate, open report, download PDF, logout, expired session behaviour (delete the cookie and click something), mobile widths 360/768/1280.
7. Cross-site cookies between Vercel and Render (see DEPLOYMENT.md section 5).
8. Rate limiting behaviour (21st login attempt within 15 minutes returns 429).
9. Run `npm install` in both folders once so `package-lock.json` is regenerated (new dependencies: `helmet`, `express-rate-limit`, `nodemon`); commit the new lock files.
