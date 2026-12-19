/** Shared helpers for the test-suite (Node's built-in test runner, no extra dependencies). */

/** Builds a minimal, valid, text-based single-page PDF in memory. */
function makePdf(text) {
    const stream = `BT /F1 12 Tf 50 750 Td (${text.replace(/[()\\]/g, "")}) Tj ET`
    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    let pdf = "%PDF-1.4\n"
    const offsets = []
    objects.forEach((body, i) => {
        offsets.push(pdf.length)
        pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
    })
    const xrefStart = pdf.length
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
    offsets.forEach(o => { pdf += `${String(o).padStart(10, "0")} 00000 n \n` })
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
    return Buffer.from(pdf, "latin1")
}

/** Tiny HTTP client that remembers cookies (like a browser would). */
function createClient(baseUrl) {
    let cookie = ""
    async function request(path, { method = "GET", json, form, headers = {} } = {}) {
        const init = { method, headers: { ...headers } }
        if (cookie) init.headers.cookie = cookie
        if (json !== undefined) {
            init.headers[ "content-type" ] = "application/json"
            init.body = JSON.stringify(json)
        }
        if (form) init.body = form
        const res = await fetch(baseUrl + path, init)
        const setCookie = res.headers.getSetCookie?.() ?? []
        for (const c of setCookie) {
            const pair = c.split(";")[ 0 ]
            if (/^token=;?$/.test(pair) || /expires=thu, 01 jan 1970/i.test(c)) cookie = ""
            else cookie = pair
        }
        const type = res.headers.get("content-type") || ""
        const body = type.includes("application/json") ? await res.json() : Buffer.from(await res.arrayBuffer())
        return { status: res.status, headers: res.headers, body, setCookie }
    }
    return { request, clearCookies: () => { cookie = "" } }
}

const sampleReport = {
    matchScore: 72,
    title: "Full Stack Developer",
    technicalQuestions: Array.from({ length: 8 }, (_, i) => ({ question: `Technical question ${i + 1}?`, intention: "Checks fundamentals", answer: "Cover the basics and give an example." })),
    behavioralQuestions: Array.from({ length: 5 }, (_, i) => ({ question: `Behavioral question ${i + 1}?`, intention: "Checks teamwork", answer: "Use the STAR method with a real example." })),
    skillGaps: [ { skill: "Docker", severity: "medium" }, { skill: "System design", severity: "high" } ],
    preparationPlan: Array.from({ length: 7 }, (_, i) => ({ day: i + 1, focus: `Focus ${i + 1}`, tasks: [ "Task A", "Task B" ] })),
}

module.exports = { makePdf, createClient, sampleReport }
