const { PDFParse } = require("pdf-parse")
const { generateInterviewReport, generateResumePdf } = require("../services/ai.service")
const interviewReportModel = require("../models/interviewReport.model")
const AppError = require("../utils/AppError")

const MIN_RESUME_TEXT = 50

/** Extracts text from an uploaded PDF buffer. */
async function extractResumeText(buffer) {
    // Magic-number check: the mimetype sent by the browser can be spoofed.
    if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
        throw new AppError(400, "The uploaded file is not a valid PDF.")
    }

    const parser = new PDFParse({ data: new Uint8Array(buffer) })
    try {
        const result = await parser.getText()
        return (result.text || "").trim()
    } catch (err) {
        throw new AppError(422, "Could not read this PDF. It may be corrupted or password protected.")
    } finally {
        await parser.destroy().catch(() => { })
    }
}


/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterViewReportController(req, res) {

    const { selfDescription, jobDescription } = req.body

    let resumeText = ""
    if (req.file) {
        resumeText = await extractResumeText(req.file.buffer)
        if (resumeText.length < MIN_RESUME_TEXT && !selfDescription) {
            throw new AppError(422, "No readable text found in this PDF (scanned image?). Upload a text-based PDF or add a self description.")
        }
    }

    if (!resumeText && !selfDescription) {
        throw new AppError(400, "Please upload a resume (PDF) or write a self description.")
    }

    const interViewReportByAi = await generateInterviewReport({
        resume: resumeText,
        selfDescription,
        jobDescription
    })

    const interviewReport = await interviewReportModel.create({
        user: req.user.id,
        resume: resumeText,
        selfDescription,
        jobDescription,
        ...interViewReportByAi
    })

    res.status(201).json({
        message: "Interview report generated successfully.",
        interviewReport
    })
}

/**
 * @description Controller to get interview report by interviewId.
 */
async function getInterviewReportByIdController(req, res) {

    const { interviewId } = req.params

    const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: req.user.id })

    if (!interviewReport) {
        throw new AppError(404, "Interview report not found.")
    }

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport
    })
}


/**
 * @description Controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req, res) {
    const interviewReports = await interviewReportModel
        .find({ user: req.user.id })
        .sort({ createdAt: -1 })
        .select("-resume -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -preparationPlan")

    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports
    })
}


/**
 * @description Controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
    const { interviewReportId } = req.params

    // Ownership check: the report must belong to the authenticated user.
    // A report owned by someone else is reported as "not found" (no information leak).
    const interviewReport = await interviewReportModel.findOne({ _id: interviewReportId, user: req.user.id })

    if (!interviewReport) {
        throw new AppError(404, "Interview report not found.")
    }

    const { resume, jobDescription, selfDescription } = interviewReport

    const pdfBuffer = await generateResumePdf({ resume, jobDescription, selfDescription })

    res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="resume_${interviewReportId}.pdf"`,
        "Content-Length": pdfBuffer.length,
    })

    res.send(pdfBuffer)
}

module.exports = { generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController }
