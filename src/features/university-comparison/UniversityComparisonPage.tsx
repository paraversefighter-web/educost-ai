import { ResetDemoButton } from '../../components/ResetDemoButton'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { evaluateScenarioLoan } from '../../lib/calculations/loan'
import { formatINR } from '../../lib/currency'
import { formatDuration } from '../../lib/format'
import { useScenario } from '../../state/scenarioContext'
import { ComparisonOptionCard } from './ComparisonOptionCard'
import { ComparisonTable } from './ComparisonTable'
import { EmptyComparison } from './EmptyComparison'

export function UniversityComparisonPage() {
  const {
    scenario,
    comparisonOptions,
    storageNotice,
    scenarioRevision,
    addComparisonOption,
    updateComparisonOption,
    removeComparisonOption,
    addCurrentScenarioToComparison,
  } = useScenario()

  const evaluation = evaluateScenarioLoan(scenario)
  const { principal, summary } = evaluation

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            Module 03 · University comparison
          </p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            University Cost Comparison
          </h1>
          <p className="mt-3 text-base leading-7 text-ink-muted">
            Compare up to three university and course options. Each option uses the same
            education cost engine as the main calculator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={addCurrentScenarioToComparison}
            disabled={comparisonOptions.length >= 3}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-strong disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3.5 13.8 8.2 18.5 10 13.8 11.8 12 16.5 10.2 11.8 5.5 10 10.2 8.2 12 3.5Z" />
              <path d="M18.5 15.5v4M16.5 17.5h4" />
            </svg>
            Add current scenario
          </button>
          <ResetDemoButton />
        </div>
      </header>

      {storageNotice ? (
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
            <path d="M12 3.5 21 19H3L12 3.5Z" />
            <path d="M12 9.5v4.5M12 16.8h.01" />
          </svg>
          <p>{storageNotice}</p>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div key={scenarioRevision} className="min-w-0 space-y-5">
          {comparisonOptions.length === 0 ? (
            <EmptyComparison
              onAddOption={addComparisonOption}
              disabled={comparisonOptions.length >= 3}
            />
          ) : (
            <>
              <ComparisonTable
                options={comparisonOptions}
                principal={principal}
                summary={summary}
                onUpdate={updateComparisonOption}
                onRemove={removeComparisonOption}
              />
              {comparisonOptions.length < 3 && (
                <ComparisonOptionCard
                  isNew={true}
                  option={createEmptyOption()}
                  onSave={(option) => addComparisonOption(option)}
                  onCancel={() => {}}
                />
              )}
            </>
          )}
        </div>

        <div className="min-w-0 xl:sticky xl:top-24">
          <ComparisonSummary
            options={comparisonOptions}
            principal={principal}
            summary={summary}
          />
        </div>
      </div>
    </div>
  )
}

function createEmptyOption() {
  return {
    id: crypto.randomUUID(),
    institutionName: '',
    courseName: '',
    durationYears: 1,
    expenses: {
      tuitionPerYear: 0,
      accommodationPerYear: 0,
      foodPerYear: 0,
      transportPerYear: 0,
      booksAndEquipmentPerYear: 0,
      otherPerYear: 0,
      oneTimeCosts: 0,
    },
    dataSource: 'user-entered' as const,
  }
}

interface ComparisonSummaryProps {
  options: Array<{
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    expenses: {
      tuitionPerYear: number
      accommodationPerYear: number
      foodPerYear: number
      transportPerYear: number
      booksAndEquipmentPerYear: number
      otherPerYear: number
      oneTimeCosts: number
    }
    dataSource: 'user-entered' | 'sample'
  }>
  principal: {
    requiredLoanPrincipal: number | null
    isManualOverride: boolean
  }
  summary: {
    monthlyEmi: number
    totalInterest: number
    totalRepayment: number
    principal: number
  } | null
}

function ComparisonSummary({ options, principal, summary }: ComparisonSummaryProps) {
  if (options.length === 0) {
    return (
      <section
        aria-labelledby="comparison-summary-heading"
        className="rounded-2xl border border-line bg-surface shadow-card"
      >
        <div className="bg-navy px-5 pb-6 pt-5 text-white sm:px-6">
          <h2 id="comparison-summary-heading" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-200">
            Comparison summary
          </h2>
          <p className="mt-3 text-white/70">Add options to see a comparison summary.</p>
        </div>
      </section>
    )
  }

  // Find lowest cost option
  const optionsWithBreakdown = options.map((opt) => {
    const breakdown = calculateEducationCost(opt.durationYears, opt.expenses)
    const loanRequirement = Math.max(0, breakdown.totalEducationCost - 0) // contribution not tracked per option
    return { ...opt, breakdown, loanRequirement }
  })

  const lowestCost = optionsWithBreakdown.reduce((min, opt) =>
    opt.breakdown.totalEducationCost < min.breakdown.totalEducationCost ? opt : min,
  )

  return (
    <section
      aria-labelledby="comparison-summary-heading"
      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
    >
      <div className="bg-navy px-5 pb-6 pt-5 text-white sm:px-6">
        <h2 id="comparison-summary-heading" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-200">
          Comparison summary
        </h2>
        <p className="mt-2 text-sm leading-5 text-blue-100/80">
          {options.length} option{options.length !== 1 ? 's' : ''} compared
        </p>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3">
          <p className="text-sm font-semibold text-emerald-900">Lowest estimated total cost</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-900">
            {lowestCost.institutionName} — {lowestCost.courseName}
          </p>
          <p className="mt-1 text-sm leading-5 text-emerald-900/80">
            {formatINR(lowestCost.breakdown.totalEducationCost)} total
          </p>
        </div>

        <dl className="divide-y divide-line/70 border-y border-line/70">
          {optionsWithBreakdown.map((opt) => (
            <div key={opt.id} className="py-3">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="min-w-0">
                  <span className="block text-sm font-medium text-ink">{opt.institutionName}</span>
                  <span className="block text-xs leading-5 text-ink-muted">{opt.courseName}</span>
                  {opt.dataSource === 'sample' && (
                    <span className="inline-flex items-center gap-1 mt-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                      <span className="h-1 w-1 rounded-full bg-amber-500" aria-hidden="true" />
                      Sample data
                    </span>
                  )}
                </dt>
                <dd className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink">
                  {formatINR(opt.breakdown.totalEducationCost)}
                </dd>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-3 text-xs leading-5 text-ink-muted">
                <span>Duration: {formatDuration(opt.durationYears)}</span>
                <span>Est. loan need: {formatINR(opt.loanRequirement)}</span>
              </div>
            </div>
          ))}
        </dl>

        {summary && principal.requiredLoanPrincipal !== null && principal.requiredLoanPrincipal > 0 && (
          <div className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3">
            <p className="text-sm font-semibold text-brand-strong">Your active scenario</p>
            <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-brand-strong/70">Est. monthly EMI</p>
                <p className="font-semibold tabular-nums text-brand-strong">{formatINR(summary.monthlyEmi)}</p>
              </div>
              <div>
                <p className="text-brand-strong/70">Total repayment</p>
                <p className="font-semibold tabular-nums text-brand-strong">{formatINR(summary.totalRepayment)}</p>
              </div>
              <div>
                <p className="text-brand-strong/70">Total interest</p>
                <p className="font-semibold tabular-nums text-brand-strong">{formatINR(summary.totalInterest)}</p>
              </div>
              <div>
                <p className="text-brand-strong/70">Loan principal</p>
                <p className="font-semibold tabular-nums text-brand-strong">{formatINR(principal.requiredLoanPrincipal)}</p>
              </div>
            </div>
          </div>
        )}

        <p className="border-t border-line/70 pt-4 text-xs leading-5 text-ink-muted">
          Estimates only, based on the values you enter. Not verified fee data or financial
          advice. Lowest-cost indicator does not imply best educational choice.
        </p>
      </div>
    </section>
  )
}