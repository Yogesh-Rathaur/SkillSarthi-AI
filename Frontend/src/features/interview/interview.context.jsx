import { createContext, useCallback, useState } from "react"
import {
    getAllInterviewReports,
    generateInterviewReport,
    getInterviewReportById,
    generateResumePdf,
} from "./services/interview.api"
import { getErrorMessage, getBlobErrorMessage } from "../../lib/api"

// eslint-disable-next-line react-refresh/only-export-components
export const InterviewContext = createContext(null)

export const InterviewProvider = ({ children }) => {
    const [ report, setReport ] = useState(null)
    const [ reports, setReports ] = useState([])

    const [ generating, setGenerating ] = useState(false)
    const [ loadingReport, setLoadingReport ] = useState(false)
    const [ loadingReports, setLoadingReports ] = useState(false)
    const [ downloading, setDownloading ] = useState(false)

    const [ reportError, setReportError ] = useState(null)
    const [ reportsError, setReportsError ] = useState(null)

    /** Returns { report } on success or { error } on failure. */
    const generateReport = useCallback(async ({ jobDescription, selfDescription, resumeFile }) => {
        if (generating) return { error: null }          // prevent duplicate submissions
        setGenerating(true)
        try {
            const data = await generateInterviewReport({ jobDescription, selfDescription, resumeFile })
            setReport(data.interviewReport)
            return { report: data.interviewReport }
        } catch (err) {
            return { error: getErrorMessage(err, "Could not generate the report. Please try again.") }
        } finally {
            setGenerating(false)
        }
    }, [ generating ])

    const getReportById = useCallback(async (interviewId) => {
        setLoadingReport(true)
        setReportError(null)
        setReport(null)
        try {
            const data = await getInterviewReportById(interviewId)
            setReport(data.interviewReport)
        } catch (err) {
            setReportError(err.response?.status === 404 ? "This report does not exist or you do not have access to it." : getErrorMessage(err))
        } finally {
            setLoadingReport(false)
        }
    }, [])

    const getReports = useCallback(async () => {
        setLoadingReports(true)
        setReportsError(null)
        try {
            const data = await getAllInterviewReports()
            setReports(data.interviewReports)
        } catch (err) {
            setReportsError(getErrorMessage(err))
        } finally {
            setLoadingReports(false)
        }
    }, [])

    /** Downloads the tailored resume. Returns { ok } or { error }. */
    const getResumePdf = useCallback(async (interviewReportId) => {
        if (downloading) return { error: null }
        setDownloading(true)
        try {
            const blob = await generateResumePdf({ interviewReportId })
            const url = window.URL.createObjectURL(new Blob([ blob ], { type: "application/pdf" }))
            const link = document.createElement("a")
            link.href = url
            link.setAttribute("download", `skillsaarthi_resume_${interviewReportId}.pdf`)
            document.body.appendChild(link)
            link.click()
            link.remove()
            window.URL.revokeObjectURL(url)
            return { ok: true }
        } catch (err) {
            return { error: await getBlobErrorMessage(err, "Could not generate the resume PDF.") }
        } finally {
            setDownloading(false)
        }
    }, [ downloading ])

    return (
        <InterviewContext.Provider value={{
            report, reports,
            generating, loadingReport, loadingReports, downloading,
            reportError, reportsError,
            generateReport, getReportById, getReports, getResumePdf,
        }}>
            {children}
        </InterviewContext.Provider>
    )
}
