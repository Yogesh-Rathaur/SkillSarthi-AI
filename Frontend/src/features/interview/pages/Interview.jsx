import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router'
import '../style/interview.scss'
import { useInterview } from '../hooks/useInterview.js'
import { useToast } from '../../../components/Toast.jsx'
import Navbar from '../../../components/Navbar.jsx'
import Spinner, { FullPageLoader } from '../../../components/Spinner.jsx'
import ScoreRing, { scoreMessage } from '../components/ScoreRing.jsx'

const NAV_ITEMS = [
    { id: 'technical', label: 'Technical Questions' },
    { id: 'behavioral', label: 'Behavioral Questions' },
    { id: 'roadmap', label: 'Roadmap' },
]

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 }

// ── Sub-components ────────────────────────────────────────────────────────────
const QuestionCard = ({ item, index, id }) => {
    const [ open, setOpen ] = useState(false)
    const panelId = `${id}-panel-${index}`
    return (
        <div className='q-card'>
            <button type='button' className='q-card__header' aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(o => !o)}>
                <span className='q-card__index'>Q{index + 1}</span>
                <span className='q-card__question'>{item.question}</span>
                <span className={`q-card__chevron ${open ? 'q-card__chevron--open' : ''}`} aria-hidden="true">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
                </span>
            </button>
            {open && (
                <div className='q-card__body' id={panelId}>
                    <div className='q-card__section'>
                        <span className='q-card__tag q-card__tag--intention'>Interviewer's intention</span>
                        <p>{item.intention}</p>
                    </div>
                    <div className='q-card__section'>
                        <span className='q-card__tag q-card__tag--answer'>Suggested answer</span>
                        <p>{item.answer}</p>
                    </div>
                </div>
            )}
        </div>
    )
}

const RoadMapDay = ({ day }) => (
    <div className='roadmap-day'>
        <div className='roadmap-day__header'>
            <span className='roadmap-day__badge'>Day {day.day}</span>
            <h3 className='roadmap-day__focus'>{day.focus}</h3>
        </div>
        <ul className='roadmap-day__tasks'>
            {day.tasks.map((task, i) => (
                <li key={i}><span className='roadmap-day__bullet' aria-hidden="true" />{task}</li>
            ))}
        </ul>
    </div>
)

const QuestionSection = ({ title, items, id }) => (
    <section aria-labelledby={`${id}-title`}>
        <div className='content-header'>
            <h2 id={`${id}-title`}>{title}</h2>
            <span className='content-header__count'>{items.length} questions</span>
        </div>
        {items.length === 0
            ? <div className='state-box'><p>No questions in this report.</p></div>
            : <div className='q-list'>{items.map((q, i) => <QuestionCard key={i} item={q} index={i} id={id} />)}</div>}
        <p className='field-hint'>Use suggested answers as a guide. Always answer with your own real experience.</p>
    </section>
)

// ── Main Component ────────────────────────────────────────────────────────────
const Interview = () => {
    const [ activeNav, setActiveNav ] = useState('technical')
    const { report, getReportById, loadingReport, reportError, getResumePdf, downloading } = useInterview()
    const { interviewId } = useParams()
    const toast = useToast()

    useEffect(() => {
        if (interviewId) getReportById(interviewId)
    }, [ interviewId, getReportById ])

    const handleDownload = async () => {
        toast.info("Preparing your tailored resume - this can take up to a minute.")
        const result = await getResumePdf(interviewId)
        if (result.ok) toast.success("Resume downloaded.")
        else if (result.error) toast.error(result.error)
    }

    if (loadingReport || (!report && !reportError)) return <FullPageLoader message="Loading your interview plan..." />

    if (reportError || !report) {
        return (
            <div className='app-shell'>
                <Navbar />
                <main className='home-page'>
                    <div className='state-box state-box--error' role="alert">
                        <p>{reportError || 'Report not found.'}</p>
                        <div className='state-box__actions'>
                            <Link to='/' className='button primary-button'>Back to dashboard</Link>
                            <button type='button' className='button ghost-button' onClick={() => getReportById(interviewId)}>Try again</button>
                        </div>
                    </div>
                </main>
            </div>
        )
    }

    const gaps = [ ...report.skillGaps ].sort((a, b) => SEVERITY_ORDER[ a.severity ] - SEVERITY_ORDER[ b.severity ])

    return (
        <div className='app-shell'>
            <Navbar />
            <main className='interview-page'>

                <div className='interview-top'>
                    <div>
                        <Link to='/' className='back-link'>&larr; All interview plans</Link>
                        <h1 className='interview-top__title'>{report.title}</h1>
                        <p className='interview-top__meta'>Generated on {new Date(report.createdAt).toLocaleDateString()}</p>
                    </div>
                    <button type='button' onClick={handleDownload} className='button primary-button' disabled={downloading}>
                        {downloading ? <><Spinner size={16} label="Preparing resume" /> Preparing resume...</> : 'Download tailored resume (PDF)'}
                    </button>
                </div>

                <div className='interview-layout'>

                    <nav className='interview-nav' aria-label="Report sections">
                        {NAV_ITEMS.map(item => (
                            <button
                                key={item.id} type='button'
                                className={`interview-nav__item ${activeNav === item.id ? 'interview-nav__item--active' : ''}`}
                                aria-current={activeNav === item.id ? 'page' : undefined}
                                onClick={() => setActiveNav(item.id)}
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>

                    <div className='interview-content'>
                        {activeNav === 'technical' && <QuestionSection id='technical' title='Technical Questions' items={report.technicalQuestions} />}
                        {activeNav === 'behavioral' && <QuestionSection id='behavioral' title='Behavioral Questions' items={report.behavioralQuestions} />}

                        {activeNav === 'roadmap' && (
                            <section aria-labelledby='roadmap-title'>
                                <div className='content-header'>
                                    <h2 id='roadmap-title'>Preparation Roadmap</h2>
                                    <span className='content-header__count'>{report.preparationPlan.length}-day plan</span>
                                </div>
                                {report.preparationPlan.length === 0
                                    ? <div className='state-box'><p>No roadmap in this report.</p></div>
                                    : <div className='roadmap-list'>{report.preparationPlan.map(day => <RoadMapDay key={day.day} day={day} />)}</div>}
                            </section>
                        )}
                    </div>

                    <aside className='interview-sidebar' aria-label="Summary">
                        <div className='side-card match-score'>
                            <p className='side-card__label'>Match Score</p>
                            <ScoreRing score={report.matchScore} />
                            <p className='match-score__sub'>{scoreMessage(report.matchScore)}</p>
                        </div>

                        <div className='side-card skill-gaps'>
                            <p className='side-card__label'>Skill Gaps</p>
                            {gaps.length === 0
                                ? <p className='field-hint'>No major skill gaps found for this role.</p>
                                : <ul className='skill-gaps__list'>
                                    {gaps.map((gap, i) => (
                                        <li key={i} className={`skill-tag skill-tag--${gap.severity}`}>
                                            {gap.skill}<span className='skill-tag__sev'>{gap.severity}</span>
                                        </li>
                                    ))}
                                </ul>}
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    )
}

export default Interview
