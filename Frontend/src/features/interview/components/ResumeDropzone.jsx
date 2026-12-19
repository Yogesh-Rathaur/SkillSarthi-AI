import { useRef, useState } from "react"

const MAX_MB = Number(import.meta.env.VITE_MAX_UPLOAD_MB) || 5

export const validateResumeFile = (file) => {
    if (!file) return null
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name)
    if (!isPdf) return "Only PDF resumes are supported."
    if (file.size > MAX_MB * 1024 * 1024) return `File is too large (${formatSize(file.size)}). Maximum size is ${MAX_MB} MB.`
    if (file.size === 0) return "This file is empty."
    return null
}

const formatSize = (bytes) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Drag-and-drop + click-to-browse PDF picker with instant type/size feedback. */
const ResumeDropzone = ({ file, onChange, disabled }) => {
    const inputRef = useRef(null)
    const [ dragging, setDragging ] = useState(false)
    const [ error, setError ] = useState("")

    const accept = (candidate) => {
        const problem = validateResumeFile(candidate)
        if (problem) {
            setError(problem)
            onChange(null)
        } else {
            setError("")
            onChange(candidate)
        }
    }

    const onDrop = (e) => {
        e.preventDefault()
        setDragging(false)
        if (disabled) return
        const dropped = e.dataTransfer.files?.[ 0 ]
        if (dropped) accept(dropped)
    }

    const clear = () => {
        setError("")
        onChange(null)
        if (inputRef.current) inputRef.current.value = ""
    }

    return (
        <div>
            {file ? (
                <div className="file-chip">
                    <span className="file-chip__icon" aria-hidden="true">PDF</span>
                    <div className="file-chip__meta">
                        <p className="file-chip__name" title={file.name}>{file.name}</p>
                        <p className="file-chip__size">{formatSize(file.size)} - ready to upload</p>
                    </div>
                    <button type="button" className="button ghost-button" onClick={clear} disabled={disabled} aria-label={`Remove ${file.name}`}>Remove</button>
                </div>
            ) : (
                <label
                    className={`dropzone ${dragging ? "dropzone--active" : ""} ${error ? "dropzone--error" : ""}`}
                    htmlFor="resume"
                    onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                >
                    <span className="dropzone__icon" aria-hidden="true">
                        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 16 12 12 8 16" /><line x1="12" y1="12" x2="12" y2="21" /><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" /></svg>
                    </span>
                    <span className="dropzone__title">Click to upload or drag &amp; drop</span>
                    <span className="dropzone__subtitle">PDF only, up to {MAX_MB} MB</span>
                    <input
                        ref={inputRef} id="resume" name="resume" type="file" accept=".pdf,application/pdf"
                        className="visually-hidden" disabled={disabled}
                        onChange={(e) => { const f = e.target.files?.[ 0 ]; if (f) accept(f); e.target.value = "" }}
                    />
                </label>
            )}
            {error && <p className="field-error" role="alert">{error}</p>}
        </div>
    )
}

export default ResumeDropzone
