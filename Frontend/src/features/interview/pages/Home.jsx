import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import "../style/home.scss"
import { useInterview } from '../hooks/useInterview.js'
import { useToast } from '../../../components/Toast.jsx'
import Navbar from '../../../components/Navbar.jsx'
import Spinner from '../../../components/Spinner.jsx'
import ResumeDropzone from '../components/ResumeDropzone.jsx'
import { scoreLevel } from '../components/ScoreRing.jsx'

const MAX_JD = 5000
const MAX_SELF = 3000
const MIN_JD = 30
const MIN_SELF = 20

const Home = () => {

    const { generating, generateReport, reports, reportsError, loadingReports, getReports } = useInterview()
    const toast = useToast()
    const navigate = useNavigate()

    const [ jobDescription, setJobDescription ] = useState("")
    const [ selfDescription, setSelfDescription ] = useState("")
    const [ resumeFile, setResumeFile ] = useState(null)
    const [ errors, setErrors ] = useState({})
    const [ submitted, setSubmitted ] = useState(false)

    useEffect(() => { getReports() }, [ getReports ])

    const validate = () => {
        const next = {}
        if (jobDescription.trim().length < MIN_JD) next.jobDescription = `Paste the job description (at least ${MIN_JD} characters).`
        if (!resumeFile && selfDescription.trim().length < MIN_SELF) {
            next.profile = `Upload your resume (PDF) or write a self-description of at least ${MIN_SELF} characters.`
        }
        setErrors(next)
        return Object.keys(next).length === 0
    }

    const handleGenerateReport = async (e) => {
        e.preventDefault()
        setSubmitted(true)
        if (generating || !validate()) return

        const result = await generateReport({
            jobDescription: jobDescription.trim(),
            selfDescription: selfDescription.trim(),
            resumeFile,
        })

        if (result.report) {
            toast.success("Your interview plan is ready!")
            navigate(`/interview/${result.report._id}`)
        } else if (result.error) {
            toast.error(result.error)
        }
    }

    // Re-validate live after the first submit attempt so messages disappear as the user fixes things.
    useEffect(() => { if (submitted) validate() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ jobDescription, selfDescription, resumeFile ])

    return (
        <div className='app-shell'>
            <Navbar />

            {generating && (
                <div className='busy-overlay' role="alert" aria-live="assertive">
                    <div className='busy-overlay__box'>
                        <Spinner size={44} label="Generating" />
                        <h2>Building your interview plan...</h2>
                        <p>Analyzing your profile against the job description. This usually takes 20-40 seconds - please keep this tab open.</p>
                    </div>
                </div>
            )}

            <main className='home-page'>
                <header className='page-header'>
                    <p className='eyebrow'>Your AI-Powered Career Companion</p>
                    <h1>Bridge your skill gap. <span className='highlight'>Prepare for your next role.</span></h1>
                    <p>Add a job description and your profile. SkillSaarthi AI builds a match score, likely interview questions, skill gaps and a day-wise roadmap.</p>
                </header>

                <form className='interview-card' onSubmit={handleGenerateReport} noValidate>
                    <div className='interview-card__body'>

                        <section className='panel' aria-labelledby='jd-title'>
                            <div className='panel__header'>
                                <h2 id='jd-title'>Target Job Description</h2>
                                <span className='badge badge--required'>Required</span>
                            </div>
                            <label className='visually-hidden' htmlFor='jobDescription'>Job description</label>
                            <textarea
                                id='jobDescription' name='jobDescription'
                                value={jobDescription}
                                onChange={(e) => setJobDescription(e.target.value)}
                                className='panel__textarea'
                                disabled={generating}
                                aria-invalid={!!errors.jobDescription}
                                placeholder={`Paste the full job description here...\ne.g. 'Full Stack Developer - React, Node.js, MongoDB, REST APIs, Git...'`}
                                maxLength={MAX_JD}
                            />
                            <div className='panel__footer'>
                                {errors.jobDescription ? <p className='field-error'>{errors.jobDescription}</p> : <span />}
                                <span className='char-counter'>{jobDescription.length} / {MAX_JD}</span>
                            </div>
                        </section>

                        <section className='panel' aria-labelledby='profile-title'>
                            <div className='panel__header'>
                                <h2 id='profile-title'>Your Profile</h2>
                            </div>

                            <div className='upload-section'>
                                <p className='section-label'>Upload Resume <span className='badge badge--best'>Best results</span></p>
                                <ResumeDropzone file={resumeFile} onChange={setResumeFile} disabled={generating} />
                            </div>

                            <div className='or-divider'><span>OR / AND</span></div>

                            <div className='self-description'>
                                <label className='section-label' htmlFor='selfDescription'>Quick Self-Description</label>
                                <textarea
                                    id='selfDescription' name='selfDescription'
                                    value={selfDescription}
                                    onChange={(e) => setSelfDescription(e.target.value)}
                                    className='panel__textarea panel__textarea--short'
                                    disabled={generating}
                                    placeholder="Briefly describe your experience, key skills and projects. Only share what is true - the AI will not invent anything."
                                    maxLength={MAX_SELF}
                                />
                                <div className='panel__footer'>
                                    <span />
                                    <span className='char-counter'>{selfDescription.length} / {MAX_SELF}</span>
                                </div>
                            </div>

                            {errors.profile
                                ? <p className='field-error' role="alert">{errors.profile}</p>
                                : <p className='field-hint'>A resume or a self-description is required.</p>}
                        </section>
                    </div>

                    <div className='interview-card__footer'>
                        <span className='footer-info'>AI-generated &bull; about 30 seconds</span>
                        <button type='submit' className='button primary-button' disabled={generating}>
                            {generating ? <><Spinner size={16} label="Generating" /> Generating...</> : 'Generate My Interview Strategy'}
                        </button>
                    </div>
                </form>

                <section className='recent-reports' aria-labelledby='recent-title'>
                    <h2 id='recent-title'>My Recent Interview Plans</h2>

                    {loadingReports && reports.length === 0 && (
                        <div className='reports-list' aria-busy="true">
                            {[ 1, 2, 3 ].map(n => <div key={n} className='report-item report-item--skeleton' />)}
                        </div>
                    )}

                    {reportsError && (
                        <div className='state-box state-box--error' role="alert">
                            <p>{reportsError}</p>
                            <button type='button' className='button ghost-button' onClick={getReports}>Try again</button>
                        </div>
                    )}

                    {!loadingReports && !reportsError && reports.length === 0 && (
                        <div className='state-box'>
                            <p><strong>No interview plans yet.</strong></p>
                            <p>Generate your first plan above and it will show up here.</p>
                        </div>
                    )}

                    {reports.length > 0 && (
                        <ul className='reports-list'>
                            {reports.map(r => (
                                <li key={r._id}>
                                    <button type='button' className='report-item' onClick={() => navigate(`/interview/${r._id}`)}>
                                        <h3>{r.title || 'Untitled Position'}</h3>
                                        <p className='report-meta'>Generated on {new Date(r.createdAt).toLocaleDateString()}</p>
                                        <p className={`match-pill score--${scoreLevel(r.matchScore)}`}>Match score: {r.matchScore}%</p>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </main>

            <footer className='page-footer'>
                <span>SkillSaarthi AI &mdash; Bridge your skill gap. Prepare for your next role.</span>
            </footer>
        </div>
    )
}

export default Home
