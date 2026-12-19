/** Error that is safe to show to the client (status + message). */
class AppError extends Error {
    constructor(status, message, code) {
        super(message)
        this.name = "AppError"
        this.status = status
        this.code = code
    }
}

module.exports = AppError
