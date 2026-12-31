import { NumberField } from '../../components/NumberField'
import { ResetDemoButton } from '../../components/ResetDemoButton'
import { TextField } from '../../components/TextField'
import {
  createDefaultScenario,
  createSampleScenario,
  isSameScenario,
} from '../../data/sampleScenario'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { formatINR } from '../../lib/currency'
import {
  hasEducationCostErrors,
  validateEducationCostInputs,
} from '../../lib/validation'
import { useScenario } from '../../state/scenarioContext'
import { CostSummary } from './CostSummary'
import { ANNUAL_EXPENSE_CONFIGS, ONE_TIME_EXPENSE_CONFIG } from './expenseFields'

interface SectionHeadingProps {
  step: number
  headingId: string
  title: string
  description: string
}

function SectionHeading({ step, headingId, title, description }: SectionHeadingProps) {
  return (
    <div className="flex gap-3.5 border-b border-line/80 px-5 py-4 sm:px-6">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-semibold text-brand-strong"
      >
        {step}
      </span>
      <div className="min-w-0">
        <h2 id={headingId} className="text-base font-semibold text-ink">
          {title}
        </h2>
        <p className="mt-0.5 text-sm leading-6 text-ink-muted">{description}</p>
      </div>
    </div>
  )
}

export function EducationCostPage() {
  const {
    scenario,
    comparisonOptions,
    storageNotice,
    scenarioRevision,
    setInstitutionName,
    setCourseName,
    setDurationYears,
    setExpense,
    loadSampleScenario,
  } = useScenario()

  const errors = validateEducationCostInputs(scenario.durationYears, scenario.expenses)
  const hasErrors = hasEducationCostErrors(errors)
  const breakdown = hasErrors
    ? null
    : calculateEducationCost(scenario.durationYears, scenario.expenses)
  const isSample = scenario.dataSource === 'sample'

  function handleLoadSample() {
    const matchesSample = isSameScenario(scenario, createSampleScenario())
    const hasProgress =
      !isSameScenario(scenario, createDefaultScenario()) || comparisonOptions.length > 0

    if (hasProgress && !matchesSample) {
      const confirmed = window.confirm(
        'Load sample scenario? This replaces the values currently in your scenario with illustrative sample data.',
      )
      if (!confirmed) {
        return
      }
    }

    loadSampleScenario()
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            Module 01 · Education cost
          </p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Education Cost Calculator
          </h1>
          <p className="mt-3 text-base leading-7 text-ink-muted">
            Estimate the full cost of your course — tuition, living costs and one-time
            expenses — and see how every category adds up.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-strong"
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
            Load sample scenario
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

      {isSample ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 sm:px-5">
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
              Sample data — edit these values
            </p>
            <p className="mt-0.5 text-sm leading-6 text-amber-900/80">
              These figures are illustrative only and are not verified university or lender
              data. Editing any field marks the scenario as your own data.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
        <div key={scenarioRevision} className="min-w-0 space-y-5">
          <section
            aria-labelledby="course-details-heading"
            className="rounded-2xl border border-line bg-surface shadow-card"
          >
            <SectionHeading
              step={1}
              headingId="course-details-heading"
              title="Course details"
              description="Tell us what you plan to study and for how long."
            />
            <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
              <div className="sm:col-span-2">
                <TextField
                  id="institution-name"
                  label="University / institution name"
                  value={scenario.institutionName}
                  onValueChange={setInstitutionName}
                  placeholder="e.g. Your university or college"
                />
              </div>
              <TextField
                id="course-name"
                label="Course / program name"
                value={scenario.courseName}
                onValueChange={setCourseName}
                placeholder="e.g. B.Tech Computer Science"
              />
              <NumberField
                id="duration-years"
                label="Course duration"
                value={scenario.durationYears}
                onValueChange={setDurationYears}
                error={errors.durationYears}
                hint="Total years of study. Greater than 0 and at most 15."
                suffix="years"
                placeholder="4"
              />
            </div>
          </section>

          <section
            aria-labelledby="annual-expenses-heading"
            className="rounded-2xl border border-line bg-surface shadow-card"
          >
            <SectionHeading
              step={2}
              headingId="annual-expenses-heading"
              title="Annual recurring expenses"
              description="Recurring costs charged every year. Each is multiplied by your course duration."
            />
            <div className="p-5 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {ANNUAL_EXPENSE_CONFIGS.map((config) => (
                  <NumberField
                    key={config.field}
                    id={config.field}
                    label={config.label}
                    value={scenario.expenses[config.field]}
                    onValueChange={(value) => setExpense(config.field, value)}
                    error={errors.expenses[config.field]}
                    hint={config.hint}
                    prefix="₹"
                    suffix="/ year"
                    placeholder="0"
                  />
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line/80 pt-4">
                <p className="text-sm text-ink-muted">
                  Annual recurring subtotal{' '}
                  <span className="text-xs">(before multiplying by duration)</span>
                </p>
                <p className="text-base font-semibold tabular-nums text-ink">
                  {breakdown ? formatINR(breakdown.annualRecurringCost) : '—'}
                </p>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="one-time-heading"
            className="rounded-2xl border border-line bg-surface shadow-card"
          >
            <SectionHeading
              step={3}
              headingId="one-time-heading"
              title="One-time expenses"
              description="Paid once — never multiplied by course duration."
            />
            <div className="p-5 sm:p-6">
              <NumberField
                id={ONE_TIME_EXPENSE_CONFIG.field}
                label={ONE_TIME_EXPENSE_CONFIG.label}
                value={scenario.expenses.oneTimeCosts}
                onValueChange={(value) => setExpense('oneTimeCosts', value)}
                error={errors.expenses.oneTimeCosts}
                hint={ONE_TIME_EXPENSE_CONFIG.hint}
                prefix="₹"
                suffix="once"
                placeholder="0"
              />
            </div>
          </section>
        </div>

        <div className="min-w-0 xl:sticky xl:top-24">
          <CostSummary
            durationYears={scenario.durationYears}
            expenses={scenario.expenses}
            breakdown={breakdown}
            isSample={isSample}
          />
        </div>
      </div>
    </div>
  )
}
