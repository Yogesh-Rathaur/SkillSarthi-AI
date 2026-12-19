const userModel = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const tokenBlacklistModel = require("../models/blacklist.model")
const AppError = require("../utils/AppError")
const { getEnv } = require("../config/env")
const { SESSION_TTL_SECONDS, authCookieOptions, clearCookieOptions } = require("../config/cookies")
const otpService = require("../services/otp.service")

function signToken(user) {
    return jwt.sign(
        { id: user._id, username: user.username },
        getEnv().JWT_SECRET,
        { algorithm: "HS256", expiresIn: SESSION_TTL_SECONDS }
    )
}

function publicUser(user) {
    return { id: user._id, username: user.username, email: user.email }
}

/**
 * @name registerUserController
 * @description register a new user, expects username, email and password in the request body
 * @access Public
 */
async function registerUserController(req, res) {

    const { username, email, password } = req.body
    const TAKEN = "Account already exists with this email address or username"

    const existingByEmail = await userModel.findOne({ email })

    // `emailVerified === false` means "signed up but never confirmed" (older accounts have no field and count as verified).
    if (existingByEmail && existingByEmail.emailVerified !== false) {
        throw new AppError(409, TAKEN)
    }

    const usernameTaken = await userModel.findOne({
        username,
        ...(existingByEmail ? { _id: { $ne: existingByEmail._id } } : {}),
    })
    if (usernameTaken) {
        throw new AppError(409, TAKEN)
    }

    const hash = await bcrypt.hash(password, 12)

    let user
    if (existingByEmail) {
        // Unverified signup for the same address: let the real owner start over instead of being locked out.
        existingByEmail.username = username
        existingByEmail.password = hash
        user = await existingByEmail.save()
    } else {
        user = await userModel.create({ username, email, password: hash, emailVerified: false })
    }

    await otpService.issueOtp({ email: user.email, purpose: "verify_email", username: user.username })

    // No session cookie yet: the user is logged in only after the code is confirmed.
    res.status(201).json({
        message: "Account created. We've emailed you a 6-digit code to verify your email address.",
        email: user.email,
        requiresVerification: true
    })
}


/**
 * @name loginUserController
 * @description login a user, expects email and password in the request body
 * @access Public
 */
async function loginUserController(req, res) {

    const { email, password } = req.body

    const user = await userModel.findOne({ email })
    // Same message for "no such user" and "wrong password" so accounts cannot be enumerated.
    const isPasswordValid = user ? await bcrypt.compare(password, user.password) : false

    if (!user || !isPasswordValid) {
        throw new AppError(401, "Invalid email or password")
    }

    // Only reachable with the correct password, so this does not reveal anything to a stranger.
    if (user.emailVerified === false) {
        try {
            await otpService.issueOtp({ email: user.email, purpose: "verify_email", username: user.username })
        } catch {
            // Sending failed (already logged). The verify page has a "Resend code" button.
        }
        throw new AppError(403, "Please verify your email address to continue.", "EMAIL_NOT_VERIFIED")
    }

    res.cookie("token", signToken(user), authCookieOptions())

    res.status(200).json({
        message: "User loggedIn successfully.",
        user: publicUser(user)
    })
}


/**
 * @name verifyEmailController
 * @description confirm the signup code; marks the email verified and logs the user in
 * @access Public
 */
async function verifyEmailController(req, res) {

    const { email, otp } = req.body

    await otpService.verifyOtp({ email, purpose: "verify_email", code: otp })

    const user = await userModel.findOneAndUpdate({ email }, { $set: { emailVerified: true } }, { returnDocument: "after" })
    if (!user) {
        throw new AppError(400, "That code is invalid or has expired. Please request a new one.", "OTP_INVALID")
    }

    res.cookie("token", signToken(user), authCookieOptions())

    res.status(200).json({
        message: "Email verified successfully.",
        user: publicUser(user)
    })
}


/**
 * @name resendVerificationController
 * @description send a new verification code. Same answer whether or not the account exists.
 * @access Public
 */
async function resendVerificationController(req, res) {

    const { email } = req.body

    const user = await userModel.findOne({ email })
    if (user && user.emailVerified === false) {
        await otpService.issueOtp({ email: user.email, purpose: "verify_email", username: user.username })
    }

    res.status(200).json({ message: "If this account is waiting for verification, a new code is on its way." })
}


/**
 * @name forgotPasswordController
 * @description email a password-reset code. Same answer whether or not the account exists.
 * @access Public
 */
async function forgotPasswordController(req, res) {

    const { email } = req.body

    const user = await userModel.findOne({ email })
    if (user) {
        await otpService.issueOtp({ email: user.email, purpose: "reset_password", username: user.username })
    }

    res.status(200).json({ message: "If an account exists for this email, we've sent a 6-digit reset code." })
}


/**
 * @name resetPasswordController
 * @description set a new password using the emailed code
 * @access Public
 */
async function resetPasswordController(req, res) {

    const { email, otp, password } = req.body

    await otpService.verifyOtp({ email, purpose: "reset_password", code: otp })

    const hash = await bcrypt.hash(password, 12)

    // Receiving the code proves the user controls this inbox, so an unverified account becomes verified too.
    const user = await userModel.findOneAndUpdate({ email }, { $set: { password: hash, emailVerified: true } }, { returnDocument: "after" })
    if (!user) {
        throw new AppError(400, "That code is invalid or has expired. Please request a new one.", "OTP_INVALID")
    }

    res.status(200).json({ message: "Password updated. You can now log in with your new password." })
}


/**
 * @name logoutUserController
 * @description clear token from user cookie and add the token in blacklist
 * @access public
 */
async function logoutUserController(req, res) {
    const token = req.cookies?.token

    if (token) {
        // Ignore duplicate-key errors when the same token is logged out twice.
        await tokenBlacklistModel.updateOne({ token }, { $setOnInsert: { token } }, { upsert: true })
    }

    res.clearCookie("token", clearCookieOptions())

    res.status(200).json({ message: "User logged out successfully" })
}

/**
 * @name getMeController
 * @description get the current logged in user details.
 * @access private
 */
async function getMeController(req, res) {

    const user = await userModel.findById(req.user.id)

    if (!user) {
        res.clearCookie("token", clearCookieOptions())
        throw new AppError(401, "Account no longer exists. Please register again.")
    }

    res.status(200).json({
        message: "User details fetched successfully",
        user: publicUser(user)
    })
}

module.exports = {
    registerUserController,
    loginUserController,
    verifyEmailController,
    resendVerificationController,
    forgotPasswordController,
    resetPasswordController,
    logoutUserController,
    getMeController
}
