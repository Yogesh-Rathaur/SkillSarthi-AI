const { z } = require("zod")
const mongoose = require("mongoose")

const MAX_JOB_DESCRIPTION = 5000
const MAX_SELF_DESCRIPTION = 3000

const generateReportSchema = z.object({
    jobDescription: z.string({ required_error: "Job description is required" }).trim()
        .min(30, "Job description must be at least 30 characters")
        .max(MAX_JOB_DESCRIPTION, `Job description must be at most ${MAX_JOB_DESCRIPTION} characters`),
    selfDescription: z.string().trim()
        .max(MAX_SELF_DESCRIPTION, `Self description must be at most ${MAX_SELF_DESCRIPTION} characters`)
        .optional().default(""),
})

const objectIdParam = (name) => z.object({
    [ name ]: z.string().refine((v) => mongoose.isValidObjectId(v), "Invalid id"),
})

module.exports = { generateReportSchema, objectIdParam, MAX_JOB_DESCRIPTION, MAX_SELF_DESCRIPTION }
