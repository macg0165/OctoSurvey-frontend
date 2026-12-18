import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getSurvey, submitSurveyResponse } from '../api/surveys.js'
import './TakeSurvey.css'

function extractSurveyId(rawInput) {
  const trimmed = rawInput.trim()
  if (!trimmed) return ''

  try {
    const url = new URL(trimmed)
    const fromQuery = url.searchParams.get('surveyId')
    if (fromQuery && fromQuery.trim()) {
      return fromQuery.trim()
    }
    const pathMatch = url.pathname.match(/\/(?:s|take-survey)\/([^/]+)\/?$/)
    if (pathMatch && pathMatch[1]) {
      return decodeURIComponent(pathMatch[1]).trim()
    }
  } catch {
    const queryMatch = trimmed.match(/[?&]surveyId=([^&]+)/)
    if (queryMatch && queryMatch[1]) {
      return decodeURIComponent(queryMatch[1]).trim()
    }
    const relativeMatch = trimmed.match(/(?:^|\/)s\/([^/?#]+)\/?$/)
    if (relativeMatch && relativeMatch[1]) {
      return decodeURIComponent(relativeMatch[1]).trim()
    }
  }

  return trimmed
}

function TakeSurvey() {
  const { surveyId: routeSurveyId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const activeSurveyId = (routeSurveyId || searchParams.get('surveyId') || '').trim()

  const [lookupInput, setLookupInput] = useState(activeSurveyId)
  const [lookupError, setLookupError] = useState('')

  const [survey, setSurvey] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const [answers, setAnswers] = useState({})
  const [missingQuestionIds, setMissingQuestionIds] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submission, setSubmission] = useState(null)

  useEffect(() => {
    setLookupInput(activeSurveyId)
  }, [activeSurveyId])

  useEffect(() => {
    if (!activeSurveyId) {
      setSurvey(null)
      setLoading(false)
      setLoadError('')
      setAnswers({})
      setMissingQuestionIds([])
      setSubmitError('')
      setSubmission(null)
      return
    }

    const controller = new AbortController()
    let isCurrent = true

    setLoading(true)
    setLoadError('')
    setSurvey(null)
    setAnswers({})
    setMissingQuestionIds([])
    setSubmitError('')
    setSubmission(null)

    getSurvey(activeSurveyId, { signal: controller.signal })
      .then((data) => {
        if (!isCurrent) return
        setSurvey(data)
        setLoading(false)
      })
      .catch((error) => {
        if (!isCurrent || error.name === 'AbortError') return
        setLoadError(error.message || 'Unable to load survey.')
        setLoading(false)
      })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [activeSurveyId, reloadCount])

  function handleLookupSubmit(event) {
    event.preventDefault()
    const extracted = extractSurveyId(lookupInput)
    if (!extracted) {
      setLookupError('Please enter a survey ID or share link.')
      return
    }

    setLookupError('')
    const targetUrl = `/s/${encodeURIComponent(extracted)}`
    if (extracted === activeSurveyId) {
      setReloadCount((count) => count + 1)
    } else {
      navigate(targetUrl)
    }
  }

  function handleOptionSelect(questionId, option) {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: option,
    }))
    setMissingQuestionIds((prev) => prev.filter((id) => id !== questionId))
    if (submitError) {
      setSubmitError('')
    }
  }

  async function handleSurveySubmit(event) {
    event.preventDefault()
    if (!survey || submitting) return

    const questions = survey.questions || []
    const missing = questions
      .filter((q) => answers[q.questionId] === undefined)
      .map((q) => q.questionId)

    if (missing.length > 0) {
      setMissingQuestionIds(missing)
      setSubmitError(
        missing.length === 1
          ? 'Please answer the highlighted question before submitting.'
          : `Please answer all ${missing.length} remaining questions before submitting.`
      )
      return
    }

    const answersPayload = questions.map((question) => ({
      questionId: question.questionId,
      answer: answers[question.questionId],
    }))

    setSubmitting(true)
    setSubmitError('')

    try {
      const result = await submitSurveyResponse(survey.surveyId, answersPayload)
      setSubmission({
        ...result,
        answers: answersPayload,
      })
    } catch (error) {
      setSubmitError(error.message || 'Failed to submit your response. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleRetake() {
    setAnswers({})
    setMissingQuestionIds([])
    setSubmitError('')
    setSubmission(null)
  }

  function handleChangeSurvey() {
    setLookupError('')
    navigate('/take-survey')
  }

  if (!activeSurveyId) {
    return (
      <section className="page take-survey-page">
        <div className="survey-card">
          <h1>Take Survey</h1>
          <p className="survey-subtitle">
            Enter a survey ID or paste a survey share link to get started.
          </p>

          <form className="lookup-form" onSubmit={handleLookupSubmit} noValidate>
            <label className="field-label" htmlFor="survey-id-input">
              Survey ID or Share Link
            </label>
            <div className="lookup-row">
              <input
                id="survey-id-input"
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
                Load Survey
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

  if (loading) {
    return (
      <section className="page take-survey-page">
        <div className="survey-card status-card" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <h2>Loading survey...</h2>
          <p className="survey-meta">Survey ID: {activeSurveyId}</p>
        </div>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="page take-survey-page">
        <div className="survey-card status-card" role="alert">
          <h1>Unable to Load Survey</h1>
          <p className="error-text">{loadError}</p>
          <p className="survey-meta">Survey ID: {activeSurveyId}</p>
          <div className="action-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setReloadCount((count) => count + 1)}
            >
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

  if (!survey) {
    return null
  }

  const questions = survey.questions || []
  const answeredCount = questions.filter((q) => answers[q.questionId] !== undefined).length
  const totalQuestions = questions.length
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0
  const hasUnsupportedQuestion = questions.some(
    (q) => q.type !== 'multiple-choice' || !Array.isArray(q.options) || q.options.length === 0
  )

  if (submission) {
    return (
      <section className="page take-survey-page">
        <div className="survey-card confirmation-card" role="status" aria-live="polite">
          <div className="confirmation-badge" aria-hidden="true">
            ✓
          </div>
          <h1>Thank You!</h1>
          <p className="survey-subtitle">
            {submission.message || 'Your response has been submitted.'}
          </p>

          <div className="confirmation-details">
            <div className="detail-row">
              <span className="detail-label">Survey</span>
              <span className="detail-value">{survey.title}</span>
            </div>
            {submission.submissionId && (
              <div className="detail-row">
                <span className="detail-label">Submission ID</span>
                <code className="detail-code">{submission.submissionId}</code>
              </div>
            )}
          </div>

          <div className="summary-list">
            <h2>Your Answers</h2>
            {questions.map((question, index) => (
              <div key={question.questionId} className="summary-item">
                <p className="summary-question">
                  {index + 1}. {question.text}
                </p>
                <p className="summary-answer">{answers[question.questionId]}</p>
              </div>
            ))}
          </div>

          <div className="action-row">
            <button type="button" className="btn btn-primary" onClick={handleRetake}>
              Submit Another Response
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleChangeSurvey}
            >
              Take Different Survey
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="page take-survey-page">
      <div className="survey-header-card">
        <div className="survey-header-top">
          <div>
            <h1>{survey.title}</h1>
            <p className="survey-meta">
              {totalQuestions} {totalQuestions === 1 ? 'question' : 'questions'} · All
              questions required
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleChangeSurvey}
          >
            Change Survey
          </button>
        </div>

        <div className="progress-wrapper" aria-label="Survey completion progress">
          <div className="progress-labels">
            <span>
              {answeredCount} of {totalQuestions} answered
            </span>
            <span>{progressPercent}%</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {totalQuestions === 0 ? (
        <div className="survey-card status-card">
          <p>This survey does not have any questions yet.</p>
        </div>
      ) : (
        <form className="survey-form" onSubmit={handleSurveySubmit} noValidate>
          {questions.map((question, index) => {
            const selectedAnswer = answers[question.questionId] || ''
            const isMissing = missingQuestionIds.includes(question.questionId)
            const isMultipleChoice =
              question.type === 'multiple-choice' && Array.isArray(question.options)

            return (
              <div
                key={question.questionId}
                className={`question-card${isMissing ? ' question-card-missing' : ''}`}
              >
                <fieldset className="question-fieldset">
                  <legend className="question-legend">
                    <span className="question-number">Question {index + 1}</span>
                    <span className="question-text">{question.text}</span>
                  </legend>

                  {isMultipleChoice ? (
                    <div className="options-list">
                      {question.options.map((option, optionIndex) => {
                        const inputId = `${question.questionId}-option-${optionIndex}`
                        const isSelected = selectedAnswer === option

                        return (
                          <label
                            key={`${question.questionId}-${option}`}
                            htmlFor={inputId}
                            className={`option-item${isSelected ? ' option-item-selected' : ''}`}
                          >
                            <input
                              id={inputId}
                              type="radio"
                              name={question.questionId}
                              value={option}
                              checked={isSelected}
                              disabled={submitting}
                              onChange={() => handleOptionSelect(question.questionId, option)}
                              className="option-radio"
                            />
                            <span className="option-text">{option}</span>
                          </label>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="field-error">
                      Unsupported question type: {question.type || 'unknown'}
                    </p>
                  )}

                  {isMissing && (
                    <p className="field-error" role="alert">
                      Please select an option for this question.
                    </p>
                  )}
                </fieldset>
              </div>
            )
          })}

          {submitError && (
            <div className="error-banner" role="alert">
              {submitError}
            </div>
          )}

          <div className="form-footer">
            <button
              type="submit"
              className="btn btn-primary btn-submit"
              disabled={submitting || hasUnsupportedQuestion}
            >
              {submitting ? 'Submitting...' : 'Submit Survey'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

export default TakeSurvey
