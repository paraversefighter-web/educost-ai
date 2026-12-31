import { NumberField } from '../../components/NumberField'
import { ResetDemoButton } from '../../components/ResetDemoButton'
import {
  createDefaultScenario,
  createSampleScenario,
  isSameScenario,
} from '../../data/sampleScenario'
import { evaluateScenarioLoan, MORATORIUM_SIMPLE_INTEREST_DISCLOSURE } from '../../lib/calculations/loan'
import { formatINR } from '../../lib/currency'
import { formatMonths } from '../../lib/format'
import type { LoanPrincipalMode } from '../../types/finance'
import { useScenario } from '../../state/scenarioContext'
import { LoanAssumptions } from './LoanAssumptions'
import { LoanSummaryCard } from './LoanSummaryCard'
import { RepaymentSchedule } from './RepaymentSchedule'

const PRINCIPAL_MODE_OPTIONS: ReadonlyArray<{
  value: LoanPrincipalMode
  label: string
  description: string
}> = [
  {
    value: 'linked',
    label: 'Linked to education cost',
    description: 'Uses total education cost minus student contribution as the loan principal.',
  },
  {
    value: 'manual',
    label: 'Manual override',
    description:
      'Enter your own loan amount. The cost-based requirement is shown for reference only.',
  },
]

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

