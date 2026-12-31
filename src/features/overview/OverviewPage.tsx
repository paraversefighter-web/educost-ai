import { MODULE_ITEMS } from '../../app/navigation'
import { MetricCard } from '../../components/MetricCard'
import { NavIcon } from '../../components/NavIcon'
import { SampleBadge } from '../../components/SampleBadge'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { evaluateScenarioLoan, type ScenarioLoanEvaluation } from '../../lib/calculations/loan'
import { formatINR } from '../../lib/currency'
import { formatDuration, formatMonths } from '../../lib/format'
import { hasEducationCostErrors, validateEducationCostInputs } from '../../lib/validation'
import { useScenario } from '../../state/scenarioContext'

const JOURNEY_STEPS = [
  {
    title: 'Estimate the full cost',
    detail: 'Tuition, living costs and one-time expenses over the whole course.',
  },
  {
    title: 'Understand repayment',
    detail: 'Monthly EMI, total interest and total repayment from transparent formulas.',
  },
  {
    title: 'Compare up to three options',
    detail: 'See cost differences using the same calculation engine.',
  },
  {
    title: 'Ask the AI advisor',
    detail: 'Get plain-language explanations of your own scenario.',
  },
  {
    title: 'Print the report',
    detail: 'A transparent summary of figures, assumptions and limitations.',
  },
] as const

interface LoanMetricsProps {
  evaluation: ScenarioLoanEvaluation
}

/** Derived loan metrics for the current scenario — never stored, always recomputed. */
function LoanMetrics({ evaluation }: LoanMetricsProps) {
  const { principal, summary } = evaluation
  const requirement = principal.requiredLoanPrincipal
  const isManual = principal.isManualOverride

  const requirementHint =
    requirement !== null
      ? isManual
        ? 'Cost minus contribution (reference only)'
        : 'Total education cost minus student contribution'
      : principal.contributionError
        ? 'Check student contribution in the Loan Calculator'
        : 'Waiting for valid education cost inputs'

  let emiHint = 'Check the Loan Calculator inputs'
  let interestHint = 'Waiting for valid loan inputs'

  if (summary) {
    if (summary.principal === 0) {
      emiHint = 'No loan principal — no EMI due'
      interestHint = 'No loan, so no interest'
    } else if (isManual) {
      emiHint = `Using manual principal ${formatINR(summary.principal)}`
      interestHint = 'On the manual loan principal'
    } else {
      emiHint = `${formatINR(summary.principal)} at ${summary.annualInterestRate}% for ${formatMonths(summary.tenureMonths)}`
      interestHint = 'Over the repayment tenure'
    }

    if (summary.moratoriumInterest > 0) {
      interestHint = `Includes ${formatINR(summary.moratoriumInterest)} moratorium interest`
    }
  }

  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-3">
      <MetricCard
        label="Estimated loan requirement"
        value={requirement !== null ? formatINR(requirement) : '—'}
        hint={requirementHint}
      />
      <MetricCard
        label="Estimated monthly EMI"
        value={summary ? formatINR(summary.monthlyEmi) : '—'}
        hint={emiHint}
        tone={summary ? 'brand' : 'default'}
      />
      <MetricCard
        label="Total interest"
        value={summary ? formatINR(summary.totalInterest) : '—'}
        hint={interestHint}
      />
    </div>
  )
}

