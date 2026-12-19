/** "Didn't get a code? Resend" with a countdown so users cannot hammer the endpoint. */
const ResendCode = ({ seconds, disabled, onResend }) => (
    <p className="resend-row">
        Didn&apos;t get it? Check your spam folder, or{" "}
        {seconds > 0
            ? <span className="resend-row__wait">resend in {seconds}s</span>
            : <button type="button" className="link-button" onClick={onResend} disabled={disabled}>resend the code</button>}
        .
    </p>
)

export default ResendCode