export function LoanCalculatorPage() {
  const {
    scenario,
    comparisonOptions,
    storageNotice,
    scenarioRevision,
    setStudentContribution,
    setPrincipalMode,
    setLoanPrincipal,
    setAnnualInterestRate,
    setTenureYears,
    setMoratoriumMonths,
    setMoratoriumTreatment,
    loadSampleScenario,
  } = useScenario()

  const { loan } = scenario
  const evaluation = evaluateScenarioLoan(scenario)
  const { principal, errors, summary } = evaluation
  const isSample = scenario.dataSource === 'sample'
  const isManual = principal.isManualOverride
  const showLinkedAlert =
    !isManual &&
    principal.linkedError !== null &&
    (principal.contributionError === null || !principal.educationCostValid)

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
            Module 02 · Education loan
          </p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Education Loan &amp; EMI Calculator
          </h1>
          <p className="mt-3 text-base leading-7 text-ink-muted">
            Estimate your monthly EMI, total interest and total repayment with a reducing-balance
            loan — linked to your education cost or using an explicit manual principal.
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
            aria-labelledby="loan-principal-heading"
            className="rounded-2xl border border-line bg-surface shadow-card"
          >
            <SectionHeading
              step={1}
              headingId="loan-principal-heading"
              title="Loan principal"
              description="Use the amount left after your contribution, or enter a manual loan amount."
            />
            <div className="space-y-5 p-5 sm:p-6">
              <fieldset>
                <legend className="text-sm font-medium text-ink">Principal source</legend>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {PRINCIPAL_MODE_OPTIONS.map((option) => {
                    const checked = loan.principalMode === option.value

                    return (
                      <label
                        key={option.value}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                          checked
                            ? 'border-brand/50 bg-brand-soft/60 ring-1 ring-brand/20'
                            : 'border-line bg-surface hover:border-ink-muted/35'
                        }`}
                      >
                        <input
                          type="radio"
                          name="principal-mode"
                          value={option.value}
                          checked={checked}
                          onChange={() => setPrincipalMode(option.value)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-ink">
                            {option.label}
                          </span>
                          <span className="mt-0.5 block text-xs leading-5 text-ink-muted">
                            {option.description}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-4">
                  <NumberField
                    id="student-contribution"
                    label="Student contribution"
                    value={scenario.studentContribution}
                    onValueChange={setStudentContribution}
                    error={principal.contributionError}
                    hint={
                      isManual
                        ? 'Used for the cost-based requirement only — EMI uses your manual principal.'
                        : 'Savings, family support or other funds applied toward the cost.'
                    }
                    prefix="₹"
                    placeholder="0"
                  />

                  {isManual ? (
                    <NumberField
                      id="loan-principal"
                      label="Manual loan principal"
                      value={loan.principal}
                      onValueChange={setLoanPrincipal}
                      error={errors.principal}
                      hint="Manual override — EMI uses this amount, not the cost-based requirement."
                      prefix="₹"
                      placeholder="0"
                    />
                  ) : null}
                </div>

                <div className="min-w-0 self-start rounded-xl border border-line bg-surface-subtle p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                    {isManual ? 'Cost-based requirement (for reference)' : 'Linked loan principal'}
                  </p>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-ink-muted">Total education cost</dt>
                      <dd className="text-right font-medium tabular-nums text-ink">
                        {principal.totalEducationCost !== null
                          ? formatINR(principal.totalEducationCost)
                          : '—'}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-ink-muted">Student contribution</dt>
                      <dd className="text-right font-medium tabular-nums text-ink">
                        {principal.contributionError
                          ? '—'
                          : formatINR(scenario.studentContribution)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 border-t border-line/80 pt-2">
                      <dt className="font-medium text-ink">
                        {isManual ? 'Estimated requirement' : 'Loan principal'}
                      </dt>
                      <dd
                        id="linked-requirement-value"
                        className="text-right text-base font-semibold tabular-nums text-ink"
                      >
                        {principal.requiredLoanPrincipal !== null
                          ? formatINR(principal.requiredLoanPrincipal)
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-xs leading-5 text-ink-muted">
                    max(0, total education cost − student contribution)
                  </p>
                  {isManual && !principal.educationCostValid ? (
                    <p className="mt-2 text-xs leading-5 text-ink-muted">
                      Education cost inputs need attention.{' '}
                      <a
                        href="#/education-cost"
                        className="font-semibold text-brand underline underline-offset-2 hover:text-brand-strong"
                      >
                        Open Education Cost Calculator
                      </a>
                    </p>
                  ) : null}
                  {isManual ? (
                    <p className="mt-2 text-xs leading-5 text-ink-muted">
                      Reference only — your manual principal is used for the EMI.
                    </p>
                  ) : null}
                </div>
              </div>

              {isManual ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-6 text-amber-900">
                  <span className="font-semibold">Manual override active.</span> Your loan
                  principal is user-entered
                  {principal.requiredLoanPrincipal !== null
                    ? ` and is not forced to match the cost-based requirement of ${formatINR(principal.requiredLoanPrincipal)}`
                    : ' and is not forced to match the estimated education cost requirement'}
                  .
                </div>
              ) : null}

              {showLinkedAlert && principal.linkedError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-6 text-red-800"
                >
                  {principal.educationCostValid ? (
                    principal.linkedError
                  ) : (
                    <>
                      {principal.linkedError}{' '}
                      <a
                        href="#/education-cost"
                        className="font-semibold underline underline-offset-2 hover:text-red-950"
                      >
                        Open Education Cost Calculator
                      </a>
                      .
                    </>
                  )}
                </p>
              ) : null}

              {!isManual &&
              principal.requiredLoanPrincipal !== null &&
              principal.totalEducationCost !== null ? (
                principal.totalEducationCost === 0 ? (
                  <p className="rounded-xl border border-line bg-surface-subtle px-3.5 py-3 text-sm leading-6 text-ink-muted">
                    No education costs have been entered yet, so the linked loan principal is ₹0.
                    Add costs in the{' '}
                    <a
                      href="#/education-cost"
                      className="font-semibold text-brand underline underline-offset-2 hover:text-brand-strong"
                    >
                      Education Cost Calculator
                    </a>{' '}
                    to borrow against them.
                  </p>
                ) : principal.requiredLoanPrincipal === 0 ? (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm leading-6 text-emerald-900">
                    Your student contribution covers the full estimated education cost, so the
                    linked loan principal is ₹0.
                  </p>
                ) : null
              ) : null}
            </div>
          </section>

          <section
            aria-labelledby="loan-terms-heading"
            className="rounded-2xl border border-line bg-surface shadow-card"
          >
            <SectionHeading
              step={2}
              headingId="loan-terms-heading"
              title="Interest rate, tenure & moratorium"
              description="Enter the loan terms you want to test. Use 0% to check an interest-free loan."
            />
            <div className="p-5 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <NumberField
                  id="annual-interest-rate"
                  label="Annual interest rate"
                  value={loan.annualInterestRate}
                  onValueChange={setAnnualInterestRate}
                  error={errors.annualInterestRate}
                  hint="Reducing-balance rate per year. Enter 0 for an interest-free loan."
                  suffix="% p.a."
                  placeholder="9.5"
                />
                <NumberField
                  id="tenure-years"
                  label="Repayment tenure"
                  value={loan.tenureYears}
                  onValueChange={setTenureYears}
                  error={errors.tenureYears}
                  hint="Whole months only, e.g. 1.5 years = 18 monthly EMIs. Up to 50 years."
                  suffix="years"
                  placeholder="10"
                />
                <NumberField
                  id="moratorium-months"
                  label="Moratorium period"
                  value={loan.moratoriumMonths}
                  onValueChange={setMoratoriumMonths}
                  error={errors.moratoriumMonths}
                  hint="Months before the first EMI (0–120). Not counted in repayment tenure."
                  suffix="months"
                  placeholder="0"
                />
                <div className="min-w-0">
                  <label
                    htmlFor="moratorium-treatment"
                    className="block text-sm font-medium text-ink"
                  >
                    Moratorium treatment
                  </label>
                  <select
                    id="moratorium-treatment"
                    value={loan.moratoriumTreatment}
                    onChange={(event) => {
                      const next = event.target.value
                      if (next === 'none' || next === 'simple-interest-estimate') {
                        setMoratoriumTreatment(next)
                      }
                    }}
                    aria-invalid={errors.moratoriumTreatment ? true : undefined}
                    aria-describedby={
                      errors.moratoriumTreatment
                        ? 'moratorium-treatment-error'
                        : 'moratorium-treatment-hint'
                    }
                    className={`mt-1.5 w-full rounded-xl border bg-surface px-3.5 py-2.5 text-base font-medium text-ink transition-colors focus:outline-none focus:ring-2 ${
                      errors.moratoriumTreatment
                        ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                        : 'border-line hover:border-ink-muted/35 focus:border-brand focus:ring-brand/15'
                    }`}
                  >
                    <option value="none">None — no interest added</option>
                    <option value="simple-interest-estimate">Simple interest estimate</option>
                  </select>
                  {errors.moratoriumTreatment ? (
                    <p
                      id="moratorium-treatment-error"
                      className="mt-1.5 text-xs font-medium leading-5 text-red-700"
                    >
                      {errors.moratoriumTreatment}
                    </p>
                  ) : (
                    <p
                      id="moratorium-treatment-hint"
                      className="mt-1.5 text-xs leading-5 text-ink-muted"
                    >
                      Only these two documented moratorium options are supported.
                    </p>
                  )}
                </div>

                {loan.moratoriumTreatment === 'simple-interest-estimate' ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 sm:col-span-2">
                    <p className="text-sm font-semibold text-amber-900">
                      Simplified moratorium estimate
                    </p>
                    {summary && summary.moratoriumInterest > 0 ? (
                      <p className="mt-1 text-sm leading-6 text-amber-900/90">
                        Estimated simple moratorium interest:{' '}
                        <span className="font-semibold tabular-nums">
                          {formatINR(summary.moratoriumInterest)}
                        </span>{' '}
                        added to the loan principal before EMI, using loan principal × annual
                        rate × (moratorium months ÷ 12).
                      </p>
                    ) : null}
                    <p className="mt-1 text-sm leading-6 text-amber-900/90">
                      {MORATORIUM_SIMPLE_INTEREST_DISCLOSURE}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line/80 pt-4">
                <p className="text-sm text-ink-muted">Repayment term</p>
                <p className="text-base font-semibold tabular-nums text-ink">
                  {errors.tenureYears
                    ? '—'
                    : `${formatMonths(Math.round(loan.tenureYears * 12))} of EMIs`}
                </p>
              </div>
            </div>
          </section>
        </div>

        <div className="min-w-0 xl:sticky xl:top-24">
          <LoanSummaryCard evaluation={evaluation} isSample={isSample} />
        </div>
      </div>

      <RepaymentSchedule summary={summary} />
      <LoanAssumptions principal={principal} loan={loan} />
    </div>
  )
}
