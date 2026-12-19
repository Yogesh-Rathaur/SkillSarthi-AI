const multer = require("multer")
const AppError = require("../utils/AppError")
const { getEnv } = require("../config/env")

/**
 * Resume upload (memory storage - nothing is written to disk, so there are no
 * temporary files to clean up on Render's ephemeral filesystem).
 * Only PDFs are accepted because only PDF parsing is implemented.
 */
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: getEnv().MAX_UPLOAD_MB * 1024 * 1024,
        files: 1,
    },
    fileFilter: (req, file, cb) => {
        const isPdf = file.mimetype === "application/pdf" && /\.pdf$/i.test(file.originalname)
        if (!isPdf) {
            return cb(new AppError(400, "Only PDF resumes are supported."))
        }
        cb(null, true)
    },
})

module.exports = upload
