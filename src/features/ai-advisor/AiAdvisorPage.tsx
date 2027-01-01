import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useScenario } from '../../state/scenarioContext'
import { formatINR } from '../../lib/currency'
import { formatDuration, formatMonths } from '../../lib/format'
import { evaluateScenarioLoan } from '../../lib/calculations/loan'
import { validateEducationCostInputs } from '../../lib/validation'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { calculateLoan } from '../../lib/calculations/loan'
import { calculateRequiredLoanPrincipal } from '../../lib/calculations/loan'
import { generateAdvisorInsights } from '../../lib/advisor/rules'
import { classifyIntentWithContext, extractConversationContext } from '../../lib/advisor/intent'
import {
  buildMissingCostsResponse,
  buildEducationAffordabilityResponse,
  buildEMIExplanationResponse,
  buildEMIReductionResponse,
  buildInterestAnalysisResponse,
  buildLoanRepaymentResponse,
  buildStudentContributionResponse,
  buildScholarshipGuidanceResponse,
  buildUniversityComparisonResponse,
  buildFinancialRiskResponse,
  buildTaxBenefitsResponse,
  buildLoanInsuranceResponse,
  buildFallbackResponse,
} from '../../lib/advisor/responses'
import type { AdvisorMessage } from '../../types/finance'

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
    addAdvisorMessage,
  } = useScenario()

  // Ref to always access latest messages for retry handlers
  const messagesRef = useRef<AdvisorMessage[]>(advisorMessages)

  // Keep ref updated without accessing during render
  useEffect(() => {
    messagesRef.current = advisorMessages
  }, [advisorMessages])

  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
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
        const loanInputs = {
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

  // Build a human-readable response from advisor insights
  function buildAdvisorResponse(result: { insights: any[]; summary: string }): string {
    if (!result.insights || result.insights.length === 0) {
      return 'I\'ve analyzed your scenario but don\'t have specific insights at this time. Please try asking a more specific question about your education costs, loan, or university options.'
    }

    const sections: string[] = []
    
    // Group insights by category for better organization
    const categories = [
      { key: 'affordability', label: '💰 Affordability' },
      { key: 'emi-burden', label: '💳 EMI Burden' },
      { key: 'interest-burden', label: '💸 Interest Burden' },
      { key: 'loan-ratio', label: '📊 Loan Ratio' },
      { key: 'comparison', label: '🏫 University Comparison' },
      { key: 'risk', label: '⚠️ Risk Warnings' },
      { key: 'recommendation', label: '💡 Recommendations' },
    ]

    for (const { key, label } of categories) {
      const categoryInsights = result.insights.filter(i => i.category === key)
      if (categoryInsights.length > 0) {
        const lines = categoryInsights.map(insight => {
          let icon = '•'
          if (insight.severity === 'concern') icon = '🔴'
          else if (insight.severity === 'warning') icon = '🟡'
          else icon = '🔵'
          
          let text = `${icon} ${insight.title}: ${insight.description}`
          if (insight.actionable && insight.suggestedAction) {
            text += `\n   💡 ${insight.suggestedAction}`
          }
          return text
        })
        sections.push(`${label}\n${lines.join('\n')}`)
      }
    }

    // Add summary if available
    if (result.summary) {
      sections.push(`\n📋 Summary: ${result.summary}`)
    }

    return sections.join('\n\n')
  }

  function sendQuestion(question?: string) {
    const q = (question ?? inputValue).trim()
    if (!q || isLoading) return

    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user' as const,
      content: q,
      createdAt: Date.now(),
    }

    setInputValue('')
    setIsLoading(true)

    addAdvisorMessage(userMessage)

    // Simulate brief processing delay for UX
    setTimeout(() => {
      try {
        // Extract conversation context from existing messages
        const context = extractConversationContext(advisorMessages)
        
        // Classify the user's question with conversation context
        const intentResult = classifyIntentWithContext(q, context)
        const intent = intentResult.intent

        // Build advisor scenario for the rules engine
        const advisorScenario = {
          institutionName: scenario.institutionName,
          courseName: scenario.courseName,
          durationYears: scenario.durationYears,
          expenses: scenario.expenses,
          studentContribution: scenario.studentContribution ?? 0,
          expectedMonthlyIncome: scenario.expectedMonthlyIncome ?? null,
          loan: {
            principal: scenario.loan.principal,
            annualInterestRate: scenario.loan.annualInterestRate,
            tenureYears: scenario.loan.tenureYears,
            moratoriumMonths: scenario.loan.moratoriumMonths,
            moratoriumTreatment: scenario.loan.moratoriumTreatment,
          },
        }

        // Generate full insights for context
        const fullResult = generateAdvisorInsights(advisorScenario, comparisonOptions)
        
        // Generate intent-specific response
        let advisorResponse: string
        
        switch (intent) {
          case 'MISSING_COSTS':
            advisorResponse = buildMissingCostsResponse(scenario)
            break
          case 'EDUCATION_AFFORDABILITY':
            advisorResponse = buildEducationAffordabilityResponse(
              {
                institutionName: scenario.institutionName,
                courseName: scenario.courseName,
                durationYears: scenario.durationYears,
                expenses: scenario.expenses,
                studentContribution: scenario.studentContribution ?? 0,
                expectedMonthlyIncome: scenario.expectedMonthlyIncome ?? 0,
                loan: {
                  principal: scenario.loan.principal,
                  annualInterestRate: scenario.loan.annualInterestRate,
                  tenureYears: scenario.loan.tenureYears,
                  moratoriumMonths: scenario.loan.moratoriumMonths,
                  moratoriumTreatment: scenario.loan.moratoriumTreatment,
                },
              },
              totalEducationCost,
              scenario.studentContribution ?? 0,
              loanSummary?.principal ?? 0
            )
            break
          case 'EMI_EXPLANATION':
            advisorResponse = buildEMIExplanationResponse(
              scenario,
              loanSummary?.monthlyEmi ?? 0,
              loanSummary?.totalInterest ?? 0,
              loanSummary?.totalRepayment ?? 0,
              loanSummary?.principal ?? 0,
              Math.round(scenario.loan.tenureYears * 12),
              scenario.loan.annualInterestRate
            )
            break
          case 'EMI_REDUCTION':
            advisorResponse = buildEMIReductionResponse(scenario, loanSummary?.monthlyEmi ?? 0, loanSummary!)
            break
          case 'INTEREST_ANALYSIS':
            advisorResponse = buildInterestAnalysisResponse(
              loanSummary?.totalInterest ?? 0,
              loanSummary?.principal ?? 0,
              loanSummary?.totalRepayment ?? 0
            )
            break
          case 'LOAN_REPAYMENT':
            advisorResponse = buildLoanRepaymentResponse(
              scenario,
              loanSummary,
              loanSummary?.monthlyEmi ?? 0,
              loanSummary?.totalInterest ?? 0,
              loanSummary?.totalRepayment ?? 0
            )
            break
          case 'STUDENT_CONTRIBUTION':
            advisorResponse = buildStudentContributionResponse(
              scenario,
              totalEducationCost,
              scenario.studentContribution ?? 0
            )
            break
          case 'SCHOLARSHIP_GUIDANCE':
            advisorResponse = buildScholarshipGuidanceResponse()
            break
          case 'UNIVERSITY_COMPARISON':
            advisorResponse = buildUniversityComparisonResponse(
              comparisonOptionsWithLoan,
              scenario
            )
            break
          case 'FINANCIAL_RISK':
            advisorResponse = buildFinancialRiskResponse(scenario, fullResult.insights)
            break
          case 'TAX_BENEFITS':
            advisorResponse = buildTaxBenefitsResponse()
            break
          case 'LOAN_INSURANCE':
            advisorResponse = buildLoanInsuranceResponse(loanSummary?.principal ?? 0)
            break
          case 'GENERAL_FINANCIAL_SUMMARY':
            advisorResponse = buildAdvisorResponse({
              insights: fullResult.insights,
              summary: fullResult.summary
            })
            break
          default:
            advisorResponse = buildFallbackResponse()
        }

        const advisorMessage = {
          id: crypto.randomUUID(),
          role: 'assistant' as const,
          content: advisorResponse,
          createdAt: Date.now(),
        }
        
        addAdvisorMessage(advisorMessage)
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to generate response'
        const errorMessageContent = `Error: ${errorMessage}\n\nPlease try again or rephrase your question.`
        
        const errorMessageObj = {
          id: crypto.randomUUID(),
          role: 'assistant' as const,
          content: errorMessageContent,
          createdAt: Date.now(),
        }
        addAdvisorMessage(errorMessageObj)
      } finally {
        setIsLoading(false)
      }
    }, 300)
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
            explains your calculated figures using deterministic rules.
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
              All figures are estimates from your inputs using deterministic calculators.
              The advisor explains these figures using rule-based analysis; it does not recalculate them.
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
                  <strong>Rule-based educational explanation.</strong> Verify loan terms with the
                  lender. The advisor does not calculate authoritative totals, verify fees or lender
                  terms, or claim that a loan is affordable.
                </p>
                <p>
                  All figures are estimates from your inputs using deterministic calculators.
                  The advisor explains these figures using rule-based analysis; it does not recalculate them.
                </p>
                <p>
                  The advisor does not invent fees, interest rates, lender policies, scholarships,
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
                All analysis is performed client-side using deterministic rules. No external API is called.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}