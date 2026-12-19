const AppError = require("../utils/AppError")

/**
 * validate(schema, "body" | "params" | "query")
 * Replaces the request part with the parsed (trimmed / defaulted) data.
 */
function validate(schema, source = "body") {
    return (req, res, next) => {
        const result = schema.safeParse(req[ source ] ?? {})
        if (!result.success) {
            const first = result.error.issues[ 0 ]
            const err = new AppError(400, first?.message || "Invalid request", "VALIDATION_ERROR")
            err.details = result.error.issues.map(i => ({ field: i.path.join("."), message: i.message }))
            return next(err)
        }
        // req.query is a getter in Express 5, so only overwrite writable parts.
        if (source === "query") {
            Object.assign(req.query, result.data)
        } else {
            req[ source ] = result.data
        }
        next()
    }
}

module.exports = validate
