import { useMemo } from 'react'
import { useScenario } from '../../state/scenarioContext'
import { assessFinancialRisk } from '../../lib/calculations/risk'
import { evaluateScenarioLoan } from '../../lib/calculations/loan'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { formatINR } from '../../lib/currency'
import { formatDuration, formatMonths } from '../../lib/format'
import { validateEducationCostInputs } from '../../lib/validation'
import { MORATORIUM_SIMPLE_INTEREST_DISCLOSURE } from '../../lib/calculations/loan'
import { MetricCard } from '../../components/MetricCard'
import { SampleBadge } from '../../components/SampleBadge'
import { ResetDemoButton } from '../../components/ResetDemoButton'

interface EMIToIncomeRatioContentProps {
  expectedMonthlyIncome: number | null | undefined
  loanSummary: {
    monthlyEmi: number
    totalInterest: number
    totalRepayment: number
    principal: number
    moratoriumInterest: number
    moratoriumMonths: number
    moratoriumTreatment: 'none' | 'simple-interest-estimate'
    tenureMonths: number
    tenureYears: number
    annualInterestRate: number
  } | null
  formatINR: (value: number) => string
}

function EMIToIncomeRatioContent({
  expectedMonthlyIncome,
  loanSummary,
  formatINR,
}: EMIToIncomeRatioContentProps) {
  if (expectedMonthlyIncome !== null && expectedMonthlyIncome !== undefined && expectedMonthlyIncome > 0) {
    if (loanSummary) {
      return (
        <div className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <MetricCard label="Expected monthly income" value={formatINR(expectedMonthlyIncome)} />
            <MetricCard label="Monthly EMI" value={formatINR(loanSummary.monthlyEmi)} />
          </div>
          <div className="mt-4 rounded-xl border border-brand/20 bg-brand-soft px-4 py-3">
            <p className="text-sm font-semibold text-brand-strong">EMI-to-income ratio</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-brand-strong">
              {((loanSummary.monthlyEmi / expectedMonthlyIncome) * 100).toFixed(1)}%
            </p>
            <p className="mt-1 text-sm leading-6 text-brand-strong/80">
              Your monthly EMI is {((loanSummary.monthlyEmi / expectedMonthlyIncome) * 100).toFixed(1)}% of your expected monthly income.
            </p>
          </div>
          <p className="mt-3 text-xs leading-5 text-ink-muted">
            This ratio is indicative only — not a lending eligibility decision. Lenders use their own criteria including existing debts and credit history.
          </p>
        </div>
      );
    }
    return (
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        Expected monthly income is not provided.
        <button
          type="button"
          onClick={() => window.location.hash = '#/loan-calculator'}
          className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 transition-colors hover:bg-amber-100"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.5 7 9 4.2-1.5 7-4.8 7-9V6l-7-2.5Z" />
            <path d="m9.2 12.2 1.9 1.9 3.8-4" />
          </svg>
          Add expected income in the Loan Calculator
        </button>
        to calculate your EMI-to-income ratio.
      </div>
    );
  }
  return null;
}

