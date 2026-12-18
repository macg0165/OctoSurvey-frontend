const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')

function getApiBaseUrl() {
  if (!API_BASE_URL) {
    throw new Error(
      'API base URL is not configured. Set VITE_API_BASE_URL in .env.'
    )
  }
  return API_BASE_URL
}

async function parseJsonSafe(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function getErrorMessage(data, fallback) {
  if (data && typeof data.error === 'string' && data.error.trim()) {
    return data.error
  }
  return fallback
}

/**
 * Fetch a single survey by its surveyId.
 * Expected shape:
 * {
 *   id?: string,
 *   surveyId: string,
 *   title: string,
 *   questions: Array<{
 *     questionId: string,
 *     text: string,
 *     type: 'multiple-choice',
 *     options: string[]
 *   }>
 * }
 */
export async function getSurvey(surveyId, { signal } = {}) {
  const baseUrl = getApiBaseUrl()
  const response = await fetch(
    `${baseUrl}/surveys/${encodeURIComponent(surveyId)}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    }
  )

  const data = await parseJsonSafe(response)

  if (!response.ok) {
    const fallback =
      response.status === 404
        ? 'Survey not found.'
        : `Failed to load survey (${response.status}).`
    const error = new Error(getErrorMessage(data, fallback))
    error.status = response.status
    throw error
  }

  if (!data || typeof data !== 'object' || !Array.isArray(data.questions)) {
    throw new Error('Received an invalid survey payload from the server.')
  }

  return {
    surveyId: data.surveyId ?? data.id ?? surveyId,
    title: data.title ?? 'Untitled Survey',
    questions: data.questions,
  }
}

/**
 * Submit answers for a survey.
 * Payload shape: { answers: Array<{ questionId: string, answer: string }> }
 */
export async function submitSurveyResponse(surveyId, answers) {
  const baseUrl = getApiBaseUrl()
  const response = await fetch(
    `${baseUrl}/surveys/${encodeURIComponent(surveyId)}/responses`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ answers }),
    }
  )

  const data = await parseJsonSafe(response)

  if (!response.ok) {
    const fallback = `Failed to submit response (${response.status}).`
    const error = new Error(getErrorMessage(data, fallback))
    error.status = response.status
    throw error
  }

  return {
    submissionId: data?.submissionId ?? null,
    message: data?.message ?? 'Response submitted successfully.',
  }
}

/**
 * Create a new survey.
 * Payload shape:
 * {
 *   title: string,
 *   questions: Array<{
 *     questionId: string,
 *     text: string,
 *     type: 'multiple-choice',
 *     options: string[]
 *   }>
 * }
 */
export async function createSurvey({ title, questions }) {
  const baseUrl = getApiBaseUrl()
  const response = await fetch(`${baseUrl}/surveys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ title, questions }),
  })

  const data = await parseJsonSafe(response)

  if (!response.ok) {
    const fallback = `Failed to create survey (${response.status}).`
    const error = new Error(getErrorMessage(data, fallback))
    error.status = response.status
    throw error
  }

  return {
    surveyId: data?.surveyId ?? data?.id ?? null,
    shareUrl: data?.shareUrl ?? null,
    title: data?.title ?? title,
    questions: Array.isArray(data?.questions) ? data.questions : questions,
    message: data?.message ?? 'Survey created successfully.',
  }
}

/**
 * Fetch aggregated results for a survey.
 * Expected shape:
 * {
 *   surveyId: string,
 *   totalResponses: number,
 *   results: Array<{
 *     questionId: string,
 *     answers: Record<string, number>
 *   }>
 * }
 */
export async function getSurveyResults(surveyId, { signal } = {}) {
  const baseUrl = getApiBaseUrl()
  const response = await fetch(
    `${baseUrl}/surveys/${encodeURIComponent(surveyId)}/results`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    }
  )

  const data = await parseJsonSafe(response)

  if (!response.ok) {
    const fallback =
      response.status === 404
        ? 'Survey not found.'
        : `Failed to load survey results (${response.status}).`
    const error = new Error(getErrorMessage(data, fallback))
    error.status = response.status
    throw error
  }

  if (!data || typeof data !== 'object' || !Array.isArray(data.results)) {
    throw new Error('Received an invalid results payload from the server.')
  }

  return {
    surveyId: data.surveyId ?? surveyId,
    totalResponses: Number(data.totalResponses) || 0,
    results: data.results,
  }
}