export function OverviewPage() {
  const { scenario } = useScenario()
  const errors = validateEducationCostInputs(scenario.durationYears, scenario.expenses)
  const breakdown = hasEducationCostErrors(errors)
    ? null
    : calculateEducationCost(scenario.durationYears, scenario.expenses)
  const evaluation = evaluateScenarioLoan(scenario)
  const loanSummary = evaluation.summary
  const isManualLoan = evaluation.principal.isManualOverride
  const showLoanMetrics = breakdown !== null || loanSummary !== null
  const isSample = scenario.dataSource === 'sample'
  const institutionLabel = scenario.institutionName.trim() || 'Institution not specified'
  const courseLabel = scenario.courseName.trim() || 'Course not specified'
  const hasCosts = breakdown !== null && breakdown.totalEducationCost > 0

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)] lg:gap-10 lg:p-10">
          <div className="flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
              Education finance transparency
            </p>
            <h1 className="mt-4 max-w-xl text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
              Know the real cost of your education before you borrow.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-ink-muted">
              EduCost AI brings tuition, living expenses, borrowing and repayment into one
              transparent workspace. Enter your scenario, compare options and see the
              numbers behind each decision.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#/education-cost"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-strong"
              >
                Open cost calculator
                <span aria-hidden="true">→</span>
              </a>
              <span className="text-xs leading-5 text-ink-muted">
                No account required · works on desktop and mobile
              </span>
            </div>
          </div>

          <aside
            aria-label="Your path through EduCost AI"
            className="rounded-2xl bg-navy p-5 text-white sm:p-6"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-200">
              Your path through EduCost AI
            </p>
            <ol className="mt-5 space-y-4">
              {JOURNEY_STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-3.5">
                  <span
                    aria-hidden="true"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[11px] font-semibold text-blue-100 ring-1 ring-white/15"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">{step.title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-blue-100/75">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </section>

      <section
        aria-labelledby="current-estimate-heading"
        className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
              Your scenario
            </p>
            <h2
              id="current-estimate-heading"
              className="mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl"
            >
              Current estimate
            </h2>
            <p className="mt-1 break-words text-sm leading-6 text-ink-muted">
              {institutionLabel} · {courseLabel}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {isSample ? <SampleBadge /> : null}
            <a
              href="#/education-cost"
              className="inline-flex items-center justify-center rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-brand/40 hover:text-brand"
            >
              Edit inputs
            </a>
          </div>
        </div>

        {breakdown ? (
          <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]">
            <div className="rounded-2xl bg-navy p-5 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-200">
                Total estimated education cost
              </p>
              <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">
                {formatINR(breakdown.totalEducationCost)}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-blue-100/80">
                {hasCosts
                  ? `${formatDuration(scenario.durationYears)} course · ${isSample ? 'illustrative sample values' : 'based on your inputs'}`
                  : 'No costs entered yet — start with the Education Cost Calculator.'}
              </p>
            </div>
            <MetricCard
              label="Annual recurring"
              value={formatINR(breakdown.annualRecurringCost)}
              hint="Per year, before duration"
            />
            <MetricCard
              label="One-time costs"
              value={formatINR(breakdown.oneTimeCosts)}
              hint="Counted once"
            />
          </div>
        ) : (
          <div
            role="status"
            className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"
          >
            Your cost estimate is paused because an input needs attention — for example a
            negative expense or a course duration of zero or less.{' '}
            <a
              href="#/education-cost"
              className="font-semibold underline underline-offset-2 hover:text-amber-950"
            >
              Fix inputs in the calculator
            </a>
            .
          </div>
        )}

        {showLoanMetrics ? <LoanMetrics evaluation={evaluation} /> : null}

        {isManualLoan && loanSummary ? (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
            Manual override in use: loan figures use your user-entered principal of{' '}
            <span className="font-semibold tabular-nums">
              {formatINR(loanSummary.principal)}
            </span>
            , not the cost-based requirement.{' '}
            <a
              href="#/loan-calculator"
              className="font-semibold underline underline-offset-2 hover:text-amber-950"
            >
              Edit loan inputs
            </a>
            .
          </p>
        ) : null}

        {breakdown !== null && loanSummary === null ? (
          <p
            role="status"
            className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900"
          >
            Loan figures are paused because a loan input needs attention.{' '}
            <a
              href="#/loan-calculator"
              className="font-semibold underline underline-offset-2 hover:text-amber-950"
            >
              Open the Loan Calculator
            </a>{' '}
            to fix it.
          </p>
        ) : null}

        <p className="mt-4 text-xs leading-5 text-ink-muted">
          All figures are estimates derived from your inputs using the shared deterministic
          calculators — not verified fee data, lender offers or financial advice.
        </p>
      </section>

      <section aria-labelledby="modules-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
              Workspace
            </p>
            <h2
              id="modules-heading"
              className="mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl"
            >
              Five modules, one shared scenario
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-ink-muted">
            Education Cost and Loan Calculator are available now. University Comparison, AI
            Advisor and Financial Report are built in later phases — open any to see what it
            will cover.
          </p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2">
          {MODULE_ITEMS.map((item) => (
            <li key={item.id}>
              <a
                href={item.hash}
                className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand/35 hover:shadow-card-hover"
              >
                <div className="flex items-start justify-between gap-4">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      item.status === 'available'
                        ? 'bg-brand text-white'
                        : 'bg-brand-soft text-brand'
                    }`}
                  >
                    <NavIcon name={item.icon} className="h-5 w-5" />
                  </span>
                  {item.status === 'available' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                        aria-hidden="true"
                      />
                      Available now
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-amber-500"
                        aria-hidden="true"
                      />
                      Planned · {item.phaseLabel}
                    </span>
                  )}
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink">
                  <span className="mr-2 font-mono text-xs font-medium text-ink-muted">
                    {String(item.moduleNumber).padStart(2, '0')}
                  </span>
                  {item.label}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-ink-muted">{item.summary}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand">
                  {item.status === 'available' ? 'Open calculator' : 'View module preview'}
                  <span
                    aria-hidden="true"
                    className="transition-transform group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </span>
              </a>
            </li>
          ))}
          <li>
            <div className="flex h-full flex-col rounded-2xl border border-dashed border-line bg-surface-subtle p-5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-ink-muted ring-1 ring-line"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.5 7 9 4.2-1.5 7-4.8 7-9V6l-7-2.5Z" />
                  <path d="m9.2 12.2 1.9 1.9 3.8-4" />
                </svg>
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink">Transparent by design</h3>
              <p className="mt-2 text-sm leading-6 text-ink-muted">
                Every figure is calculated from the inputs you enter using deterministic
                functions. AI will explain the numbers, never replace them.
              </p>
            </div>
          </li>
        </ul>
      </section>

      <section
        aria-labelledby="scope-heading"
        className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6"
      >
        <div className="flex gap-4">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5M12 7.5h.01" />
            </svg>
          </span>
          <div>
            <h2 id="scope-heading" className="text-base font-semibold text-ink">
              What EduCost AI is — and is not
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-ink-muted">
              EduCost AI is an educational estimate tool. It does not apply for loans,
              connect to banks, verify university fees or predict salaries. All results
              depend on the values you enter and the assumptions shown with each calculation.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
