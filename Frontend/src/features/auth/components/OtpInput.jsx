/**
 * Single-field 6-digit code input. One field (instead of six boxes) keeps paste, SMS/email autofill
 * and screen readers working. Non-digits are stripped as the user types or pastes.
 */
const OtpInput = ({ id = "otp", value, onChange, error, autoFocus = true }) => (
    <div className="input-group">
        <label htmlFor={id}>6-digit code</label>
        <input
            id={id}
            name={id}
            className="otp-input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="······"
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
)

export default OtpInput
