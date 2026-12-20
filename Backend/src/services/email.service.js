const nodemailer = require("nodemailer")
const { getEnv } = require("../config/env")
const AppError = require("../utils/AppError")

let transporter = null

function getTransporter() {
    if (transporter) return transporter
    const env = getEnv()
    transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,          // 465 = implicit TLS, 587 = STARTTLS
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
    })
    return transporter
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))

const COPY = {
    verify_email: {
        subject: "Verify your email for SkillSaarthi AI",
        heading: "Verify your email",
        intro: "Use this code to finish creating your SkillSaarthi AI account.",
    },
    reset_password: {
        subject: "Your SkillSaarthi AI password reset code",
        heading: "Reset your password",
        intro: "Use this code to choose a new password for your SkillSaarthi AI account.",
    },
}

function buildMessage({ code, purpose, username, minutes }) {
    const c = COPY[purpose]
    const greeting = username ? `Hi ${username},` : "Hi,"
    const text = [
        greeting,
        "",
        c.intro,
        "",
        `    ${code}`,
        "",
        `This code expires in ${minutes} minutes. If you did not request it, you can safely ignore this email.`,
        "",
        "SkillSaarthi AI",
    ].join("\n")

    const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#0b1623;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px;color:#0f172a;">
    <h2 style="margin:0 0 12px;font-size:20px;">${escapeHtml(c.heading)}</h2>
    <p style="margin:0 0 16px;line-height:1.5;">${escapeHtml(greeting)}<br>${escapeHtml(c.intro)}</p>
    <div style="font-size:32px;letter-spacing:8px;font-weight:700;text-align:center;background:#f1f5f9;border-radius:8px;padding:14px 0;margin:0 0 16px;">${escapeHtml(code)}</div>
    <p style="margin:0;font-size:13px;color:#475569;line-height:1.5;">This code expires in ${minutes} minutes. If you did not request it, you can safely ignore this email.</p>
  </div>
</body></html>`

    return { subject: c.subject, text, html }
}

async function sendViaBrevo({ apiKey, fromEmail, fromName, to, subject, html, text }) {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "api-key": apiKey,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        body: JSON.stringify({
            sender: { name: fromName || "SkillSaarthi AI", email: fromEmail },
            to: [{ email: to }],
            subject,
            htmlContent: html,
            textContent: text,
        }),
    })

    if (!response.ok) {
        const errBody = await response.json().catch(() => ({}))
        throw new Error(errBody.message || `Brevo API error (${response.status})`)
    }
}

async function sendViaResend({ apiKey, from, to, subject, html, text }) {
    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            from,
            to: [to],
            subject,
            html,
            text,
        }),
    })

    if (!response.ok) {
        const errBody = await response.json().catch(() => ({}))
        throw new Error(errBody.message || `Resend API error (${response.status})`)
    }
}

/**
 * Sends a one-time code. Throws AppError(503) when the email cannot be sent so the
 * caller can tell the user instead of silently pretending it worked.
 */
async function sendOtpEmail({ to, code, purpose, username, expiresInMinutes = 10 }) {
    const env = getEnv()
    const brevoApiKey = process.env.BREVO_API_KEY
    const resendApiKey = process.env.RESEND_API_KEY

    if (!brevoApiKey && !resendApiKey && !env.EMAIL_CONFIGURED) {
        if (env.IS_PROD) {
            console.error("Email is not configured: set BREVO_API_KEY, RESEND_API_KEY, or SMTP_USER/SMTP_PASS.")
            throw new AppError(503, "Email service is not available right now. Please try again later.", "EMAIL_UNAVAILABLE")
        }
        // Development convenience: no SMTP credentials needed to try the flow locally.
        if (env.NODE_ENV !== "test") console.warn(`[dev email] ${purpose} code for ${to}: ${code}`)
        return
    }

    const message = buildMessage({ code, purpose, username, minutes: expiresInMinutes })
    try {
        if (brevoApiKey) {
            const fromEmail = env.SMTP_USER || "trathaur2@gmail.com"
            await sendViaBrevo({
                apiKey: brevoApiKey,
                fromEmail,
                fromName: "SkillSaarthi AI",
                to,
                ...message,
            })
        } else if (resendApiKey) {
            await sendViaResend({
                apiKey: resendApiKey,
                from: env.EMAIL_FROM || "SkillSaarthi AI <onboarding@resend.dev>",
                to,
                ...message,
            })
        } else {
            await getTransporter().sendMail({
                from: env.EMAIL_FROM || `SkillSaarthi AI <${env.SMTP_USER}>`,
                to,
                ...message,
            })
        }
    } catch (err) {
        // Log the reason (e.g. EAUTH, ETIMEDOUT, Brevo/Resend error) but never credentials or the code.
        console.error(`Failed to send ${purpose} email:`, err.code || err.message)
        throw new AppError(503, "We couldn't send the email right now. Please try again in a moment.", "EMAIL_SEND_FAILED")
    }
}

module.exports = { sendOtpEmail }
