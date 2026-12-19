const { Router } = require('express')
const authController = require("../controllers/auth.controller")
const authMiddleware = require("../middlewares/auth.middleware")
const validate = require("../middlewares/validate.middleware")
const { authLimiter, otpLimiter } = require("../middlewares/rateLimit.middleware")
const {
    registerSchema, loginSchema, emailOnlySchema, verifyEmailSchema, resetPasswordSchema,
} = require("../validators/auth.validator")

const authRouter = Router()

/**
 * @route POST /api/auth/register
 * @description Register a new user
 * @access Public
 */
authRouter.post("/register", authLimiter, validate(registerSchema), authController.registerUserController)


/**
 * @route POST /api/auth/login
 * @description login user with email and password
 * @access Public
 */
authRouter.post("/login", authLimiter, validate(loginSchema), authController.loginUserController)


/**
 * @route POST /api/auth/verify-email
 * @description confirm the 6-digit code emailed at signup; logs the user in on success
 * @access Public
 */
authRouter.post("/verify-email", otpLimiter, validate(verifyEmailSchema), authController.verifyEmailController)


/**
 * @route POST /api/auth/resend-verification
 * @description email a new verification code (always answers 200 so accounts cannot be enumerated)
 * @access Public
 */
authRouter.post("/resend-verification", otpLimiter, validate(emailOnlySchema), authController.resendVerificationController)


/**
 * @route POST /api/auth/forgot-password
 * @description email a password-reset code (always answers 200 so accounts cannot be enumerated)
 * @access Public
 */
authRouter.post("/forgot-password", otpLimiter, validate(emailOnlySchema), authController.forgotPasswordController)


/**
 * @route POST /api/auth/reset-password
 * @description set a new password using the emailed code
 * @access Public
 */
authRouter.post("/reset-password", otpLimiter, validate(resetPasswordSchema), authController.resetPasswordController)


/**
 * @route GET /api/auth/logout
 * @description clear token from user cookie and add the token in blacklist
 * @access public
 */
authRouter.get("/logout", authController.logoutUserController)


/**
 * @route GET /api/auth/get-me
 * @description get the current logged in user details
 * @access private
 */
authRouter.get("/get-me", authMiddleware.authUser, authController.getMeController)


module.exports = authRouter
