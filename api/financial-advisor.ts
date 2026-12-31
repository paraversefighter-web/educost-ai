import type { VercelRequest, VercelResponse } from '@vercel/node'

/**
 * POST /api/financial-advisor
 *
 * Secure serverless function that proxies requests to OpenRouter API.
 * API key is read from server-side environment variable only.
 * Never exposed to frontend code.
 */

// Configuration constants
const UPSTREAM_TIMEOUT_MS = 20000 // 20s per attempt
const MAX_TOTAL_DURATION_MS = 25000 // 25s total budget - hard ceiling before Vercel's 30s
const MAX_RETRIES = 2 // Limited retries for transient errors only
const RETRY_DELAY_MS = 1000 // Base delay for exponential backoff

const TRANSIENT_STATUS_CODES = new Set([429, 500, 502, 503, 504])

/**
 * Determines if an error is transient and worth retrying
 */
function isTransientError(error: unknown): boolean {
  if (error instanceof Error) {
    if (error.name === 'AbortError') return true
    if (error.name === 'TypeError' && error.message.includes('fetch')) return true
  }
  if (typeof error === 'object' && error !== null && 'status' in error) {
    return TRANSIENT_STATUS_CODES.has((error as { status: number }).status)
  }
  return false
}

/**
 * Sleep utility for backoff
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Execute fetch with retry logic for transient errors, bounded by total deadline
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries: number = MAX_RETRIES,
  deadlineMs: number = MAX_TOTAL_DURATION_MS
): Promise<Response> {
  const deadline = Date.now() + deadlineMs
  let lastError: unknown

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    // Check total deadline before each attempt
    const remaining = deadline - Date.now()
    if (remaining <= 0) {
      const error = new Error('Total execution deadline exceeded') as Error & { deadlineExceeded: boolean }
      error.deadlineExceeded = true
      throw error
    }

    // Create per-attempt controller with shorter timeout
    const attemptTimeout = Math.min(UPSTREAM_TIMEOUT_MS, remaining - 500) // Leave 500ms buffer
    if (attemptTimeout <= 0) {
      const error = new Error('No time remaining for attempt') as Error & { deadlineExceeded: boolean }
      error.deadlineExceeded = true
      throw error
    }

    const attemptController = new AbortController()
    const attemptTimeoutId = setTimeout(() => attemptController.abort(), attemptTimeout)

    try {
      // Merge the attempt controller's signal with any existing signal
      const mergedSignal = options.signal 
        ? AbortSignal.any([options.signal, attemptController.signal])
        : attemptController.signal

      const response = await fetch(url, {
        ...options,
        signal: mergedSignal,
      })

      clearTimeout(attemptTimeoutId)
      return response
    } catch (error) {
      clearTimeout(attemptTimeoutId)
      lastError = error

      // Don't retry on last attempt
      if (attempt === maxRetries) break

      // Only retry transient errors
      if (!isTransientError(error)) break

      // Check if we have time for another attempt
      const remainingAfterError = deadline - Date.now()
      const estimatedNextAttempt = RETRY_DELAY_MS * Math.pow(2, attempt) + 1500 // backoff + buffer
      if (remainingAfterError < estimatedNextAttempt) {
        break
      }

      // Exponential backoff with jitter
      const delay = RETRY_DELAY_MS * Math.pow(2, attempt) + Math.random() * 500
      await sleep(delay)
    }
  }

  throw lastError
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse
): Promise<void> {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Type', 'application/json')

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    response.status(405).json({ success: false, error: 'Method not allowed.' })
    return
  }

  // Validate environment variables
  const apiKey = process.env.OPENROUTER_API_KEY
  const model = process.env.OPENROUTER_MODEL
  const appUrl = process.env.APP_URL ?? 'http://localhost:5173'

  if (!apiKey) {
    response.status(500).json({
      success: false,
      error: 'AI service is not configured. Please contact the administrator.',
    })
    return
  }

  if (!model) {
    response.status(500).json({
      success: false,
      error: 'AI model is not configured. Please contact the administrator.',
    })
    return
  }

  // Parse and validate request body
  let body: unknown
  try {
    body = request.body
  } catch {
    response.status(400).json({ success: false, error: 'Invalid JSON payload.' })
    return
  }

  if (!body || typeof body !== 'object') {
    response.status(400).json({ success: false, error: 'Request body must be a JSON object.' })
    return
  }

  const { question, scenario } = body as { question?: unknown; scenario?: unknown }

  // Validate question
  if (!question || typeof question !== 'string') {
    response.status(400).json({ success: false, error: 'Question is required and must be a string.' })
    return
  }

  const trimmedQuestion = question.trim()
  if (trimmedQuestion.length === 0) {
    response.status(400).json({ success: false, error: 'Question cannot be empty.' })
    return
  }

  if (trimmedQuestion.length > 1000) {
    response.status(400).json({ success: false, error: 'Question is too long. Maximum 1000 characters.' })
    return
  }

  // Validate scenario object
  if (!scenario || typeof scenario !== 'object') {
    response.status(400).json({ success: false, error: 'Scenario context is required.' })
    return
  }

  const scenarioObj = scenario as Record<string, unknown>
  const requiredFields = [
    'currency', 'courseDurationYears', 'totalEducationCost', 'studentContribution',
    'loanPrincipal', 'annualInterestRate', 'tenureYears', 'monthlyEmi',
    'totalInterest', 'totalRepayment', 'expectedMonthlyIncome',
    'moratoriumMonths', 'moratoriumTreatment', 'comparisonOptions'
  ]

  for (const field of requiredFields) {
    if (!(field in scenarioObj)) {
      response.status(400).json({ success: false, error: `Scenario missing required field: ${field}` })
      return
    }
  }

  // Prepare OpenRouter request
  const openRouterPayload = {
    model: process.env.OPENROUTER_MODEL,
    messages: [
      { role: 'system', content: `You are EduCost AI, an education finance explainer. Explain the student's education-cost and loan scenario in clear, neutral language.

Rules:
1. All numbers are estimates from user inputs — not verified facts.
2. Do not invent fees, rates, policies, scholarships, salaries, or outcomes.
3. Do not recalculate or replace the supplied calculated figures.
4. Explain assumptions and identify missing information.
5. Explain repayment burden in plain language.
6. If expected income is missing, state that affordability vs income cannot be assessed.
8. No guaranteed affordability verdicts.
9. Suggest practical verification questions for the institution/lender.
10. Be concise, structured, and student-friendly.
11. Stay on topic: education costs and financing only.
12. The annual interest rate is provided; do NOT assume fixed vs floating unless explicitly stated.` },
      { role: 'user', content: `Question: ${trimmedQuestion}\n\nScenario: ${JSON.stringify(scenario)}` },
    ],
    max_tokens: 1200,
    temperature: 0.3,
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)

  try {
    const response_fetch = await fetchWithRetry(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': appUrl,
          'X-Title': 'EduCost AI',
        },
        body: JSON.stringify(openRouterPayload),
        signal: controller.signal,
      },
      MAX_RETRIES,
      MAX_TOTAL_DURATION_MS
    )

    clearTimeout(timeoutId)

    if (!response_fetch.ok) {
      await response_fetch.text().catch(() => {})
      let errorMessage = 'The AI service returned an error.'
      let isTransient = false

      if (response_fetch.status === 401 || response_fetch.status === 403) {
        errorMessage = 'Invalid API key. Please check your OpenRouter configuration.'
      } else if (response_fetch.status === 429) {
        errorMessage = 'Rate limit exceeded. Please try again later.'
        isTransient = true
      } else if (response_fetch.status >= 500) {
        errorMessage = 'The AI service is temporarily unavailable. Please try again later.'
        isTransient = true
      }

      response.status(502).json({
        success: false,
        error: errorMessage,
        retryable: isTransient,
      })
      return
    }

    const data = await response_fetch.json() as {
      choices?: Array<{
        message?: { content?: string }
        finish_reason?: string
      }>
    }

    const choice = data.choices?.[0]
    const answer = choice?.message?.content?.trim()
    const finishReason = choice?.finish_reason

    if (!answer) {
      response.status(502).json({
        success: false,
        error: 'The AI service returned an empty response. Please try again.',
        retryable: true,
      })
      return
    }

    // Detect truncated/incomplete responses
    if (finishReason === 'length') {
      response.status(502).json({
        success: false,
        error: 'The AI response was truncated due to length limits. Please try a more specific question or contact the administrator.',
        retryable: false,
      })
      return
    }

    // Detect other problematic finish reasons
    if (finishReason && finishReason !== 'stop') {
      response.status(502).json({
        success: false,
        error: `The AI response was incomplete (${finishReason}). Please try again or rephrase your question.`,
        retryable: finishReason !== 'content_filter',
      })
      return
    }

    response.status(200).json({
      success: true,
      answer,
    })
  } catch (error) {
    clearTimeout(timeoutId)
    
    if (error instanceof Error && error.name === 'AbortError') {
      // Check if this was our deadline exceeded
      if ((error as Error & { deadlineExceeded?: boolean }).deadlineExceeded) {
        response.status(504).json({
          success: false,
          error: 'The AI service timed out due to total execution deadline. Please try again.',
          retryable: true,
        })
        return
      }
      response.status(504).json({
        success: false,
        error: 'The AI service timed out. Please try again.',
        retryable: true,
      })
      return
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      response.status(502).json({
        success: false,
        error: 'Network error connecting to AI service. Please check your connection and try again.',
        retryable: true,
      })
      return
    }

    console.error('OpenRouter API error:', error)
    response.status(500).json({
      success: false,
      error: 'An unexpected error occurred. Please try again.',
      retryable: false,
    })
  }
}