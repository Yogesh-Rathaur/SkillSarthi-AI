export const scoreLevel = (score) => (score >= 80 ? "high" : score >= 60 ? "mid" : "low")

export const scoreMessage = (score) =>
    score >= 80 ? "Strong match for this role"
        : score >= 60 ? "Good match - a few gaps to close"
            : "Needs preparation - focus on the skill gaps"

/** Circular match-score gauge drawn with SVG (no chart library needed). */
const ScoreRing = ({ score, size = 140 }) => {
    const value = Math.max(0, Math.min(100, Number(score) || 0))
    const stroke = 10
    const radius = (size - stroke) / 2
    const circumference = 2 * Math.PI * radius
    const offset = circumference * (1 - value / 100)

    return (
        <div className={`score-ring score-ring--${scoreLevel(value)}`} role="img" aria-label={`Match score ${value} out of 100`}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <circle className="score-ring__track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
                <circle className="score-ring__bar" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none"
                    strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`} />
            </svg>
            <div className="score-ring__label">
                <span className="score-ring__value">{value}</span><span className="score-ring__pct">%</span>
            </div>
        </div>
    )
}

export default ScoreRing