const RISK_LABELS = {
  low: { label: 'Low risk', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  moderate: { label: 'Moderate risk', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  high: { label: 'High risk', color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
} as const

const SEVERITY_STYLES = {
  info: { label: 'Info', color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', iconColor: 'text-blue-500' },
  warning: { label: 'Review', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', iconColor: 'text-amber-500' },
  concern: { label: 'Attention needed', color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', iconColor: 'text-red-500' },
} as const

const OBSERVATION_ICONS = {
  info: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </svg>
  ),
  warning: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5 21 19H3L12 3.5Z" />
      <path d="M12 9.5v4.5M12 16.8h.01" />
    </svg>
  ),
  concern: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </svg>
  ),
} as const

function RiskBadge({ severity }: { severity: 'info' | 'warning' | 'concern' }) {
  const style = SEVERITY_STYLES[severity]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${style.border} ${style.bg} ${style.color}`}>
      <span className={style.iconColor} aria-hidden="true">
        {OBSERVATION_ICONS[severity]}
      </span>
      {style.label}
    </span>
  )
}

function RiskObservationCard({ observation }: { observation: { label: string; explanation: string; severity: 'info' | 'warning' | 'concern'; value?: number } }) {
  return (
    <div className="rounded-xl border bg-surface p-4 shadow-card">
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          {OBSERVATION_ICONS[observation.severity]}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-ink">{observation.label}</h4>
            <RiskBadge severity={observation.severity} />
          </div>
          <p className="mt-1.5 text-sm leading-6 text-ink-muted">{observation.explanation}</p>
        </div>
      </div>
    </div>
  )
}

function SectionHeading({ title, description, icon }: { title: string; description: string; icon: React.ReactNode }) {
  return (
    <div className="flex gap-3.5 border-b border-line/80 px-5 py-4 sm:px-6">
      <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="mt-0.5 text-sm leading-6 text-ink-muted">{description}</p>
      </div>
    </div>
  )
}

function CostBreakdownRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5 border-b border-line/70 last:border-0">
      <dt className="min-w-0">
        <span className="block text-sm text-ink">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-5 text-ink-muted">{hint}</span>}
      </dt>
      <dd className="min-w-0 max-w-[55%] shrink-0 break-words text-right text-sm font-medium tabular-nums text-ink">{value}</dd>
    </div>
  )
}

export function FinancialReportPage() {
  const { scenario, comparisonOptions } = useScenario()

  // Calculate all derived values
  const errors = validateEducationCostInputs(scenario.durationYears, scenario.expenses)
  const hasCostErrors = errors && Object.values(errors).some(v => v !== null)
  const breakdown = hasCostErrors ? null : calculateEducationCost(scenario.durationYears, scenario.expenses)
  const evaluation = evaluateScenarioLoan(scenario)
  const loanSummary = evaluation.summary
  const isSample = scenario.dataSource === 'sample'

  // Risk assessment
  const riskAssessment = useMemo(
    () => assessFinancialRisk(scenario, comparisonOptions),
    [scenario, comparisonOptions]
  )

  const overallRiskStyle = RISK_LABELS[riskAssessment.overallRisk]

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            Module 05 · Financial risk report
          </p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Financial Risk Report
          </h1>
          <p className="mt-3 text-base leading-7 text-ink-muted">
            A transparent, rules-based assessment of your education finance scenario.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSample && <SampleBadge />}
          <ResetDemoButton />
        </div>
      </header>

      {/* Overall Risk Classification */}
      <section
        aria-labelledby="overall-risk-heading"
        className={`rounded-2xl border ${overallRiskStyle.border} ${overallRiskStyle.bg} p-5 shadow-card sm:p-6`}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
              Overall risk classification
            </p>
            <div className="mt-1 flex items-center gap-3">
              <h2
                id="overall-risk-heading"
                className={`text-2xl font-semibold tracking-tight ${overallRiskStyle.color} lg:text-3xl`}
              >
                {RISK_LABELS[riskAssessment.overallRisk].label}
              </h2>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${RISK_LABELS[riskAssessment.overallRisk].border} ${RISK_LABELS[riskAssessment.overallRisk].bg} ${RISK_LABELS[riskAssessment.overallRisk].color}`}>
                {riskAssessment.observations.filter(o => o.severity === 'concern').length > 0 && 'Concerns present'}
                {riskAssessment.observations.filter(o => o.severity === 'concern').length === 0 && riskAssessment.observations.filter(o => o.severity === 'warning').length > 0 && 'Some concerns'}
                {riskAssessment.observations.filter(o => o.severity === 'concern').length === 0 && riskAssessment.observations.filter(o => o.severity === 'warning').length === 0 && 'No significant concerns'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-strong"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9V2h12v7" />
                <path d="M6 18H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-2" />
                <path d="M10 14v4M14 14v4" />
              </svg>
              Print / Save as PDF
            </button>
          </div>
        </div>

        {riskAssessment.hasIncompleteData && (
          <p className="mt-3 text-sm leading-6 text-amber-900">
            <strong>Incomplete data:</strong> {riskAssessment.missingFields.join(', ')} need attention for a complete assessment.
          </p>
        )}
      </section>

      {/* Scenario Summary */}
      <section aria-labelledby="scenario-summary-heading" className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <SectionHeading
          title="Scenario summary"
          description="The inputs used to generate this report."
          icon={
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.5 7 9 4.2-1.5 7-4.8 7-9V6l-7-2.5Z" />
              <path d="m9.2 12.2 1.9 1.9 3.8-4" />
            </svg>
          }
        />
        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="Institution" value={scenario.institutionName || 'Not specified'} />
          <MetricCard label="Course" value={scenario.courseName || 'Not specified'} />
          <MetricCard label="Course duration" value={formatDuration(scenario.durationYears)} />
          <MetricCard label="Student contribution" value={formatINR(scenario.studentContribution)} />
        </div>
      </section>

      {/* Education Cost Breakdown */}
      <section aria-labelledby="cost-breakdown-heading" className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <SectionHeading
          title="Education cost breakdown"
          description="How the total education cost is composed."
          icon={
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="M8 12h12M8 16h12M8 8h12" />
            </svg>
          }
        />
        {breakdown ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3">
              <p className="text-sm font-semibold text-brand-strong">Total estimated education cost</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-brand-strong">
                {formatINR(breakdown.totalEducationCost)}
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <MetricCard label="Annual recurring cost" value={formatINR(breakdown.annualRecurringCost)} hint="Per year, before multiplying by duration" />
              <MetricCard label="Course duration" value={formatDuration(scenario.durationYears)} />
            </div>

            <dl className="mt-4 divide-y divide-line/70 border-y border-line/70">
              <CostBreakdownRow label="Tuition" value={formatINR(breakdown.tuitionTotal)} hint={`₹${breakdown.annualRecurringCost > 0 ? Math.round((breakdown.tuitionTotal / breakdown.recurringTotal) * 100) : 0}% of recurring`} />
              <CostBreakdownRow label="Accommodation" value={formatINR(breakdown.accommodationTotal)} />
              <CostBreakdownRow label="Food & living" value={formatINR(breakdown.foodTotal)} />
              <CostBreakdownRow label="Transportation" value={formatINR(breakdown.transportTotal)} />
              <CostBreakdownRow label="Books & equipment" value={formatINR(breakdown.booksAndEquipmentTotal)} />
              <CostBreakdownRow label="Other / miscellaneous" value={formatINR(breakdown.otherTotal)} />
              <CostBreakdownRow label="Recurring subtotal" value={formatINR(breakdown.recurringTotal)} hint={`${formatDuration(scenario.durationYears)} × annual recurring`} />
              <CostBreakdownRow label="One-time costs" value={formatINR(breakdown.oneTimeCosts)} hint="Added once — not multiplied by duration" />
            </dl>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-brand-soft px-3.5 py-3">
              <p className="text-sm font-semibold text-brand-strong">Total education cost</p>
              <p className="min-w-0 break-words text-right text-base font-semibold tabular-nums text-brand-strong">
                {formatINR(breakdown.totalEducationCost)}
              </p>
            </div>
          </div>
        ) : (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            Your cost estimate is paused because an input needs attention — for example a negative expense or a course duration of zero or less.
            <a href="#/education-cost" className="font-semibold underline underline-offset-2 hover:text-amber-950">
              Fix inputs in the calculator
            </a>
            .
          </div>
        )}
      </section>

      {/* Loan Burden Analysis */}
      <section aria-labelledby="loan-analysis-heading" className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <SectionHeading
          title="Loan burden analysis"
          description="The loan terms and their impact on your finances."
          icon={
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.5 7 9 4.2-1.5 7-4.8 7-9V6l-7-2.5Z" />
              <path d="m9.2 12.2 1.9 1.9 3.8-4" />
            </svg>
          }
        />
        {loanSummary ? (
          <div className="mt-4 space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="Loan principal" value={formatINR(loanSummary.principal)} hint="Amount borrowed" />
              <MetricCard label="Annual interest rate" value={`${loanSummary.annualInterestRate}% p.a.`} hint="Reducing balance" />
              <MetricCard label="Repayment tenure" value={formatDuration(loanSummary.tenureYears)} hint={`${formatMonths(loanSummary.tenureMonths)} monthly payments`} />
              <MetricCard label="Monthly EMI" value={formatINR(loanSummary.monthlyEmi)} tone="brand" hint="Reducing balance" />
            </div>

            <dl className="divide-y divide-line/70 border-y border-line/70">
              <CostBreakdownRow label="Total interest" value={formatINR(loanSummary.totalInterest)} hint="Over the repayment tenure" />
              <CostBreakdownRow label="Total repayment" value={formatINR(loanSummary.totalRepayment)} hint={`${formatINR(loanSummary.monthlyEmi)} × ${loanSummary.tenureMonths} months`} />
              {loanSummary.moratoriumInterest > 0 && (
                <CostBreakdownRow label="Moratorium interest" value={`+ ${formatINR(loanSummary.moratoriumInterest)}`} hint={`${loanSummary.moratoriumMonths} months @ ${loanSummary.annualInterestRate}% simple interest`} />
              )}
            </dl>

            <div className="mt-4 rounded-xl border border-brand/20 bg-brand-soft px-4 py-3">
              <p className="text-sm font-semibold text-brand-strong">Repayment summary</p>
              <dl className="mt-2 grid gap-x-8 gap-y-2 md:grid-cols-3">
                <div>
                  <dt className="text-ink-muted">Repayment duration</dt>
                  <dd className="font-medium tabular-nums text-ink">{formatMonths(loanSummary.tenureMonths)} ({formatDuration(loanSummary.tenureYears)})</dd>
                </div>
                {loanSummary.moratoriumMonths > 0 && (
                  <div>
                    <div>
                      <dt className="text-ink-muted">Moratorium period</dt>
                      <dd className="font-medium tabular-nums text-ink">{formatMonths(loanSummary.moratoriumMonths)} before first EMI</dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Total time to repay</dt>
                      <dd className="font-medium tabular-nums text-ink">{formatMonths(loanSummary.tenureMonths + loanSummary.moratoriumMonths)} including moratorium</dd>
                    </div>
                </div>
                )}
              </dl>
            </div>

            {loanSummary.moratoriumInterest > 0 && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                <p className="text-sm font-semibold text-amber-900">Moratorium assumption</p>
                <p className="mt-1 text-sm leading-6 text-amber-900/90">
                  {loanSummary.moratoriumDisclosure}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            Loan figures are not available because one or more loan inputs need attention.
            <a href="#/loan-calculator" className="font-semibold underline underline-offset-2 hover:text-amber-950">
              Open the Loan Calculator
            </a>
            to fix the inputs.
          </div>
        )}
      </section>

      {/* EMI-to-Income Ratio */}
      <section aria-labelledby="income-ratio-heading" className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <SectionHeading
          title="EMI-to-income ratio"
          description="How the monthly EMI compares to your expected post-graduation income."
          icon={
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.5 7 9 4.2-1.5 7-4.8 7-9V6l-7-2.5Z" />
              <path d="m9.2 12.2 1.9 1.9 3.8-4" />
            </svg>
          }
        />
        <EMIToIncomeRatioContent
          expectedMonthlyIncome={scenario.expectedMonthlyIncome}
          loanSummary={loanSummary}
          formatINR={formatINR}
        />
      </section>

      {/* Risk Observations */}
      <section aria-labelledby="observations-heading" className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <SectionHeading
          title="Risk observations"
          description="Transparent, rule-based observations about your financial scenario."
          icon={
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          }
        />
        <div className="mt-4 space-y-3">
          {riskAssessment.observations.length === 0 ? (
            <p className="text-sm leading-6 text-ink-muted">No risk observations for this scenario.</p>
          ) : (
            riskAssessment.observations.map((obs) => (
              <RiskObservationCard key={`${obs.label}-${obs.severity}`} observation={obs} />
            ))
          )}
        </div>
      </section>

      {/* Assumptions & Limitations */}
      <section aria-labelledby="assumptions-heading" className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <SectionHeading
          title="Assumptions &amp; limitations"
          description="What this report does — and does not — tell you."
          icon={
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 11v5M12 7.5h.01" />
            </svg>
          }
        />
        <dl className="mt-4 space-y-3 text-sm leading-6 text-ink-muted">
          <div>
            <dt className="font-semibold text-ink">Estimates only</dt>
            <dd>All figures are calculated from your inputs using deterministic formulas. They are not verified fee data, lender offers, or financial advice.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">EMI uses reducing-balance formula</dt>
            <dd>EMI = P × r × (1+r)^n ÷ ((1+r)^n − 1), where r = annual rate ÷ 12, n = tenure in months. At 0% interest, EMI = principal ÷ n.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">Moratorium treatment</dt>
            <dd>{MORATORIUM_SIMPLE_INTEREST_DISCLOSURE}</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">No affordability verdict</dt>
            <dd>This report does not determine whether a loan is affordable. It presents transparent observations based on explicit rules.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">Income is optional</dt>
            <dd>EMI-to-income ratio is only calculated when expected monthly income is provided and greater than zero.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">Comparison data</dt>
            <dd>University comparison entries use the same cost engine as the main calculator. Sample data is clearly labelled and not verified.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">Data provenance</dt>
            <dd>Sample data is marked with an amber badge. Editing any field switches the scenario to user-entered provenance.</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}