import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createSurvey } from '../api/surveys.js'
import QuestionEditor from './create-survey/QuestionEditor.jsx'
import SurveyCreatedCard from './create-survey/SurveyCreatedCard.jsx'
import {
  buildSurveyPayload,
  createEmptyQuestion,
  createOption,
  moveItem,
  validateSurveyForm,
} from './create-survey/surveyBuilder.js'
import './CreateSurvey.css'

function CreateSurvey() {
  const navigate = useNavigate()

  const [title, setTitle] = useState('')
  const [questions, setQuestions] = useState(() => [createEmptyQuestion()])
  const [titleError, setTitleError] = useState('')
  const [questionErrors, setQuestionErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [createdSurvey, setCreatedSurvey] = useState(null)

  function clearQuestionError(questionId, field) {
    setQuestionErrors((prev) => {
      const current = prev[questionId]
      if (!current?.[field]) return prev

      const { [field]: _, ...restForQuestion } = current
      const next = { ...prev }
      if (Object.keys(restForQuestion).length === 0) {
        delete next[questionId]
      } else {
        next[questionId] = restForQuestion
      }
      return next
    })
  }

  function updateQuestion(questionId, updater) {
    setQuestions((prev) =>
      prev.map((question) => (question.id === questionId ? updater(question) : question))
    )
    if (submitError) setSubmitError('')
  }

  function handleTitleChange(value) {
    setTitle(value)
    if (titleError) setTitleError('')
    if (submitError) setSubmitError('')
  }

  function handleQuestionTextChange(questionId, text) {
    updateQuestion(questionId, (question) => ({ ...question, text }))
    clearQuestionError(questionId, 'text')
  }

  function handleOptionChange(questionId, optionId, value) {
    updateQuestion(questionId, (question) => ({
      ...question,
      options: question.options.map((opt) =>
        opt.id === optionId ? { ...opt, value } : opt
      ),
    }))
    clearQuestionError(questionId, 'options')
  }

  function handleAddOption(questionId) {
    updateQuestion(questionId, (question) => ({
      ...question,
      options: [...question.options, createOption()],
    }))
    clearQuestionError(questionId, 'options')
  }

  function handleRemoveOption(questionId, optionId) {
    updateQuestion(questionId, (question) => {
      if (question.options.length <= 2) return question
      return {
        ...question,
        options: question.options.filter((opt) => opt.id !== optionId),
      }
    })
    clearQuestionError(questionId, 'options')
  }

  function handleAddQuestion() {
    setQuestions((prev) => [...prev, createEmptyQuestion()])
    if (submitError) setSubmitError('')
  }

  function handleRemoveQuestion(questionId) {
    if (questions.length <= 1) return
    setQuestions((prev) => prev.filter((question) => question.id !== questionId))
    setQuestionErrors((prev) => {
      if (!prev[questionId]) return prev
      const { [questionId]: _, ...rest } = prev
      return rest
    })
    if (submitError) setSubmitError('')
  }

  function handleMoveQuestion(index, direction) {
    setQuestions((prev) => moveItem(prev, index, index + direction))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    const validation = validateSurveyForm(title, questions)
    if (validation.hasErrors) {
      setTitleError(validation.titleError)
      setQuestionErrors(validation.questionErrors)
      setSubmitError('Please fix the highlighted fields before creating your survey.')
      return
    }

    setSubmitting(true)
    setSubmitError('')

    try {
      const result = await createSurvey(buildSurveyPayload(title, questions))
      setCreatedSurvey(result)
    } catch (error) {
      setSubmitError(error.message || 'Failed to create survey. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleReset() {
    setTitle('')
    setQuestions([createEmptyQuestion()])
    setTitleError('')
    setQuestionErrors({})
    setSubmitError('')
    setCreatedSurvey(null)
  }

  if (createdSurvey) {
    return (
      <SurveyCreatedCard
        survey={createdSurvey}
        onTakeSurvey={(path) => navigate(path)}
        onCreateAnother={handleReset}
      />
    )
  }

  const questionCountLabel = `${questions.length} ${questions.length === 1 ? 'question' : 'questions'}`

  return (
    <section className="page create-survey-page">
      <form className="create-form" onSubmit={handleSubmit} noValidate>
        <div className={`survey-card${titleError ? ' question-card-invalid' : ''}`}>
          <h1>Create Survey</h1>
          <p className="survey-subtitle">
            Build a multiple-choice survey and get a shareable link to collect responses.
          </p>

          <div className="field-group">
            <label className="field-label" htmlFor="survey-title-input">
              Survey Title
            </label>
            <input
              id="survey-title-input"
              type="text"
              className={`text-input${titleError ? ' input-invalid' : ''}`}
              value={title}
              onChange={(event) => handleTitleChange(event.target.value)}
              placeholder="e.g. Customer Satisfaction Survey"
              disabled={submitting}
              autoComplete="off"
            />
            {titleError && (
              <p className="field-error" role="alert">
                {titleError}
              </p>
            )}
          </div>
        </div>

        {questions.map((question, index) => (
          <QuestionEditor
            key={question.id}
            question={question}
            index={index}
            totalQuestions={questions.length}
            errors={questionErrors[question.id] || {}}
            disabled={submitting}
            onTextChange={handleQuestionTextChange}
            onOptionChange={handleOptionChange}
            onAddOption={handleAddOption}
            onRemoveOption={handleRemoveOption}
            onMove={handleMoveQuestion}
            onRemove={handleRemoveQuestion}
          />
        ))}

        {submitError && (
          <div className="error-banner" role="alert">
            {submitError}
          </div>
        )}

        <div className="builder-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleAddQuestion}
            disabled={submitting}
          >
            + Add Question
          </button>

          <div className="builder-summary">
            <span className="survey-meta">{questionCountLabel}</span>
            <button
              type="submit"
              className="btn btn-primary btn-submit"
              disabled={submitting}
            >
              {submitting ? 'Creating...' : 'Create Survey'}
            </button>
          </div>
        </div>
      </form>
    </section>
  )
}

export default CreateSurvey
