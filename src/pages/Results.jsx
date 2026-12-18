import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getSurvey, getSurveyResults } from '../api/surveys.js'
import QuestionResultCard from './results/QuestionResultCard.jsx'
import { buildQuestionResults, extractSurveyId } from './results/resultsHelpers.js'
import './Results.css'

function Results() {
  const { surveyId: routeSurveyId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const activeSurveyId = (routeSurveyId || searchParams.get('surveyId') || '').trim()

  const [lookupInput, setLookupInput] = useState('')
  const [lookupError, setLookupError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [fetchState, setFetchState] = useState({
    requestKey: '',
    survey: null,
    results: null,
    error: '',
  })

  const requestKey = activeSurveyId ? `${activeSurveyId}:${reloadCount}` : ''
  const isLoading = Boolean(requestKey) && fetchState.requestKey !== requestKey
  const loadError = fetchState.requestKey === requestKey ? fetchState.error : ''
  const survey = fetchState.requestKey === requestKey ? fetchState.survey : null
  const results = fetchState.requestKey === requestKey ? fetchState.results : null

  useEffect(() => {
    if (!activeSurveyId) return

    const controller = new AbortController()
    let isCurrent = true

    Promise.all([
      getSurvey(activeSurveyId, { signal: controller.signal }),
      getSurveyResults(activeSurveyId, { signal: controller.signal }),
    ])
      .then(([surveyData, resultsData]) => {
        if (!isCurrent) return
        setFetchState({
          requestKey,
          survey: surveyData,
          results: resultsData,
          error: '',
        })
      })
      .catch((error) => {
        if (!isCurrent || error.name === 'AbortError') return
        setFetchState({
          requestKey,
          survey: null,
          results: null,
          error: error.message || 'Unable to load survey results.',
        })
      })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [activeSurveyId, requestKey])

  function handleLookupSubmit(event) {
    event.preventDefault()
    const extracted = extractSurveyId(lookupInput)
    if (!extracted) {
      setLookupError('Please enter a survey ID or share link.')
      return
    }

    setLookupError('')
    const targetUrl = `/r/${encodeURIComponent(extracted)}`
    if (extracted === activeSurveyId) {
      setReloadCount((count) => count + 1)
    } else {
      navigate(targetUrl)
    }
  }

  function handleRefresh() {
    setReloadCount((count) => count + 1)
  }

  function handleChangeSurvey() {
    setLookupInput(activeSurveyId)
    setLookupError('')
    navigate('/results')
  }

  if (!activeSurveyId) {
    return (
      <section className="page results-page">
        <div className="survey-card">
          <h1>Survey Results</h1>
          <p className="survey-subtitle">
            Enter a survey ID or paste a share link to view response counts and breakdowns.
          </p>

          <form className="lookup-form" onSubmit={handleLookupSubmit} noValidate>
            <label className="field-label" htmlFor="results-survey-id-input">
              Survey ID or Share Link
            </label>
            <div className="lookup-row">
              <input
                id="results-survey-id-input"
                type="text"
                className="text-input"
                value={lookupInput}
                onChange={(event) => {
                  setLookupInput(event.target.value)
                  if (lookupError) setLookupError('')
                }}
                placeholder="e.g. 3f23646f-6ec2-45df-9423-085c67be683c"
                autoComplete="off"
              />
              <button type="submit" className="btn btn-primary">
                View Results
              </button>
            </div>
            {lookupError && (
              <p className="field-error" role="alert">
                {lookupError}
              </p>
            )}
          </form>
        </div>
      </section>
    )
  }

  if (isLoading) {
    return (
      <section className="page results-page">
        <div className="survey-card status-card" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <h2>Loading results...</h2>
          <p className="survey-meta">Survey ID: {activeSurveyId}</p>
        </div>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="page results-page">
        <div className="survey-card status-card" role="alert">
          <h1>Unable to Load Results</h1>
          <p className="error-text">{loadError}</p>
          <p className="survey-meta">Survey ID: {activeSurveyId}</p>
          <div className="action-row">
            <button type="button" className="btn btn-primary" onClick={handleRefresh}>
              Try Again
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleChangeSurvey}
            >
              Enter Another ID
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (!survey || !results) {
    return null
  }

  const questionResults = buildQuestionResults(survey, results)
  const totalResponses = results.totalResponses

  return (
    <section className="page results-page">
      <div className="results-header-card">
        <div className="results-header-top">
          <div>
            <h1>{survey.title}</h1>
            <code className="survey-id-code">Survey ID: {survey.surveyId}</code>
          </div>
          <div className="header-actions">
            <button type="button" className="btn btn-ghost" onClick={handleRefresh}>
              Refresh
            </button>
            <button type="button" className="btn btn-ghost" onClick={handleChangeSurvey}>
              Change Survey
            </button>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-box">
            <span className="stat-label">Total Responses</span>
            <span className="stat-value">{totalResponses}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Questions</span>
            <span className="stat-value">{questionResults.length}</span>
          </div>
        </div>
      </div>

      {totalResponses === 0 && (
        <div className="empty-notice" role="status">
          No responses recorded yet. Share the survey link or click <strong>Refresh</strong>{' '}
          shortly if a response was just submitted.
        </div>
      )}

      {questionResults.length === 0 ? (
        <div className="survey-card status-card">
          <p>This survey does not have any questions yet.</p>
        </div>
      ) : (
        <div className="results-list">
          {questionResults.map((question, index) => (
            <QuestionResultCard
              key={question.questionId}
              question={question}
              index={index}
            />
          ))}
        </div>
      )}

      <div className="results-footer">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => navigate(`/s/${encodeURIComponent(survey.surveyId)}`)}
        >
          Take This Survey
        </button>
        <button type="button" className="btn btn-primary" onClick={handleRefresh}>
          Refresh Results
        </button>
      </div>
    </section>
  )
}

export default Results
