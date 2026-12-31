import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useScenario } from '../../state/scenarioContext'
import { formatINR } from '../../lib/currency'
import { formatDuration, formatMonths } from '../../lib/format'
import { evaluateScenarioLoan } from '../../lib/calculations/loan'
import { calculateLoan } from '../../lib/calculations/loan'
import { validateEducationCostInputs } from '../../lib/validation'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { calculateRequiredLoanPrincipal } from '../../lib/calculations/loan'
import type { AdvisorMessage } from '../../types/finance'
import type { LoanCalculationInputs } from '../../types/finance'

const SUGGESTED_QUESTIONS = [
  'What costs am I missing?',
  'Explain my repayment burden.',
  'How does my loan compare to my income?',
  'What happens if interest rates rise?',
  'Should I increase my contribution?',
  'How do my university options compare?',
] as const

export function AiAdvisorPage() {
  const {
    scenario,
    comparisonOptions,
    advisorMessages,
    setAdvisorMessages,
  } = useScenario()

  // Ref to always access latest messages for retry handlers
  const messagesRef = useRef<AdvisorMessage[]>(advisorMessages)

  // Keep ref updated without accessing during render
  useEffect(() => {
    messagesRef.current = advisorMessages
  }, [advisorMessages])

  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showDisclaimer] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const evaluation = evaluateScenarioLoan(scenario)
  const loanSummary = evaluation.summary
  const costErrors = validateEducationCostInputs(scenario.durationYears, scenario.expenses)
  const hasCostErrors = costErrors && Object.values(costErrors).some(v => v !== null)
  const costBreakdown = hasCostErrors ? null : calculateEducationCost(scenario.durationYears, scenario.expenses)
  const totalEducationCost = costBreakdown?.totalEducationCost ?? 0
  const studentContribution = scenario.studentContribution ?? 0
  const loanPrincipal = loanSummary?.principal ?? 0
  const monthlyEmi = loanSummary?.monthlyEmi ?? 0
  const totalRepayment = loanSummary?.totalRepayment ?? 0
  const expectedMonthlyIncome = scenario.expectedMonthlyIncome ?? null

  // Compute verified loan figures for comparison options using deterministic engine
  const comparisonOptionsWithLoan = useMemo(() => {
    return comparisonOptions.map(opt => {
      const costBreakdown = calculateEducationCost(opt.durationYears, opt.expenses)
      const totalCost = costBreakdown?.totalEducationCost ?? 0
      // Use the active scenario's student contribution for comparison loan calculation
      const loanRequirement = calculateRequiredLoanPrincipal(totalCost, studentContribution)
      
      let loanDetails = null
      if (loanRequirement > 0) {
        const loanInputs: LoanCalculationInputs = {
          principal: loanRequirement,
          annualInterestRate: scenario.loan.annualInterestRate,
          tenureYears: scenario.loan.tenureYears,
          moratoriumMonths: scenario.loan.moratoriumMonths,
          moratoriumTreatment: scenario.loan.moratoriumTreatment,
        }
        const loanSummary = calculateLoan(loanInputs)
        loanDetails = {
          loanPrincipal: loanSummary.principal,
          monthlyEmi: loanSummary.monthlyEmi,
          totalInterest: loanSummary.totalInterest,
          totalRepayment: loanSummary.totalRepayment,
        }
      }
      return {
        id: opt.id,
        institutionName: opt.institutionName,
        courseName: opt.courseName,
        durationYears: opt.durationYears,
        totalEducationCost: totalCost,
        loanRequirement,
        loanDetails,
      }
    })
  }, [comparisonOptions, studentContribution, scenario.loan])

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [advisorMessages, scrollToBottom])

  function formatScenarioSummary(): string {
    const lines: string[] = []
    lines.push(`Course Duration: ${formatDuration(scenario.durationYears)}`)
    lines.push(`Total Education Cost: ${formatINR(totalEducationCost)}`)
    lines.push(`Student Contribution: ${formatINR(studentContribution)}`)
    lines.push(`Loan Principal: ${formatINR(loanPrincipal)}`)
    lines.push(`Annual Interest Rate: ${scenario.loan.annualInterestRate}%`)
    lines.push(`Tenure: ${formatDuration(scenario.loan.tenureYears)} (${formatMonths(Math.round(scenario.loan.tenureYears * 12))})`)
    lines.push(`Monthly EMI: ${formatINR(monthlyEmi)}`)
    lines.push(`Total Interest: ${formatINR(totalRepayment - loanPrincipal)}`)
    lines.push(`Total Repayment: ${formatINR(totalRepayment)}`)

    if (expectedMonthlyIncome !== null && expectedMonthlyIncome > 0) {
      const ratio = ((monthlyEmi / expectedMonthlyIncome) * 100).toFixed(1)
      lines.push(`Expected Monthly Income: ${formatINR(expectedMonthlyIncome)}`)
      lines.push(`EMI-to-Income Ratio: ${ratio}%`)
    } else {
      lines.push('Expected Monthly Income: Not provided')
    }

    if (scenario.loan.moratoriumMonths > 0) {
      lines.push(`Moratorium: ${scenario.loan.moratoriumMonths} months (${scenario.loan.moratoriumTreatment})`)
    }

    return lines.join('\n')
  }

  async function sendQuestion(question?: string) {
    const q = (question ?? inputValue).trim()
    if (!q || isLoading) return

    const userMessage: AdvisorMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: q,
      createdAt: Date.now(),
    }

    setInputValue('')
    setIsLoading(true)
    setError(null)

    const tempMessages = [...advisorMessages, userMessage]
    setAdvisorMessages(tempMessages)

    // Client-side timeout: 27s > server total deadline (25s) > server per-attempt (20s)
    // Allows server to complete retries and return structured error before frontend aborts
    const controller = new AbortController()
    const clientTimeoutId = setTimeout(() => controller.abort(), 27000)

    try {
      // Build scenario context with verified loan figures for comparison options
      const scenarioContext = {
        currency: 'INR',
        courseDurationYears: scenario.durationYears,
        totalEducationCost: scenario.durationYears > 0 ? calculateEducationCost(scenario.durationYears, scenario.expenses)?.totalEducationCost ?? 0 : 0,
        studentContribution: scenario.studentContribution ?? 0,
        loanPrincipal: loanPrincipal,
        annualInterestRate: scenario.loan.annualInterestRate,
        tenureYears: scenario.loan.tenureYears,
        monthlyEmi: loanSummary?.monthlyEmi ?? 0,
        totalInterest: loanSummary?.totalInterest ?? 0,
        totalRepayment: loanSummary?.totalRepayment ?? 0,
        expectedMonthlyIncome: scenario.expectedMonthlyIncome ?? null,
        moratoriumMonths: scenario.loan.moratoriumMonths,
        moratoriumTreatment: scenario.loan.moratoriumTreatment,
        comparisonOptions: comparisonOptionsWithLoan.map(opt => ({
          id: opt.id,
          institutionName: opt.institutionName,
          courseName: opt.courseName,
          durationYears: opt.durationYears,
          totalEducationCost: opt.totalEducationCost,
          loanRequirement: opt.loanRequirement,
          loanDetails: opt.loanDetails,
        })),
      }

      const response = await fetch('/api/financial-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, scenario: scenarioContext }),
        signal: controller.signal,
      })

      clearTimeout(clientTimeoutId)

      const data = await response.json()

      if (!data.success) {
        // Server returned structured error - check if retryable
        const error = new Error(data.error || 'AI service error')
        // Attach retryable flag to error for UI handling
        ;(error as Error & { retryable?: boolean }).retryable = data.retryable ?? false
        throw error
      }

      const aiMessage: AdvisorMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.answer,
        createdAt: Date.now(),
      }

      setAdvisorMessages([...tempMessages, aiMessage])
    } catch (err) {
      clearTimeout(clientTimeoutId)
      
      let errorMessage = 'Failed to get AI response'
      let retryable = false

      if (err instanceof Error) {
        errorMessage = err.message
        retryable = (err as Error & { retryable?: boolean }).retryable ?? false
      }

      // Handle AbortError (timeout) specifically
      if (err instanceof Error && err.name === 'AbortError') {
        errorMessage = 'The AI service timed out. Please try again.'
        retryable = true
      }

      setError(errorMessage)

      const retryMessage: AdvisorMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Error: ${errorMessage}\n\n${retryable ? 'Tap "Retry" to try again.' : 'This error is not retryable. Please rephrase your question or contact support.'}`,
        createdAt: Date.now(),
        isRetry: retryable,
      }

      setAdvisorMessages([...tempMessages, retryMessage])
    } finally {
      setIsLoading(false)
    }
  }

  function handleSuggestedQuestion(q: string) {
    sendQuestion(q)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    sendQuestion()
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendQuestion()
    }
  }

  const hasData = totalEducationCost > 0 || comparisonOptions.length > 0 || loanPrincipal > 0

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            Module 04 · AI advisor
          </p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            AI Financial Advisor
          </h1>
          <p className="mt-3 text-base leading-7 text-ink-muted">
            Ask plain-language questions about your education-finance scenario. The advisor
            explains your calculated figures through a secure server endpoint.
          </p>
        </div>
      </header>

      {!hasData ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm leading-6 text-amber-900 sm:px-5"
        >
          <svg
            viewBox="0 0 24 24"
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 7.5h.01" />
          </svg>
          <div>
            <p className="text-sm font-semibold text-amber-900">
              No scenario data yet
            </p>
            <p className="mt-0.5 text-sm leading-6 text-amber-900/80">
              Enter your education costs and loan details first, or load the sample scenario,
              then return here to ask questions.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <section
            aria-labelledby="scenario-summary-heading"
            className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6"
          >
            <h2 id="scenario-summary-heading" className="text-base font-semibold text-ink">
              Current scenario summary
            </h2>
            <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-line bg-surface-subtle p-4 text-sm font-mono text-ink overflow-x-auto">
              {formatScenarioSummary()}
            </pre>
            <p className="mt-3 text-xs leading-5 text-ink-muted">
              All figures are estimates from your inputs. The AI will reference these figures
              but will not recalculate them.
            </p>
          </section>

          <section
            aria-labelledby="chat-heading"
            className="flex flex-col rounded-2xl border border-line bg-surface shadow-card"
          >
            <div className="border-b border-line/80 px-5 py-4 sm:px-6">
              <h2 id="chat-heading" className="text-base font-semibold text-ink">
                Chat with AI Advisor
              </h2>
            </div>

            <div
              className="flex-1 min-h-[300px] max-h-[500px] overflow-y-auto px-5 py-4 space-y-4 sm:px-6"
              role="log"
              aria-live="polite"
              aria-atomic="false"
            >
              {advisorMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center text-ink-muted py-10">
                  <svg
                    viewBox="0 0 24 24"
                    className="mx-auto h-12 w-12 text-ink-muted/30"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  <p className="mt-4 text-sm leading-6 text-ink-muted">
                    Ask a question about your education costs, loan, or university comparison.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {SUGGESTED_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => handleSuggestedQuestion(q)}
                        disabled={isLoading}
                        className="rounded-xl border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-50"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {advisorMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      <div
                        className={`flex shrink-0 w-8 h-8 items-center justify-center rounded-full ${
                          msg.role === 'user'
                            ? 'bg-brand text-white'
                            : 'bg-brand-soft text-brand-strong'
                        }`}
                        aria-hidden="true"
                      >
                        {msg.role === 'user' ? (
                          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <path d="M12 16v-4" />
                            <path d="M12 8h.01" />
                          </svg>
                        )}
                      </div>
                      <div
                        className={`flex-1 min-w-0 rounded-2xl px-4 py-3 ${
                          msg.role === 'user'
                            ? 'bg-brand text-white'
                            : 'bg-brand-soft text-ink'
                        }`}
                      >
                        <div className="whitespace-pre-wrap text-sm leading-6">
                          {msg.content}
                        </div>
                        {msg.isRetry && (
                          <button
                            type="button"
                            onClick={() => {
                              const lastUserMsg = [...messagesRef.current].reverse().find(m => m.role === 'user')
                              if (lastUserMsg) sendQuestion(lastUserMsg.content)
                            }}
                            disabled={isLoading}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-brand bg-brand-soft px-3 py-1.5 text-xs font-medium text-brand transition-colors hover:bg-brand/10 disabled:opacity-50"
                          >
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M23 4v6h-6" />
                              <path d="M1 20v-6h6" />
                              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" />
                            </svg>
                            Retry
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {error && (
              <div className="border-t border-amber-200 bg-amber-50 px-5 py-3 sm:px-6">
                <div className="flex items-start gap-3 text-sm leading-6 text-amber-900">
                  <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 8v4M12 16h.01" />
                  </svg>
                  <div className="flex-1 min-w-0">
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const lastUserMsg = [...messagesRef.current].reverse().find(m => m.role === 'user')
                      if (lastUserMsg) sendQuestion(lastUserMsg.content)
                    }}
                    disabled={isLoading}
                    className="shrink-0 ml-2 inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-200 disabled:opacity-50"
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M23 4v6h-6" />
                      <path d="M1 20v-6h6" />
                      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" />
                    </svg>
                    Retry
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="border-t border-line/80 p-5 sm:p-6">
              <div className="flex gap-3">
                <textarea
                  ref={inputRef}
                  id="ai-question-input"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask a question about your education costs, loan, or university comparison..."
                  disabled={isLoading}
                  rows={3}
                  className="flex-1 min-w-0 rounded-xl border border-line bg-surface px-4 py-3 text-sm leading-6 text-ink placeholder:text-ink-muted/50 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-50 disabled:cursor-not-allowed resize-none"
                  aria-label="Your question for the AI advisor"
                  aria-describedby="ai-question-hint"
                  maxLength={1000}
                />
                <button
                  type="submit"
                  disabled={isLoading || !inputValue.trim()}
                  className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-strong disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                        <path d="M12 2a10 10 0 0 1 10 10" strokeOpacity="1" />
                      </svg>
                      <span>Thinking…</span>
                    </>
                  ) : (
                    'Send'
                  )}
                </button>
              </div>
              <p id="ai-question-hint" className="mt-2 text-xs leading-5 text-ink-muted">
                Maximum 1000 characters. Press Enter to send, Shift+Enter for new line.
              </p>
            </form>
          </section>

          {showDisclaimer && (
            <details className="group rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
              <summary className="flex items-center gap-3 cursor-pointer list-none">
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5 shrink-0 text-brand transition-transform group-open:rotate-90"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
                <span className="text-sm font-semibold text-ink">AI limitations & disclaimer</span>
              </summary>
              <div className="mt-4 space-y-2 text-sm leading-6 text-ink-muted">
                <p>
                  <strong>AI-generated educational explanation.</strong> Verify loan terms with the
                  lender. The AI does not calculate authoritative totals, verify fees or lender
                  terms, or claim that a loan is affordable.
                </p>
                <p>
                  All figures are estimates from your inputs using deterministic calculators.
                  The AI explains these figures; it does not recalculate them.
                </p>
                <p>
                  The AI does not invent fees, interest rates, lender policies, scholarships,
                  salaries or job outcomes. It does not give guaranteed affordability verdicts.
                </p>
                <p>
                  For actual loan terms, contact banks or financial institutions directly.
                </p>
              </div>
            </details>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 shadow-card">
            <div className="flex items-center gap-3 text-sm leading-6 text-ink-muted">
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 8v4M12 16h.01" />
              </svg>
              <span>
                Your API key stays on the server. Questions and scenario data are sent to
                OpenRouter only when you submit.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}