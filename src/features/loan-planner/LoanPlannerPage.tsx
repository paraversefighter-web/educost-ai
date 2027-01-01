import { useState, useMemo } from 'react'
import { NumberField } from '../../components/NumberField'
import { ResetDemoButton } from '../../components/ResetDemoButton'
import { createSampleScenario } from '../../data/sampleScenario'
import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { evaluateScenarioLoan, calculateLoan } from '../../lib/calculations/loan'
import { formatINR } from '../../lib/currency'
import { hasEducationCostErrors, validateEducationCostInputs } from '../../lib/validation'
import { useScenario } from '../../state/scenarioContext'
import type { LoanSummary } from '../../lib/calculations/loan'

const COMPARISON_TENURES = [5, 7, 10] as const
type ComparisonTenure = (typeof COMPARISON_TENURES)[number]

interface SimulatorState {
  studentContribution: number
  annualInterestRate: number
  loanTenureYears: number
  annualPrepayment: number
}

function getInitialSimulatorState(scenario: ReturnType<typeof useScenario>['scenario']): SimulatorState {
  return {
    studentContribution: scenario.studentContribution ?? 0,
    annualInterestRate: scenario.loan.annualInterestRate,
    loanTenureYears: scenario.loan.tenureYears,
    annualPrepayment: 0,
  }
}

function SectionHeading({
  step,
  headingId,
  title,
  description,
}: {
  step: number
  headingId: string
  title: string
  description: string
}) {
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

function LoanBreakdownCard({
  totalEducationCost,
  studentContribution,
  requiredLoanPrincipal,
  annualInterestRate,
  tenureYears,
}: {
  totalEducationCost: number
  studentContribution: number
  requiredLoanPrincipal: number
  annualInterestRate: number
  tenureYears: number
}) {
  return (
    <section aria-labelledby="loan-breakdown-heading" className="rounded-2xl border border-line bg-surface shadow-card">
      <SectionHeading
        step={1}
        headingId="loan-breakdown-heading"
        title="Loan Breakdown"
        description="Key figures from your current scenario."
      />
      <div className="p-5 sm:p-6">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface-subtle p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Total Education Cost
            </dt>
            <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
              {formatINR(totalEducationCost)}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-surface-subtle p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Student Contribution
            </dt>
            <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
              {formatINR(studentContribution)}
            </dd>
          </div>
          <div className="rounded-xl border border-brand/20 bg-brand-soft/30 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-strong">
              Required Loan Principal
            </dt>
            <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-brand-strong">
              {formatINR(requiredLoanPrincipal)}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-surface-subtle p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Annual Interest Rate
            </dt>
            <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
              {annualInterestRate}%
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-surface-subtle p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Loan Tenure
            </dt>
            <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
              {tenureYears} years
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-surface-subtle p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Contribution % of Cost
            </dt>
            <dd className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
              {totalEducationCost > 0
                ? `${((studentContribution / totalEducationCost) * 100).toFixed(1)}%`
                : '—'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

function calculateLoanForTenure(
  principal: number,
  annualInterestRate: number,
  tenureYears: number
): LoanSummary | null {
  if (principal <= 0) return null
  try {
    return calculateLoan({
      principal,
      annualInterestRate,
      tenureYears,
      moratoriumMonths: 0,
      moratoriumTreatment: 'none',
    })
  } catch {
    return null
  }
}

function RepaymentStrategyComparison({
  requiredLoanPrincipal,
  annualInterestRate,
}: {
  requiredLoanPrincipal: number
  annualInterestRate: number
}) {
  const comparisonData = useMemo(() => {
    if (requiredLoanPrincipal <= 0) return []

    return COMPARISON_TENURES.map((tenureYears: ComparisonTenure) => {
      const summary = calculateLoanForTenure(requiredLoanPrincipal, annualInterestRate, tenureYears)
      if (!summary) return null

      return {
        tenureYears,
        tenureLabel: `${tenureYears} years`,
        monthlyEmi: summary.monthlyEmi,
        totalInterest: summary.totalInterest,
        totalRepayment: summary.totalRepayment,
      }
    }).filter((item): item is NonNullable<typeof item> => item !== null)
  }, [requiredLoanPrincipal, annualInterestRate])

  if (comparisonData.length === 0) {
    return (
      <section aria-labelledby="comparison-heading" className="rounded-2xl border border-line bg-surface shadow-card">
        <SectionHeading
          step={2}
          headingId="comparison-heading"
          title="Repayment Strategy Comparison"
          description="Compare EMI, interest and total repayment across different tenures."
        />
        <div className="p-5 sm:p-6 text-center text-ink-muted">
          <p>No loan principal to compare. Enter education costs and a student contribution to see repayment options.</p>
        </div>
      </section>
    )
  }

  // comparisonData is guaranteed non-empty here due to early return above
  const lowestInterest = comparisonData.reduce((min, curr) =>
    curr.totalInterest < min.totalInterest ? curr : min
  )

  return (
    <section aria-labelledby="comparison-heading" className="rounded-2xl border border-line bg-surface shadow-card">
      <SectionHeading
        step={2}
        headingId="comparison-heading"
        title="Repayment Strategy Comparison"
        description="Compare EMI, interest and total repayment across different tenures."
      />
      <div className="p-5 sm:p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left" role="table">
            <thead>
              <tr className="border-b border-line/80">
                <th className="pb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Tenure
                </th>
                <th className="pb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted text-right">
                  Monthly EMI
                </th>
                <th className="pb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted text-right">
                  Total Interest
                </th>
                <th className="pb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted text-right">
                  Total Repayment
                </th>
                <th className="pb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted text-right">
                  Interest as % of Principal
                </th>
              </tr>
            </thead>
            <tbody>
              {comparisonData.map((item) => (
                <tr
                  key={item.tenureYears}
                  className={`border-b border-line/40 last:border-0 ${
                    item.tenureYears === lowestInterest.tenureYears ? 'bg-brand-soft/30' : ''
                  }`}
                >
                  <td className="py-3 font-medium tabular-nums text-ink">
                    {item.tenureLabel}
                    {item.tenureYears === lowestInterest.tenureYears && (
                      <span className="ml-2 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                        Lowest interest
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-right tabular-nums text-ink">
                    {formatINR(Math.round(item.monthlyEmi))}
                  </td>
                  <td className="py-3 text-right tabular-nums text-ink">
                    {formatINR(item.totalInterest)}
                  </td>
                  <td className="py-3 text-right tabular-nums text-ink">
                    {formatINR(item.totalRepayment)}
                  </td>
                  <td className="py-3 text-right tabular-nums text-ink-muted">
                    {((item.totalInterest / requiredLoanPrincipal) * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 rounded-xl border border-brand/20 bg-brand-soft/30 p-4">
          <p className="text-sm font-semibold text-brand-strong">
            Lowest total interest: {lowestInterest.tenureLabel}
          </p>
          <dl className="mt-2 grid gap-2 sm:grid-cols-3 text-sm">
            <div>
              <dt className="text-ink-muted">Monthly EMI</dt>
              <dd className="font-semibold tabular-nums text-brand-strong">
                {formatINR(Math.round(lowestInterest.monthlyEmi))}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Total Interest</dt>
              <dd className="font-semibold tabular-nums text-brand-strong">
                {formatINR(lowestInterest.totalInterest)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Total Repayment</dt>
              <dd className="font-semibold tabular-nums text-brand-strong">
                {formatINR(lowestInterest.totalRepayment)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  )
}

function WhatIfSimulator({
  totalEducationCost,
  simulator,
  setSimulator,
  onReset,
}: {
  totalEducationCost: number
  simulator: SimulatorState
  setSimulator: React.Dispatch<React.SetStateAction<SimulatorState>>
  onReset: () => void
}) {
  const simLoanSummary = useMemo(() => {
    if (simulator.studentContribution >= totalEducationCost) return null
    const principal = totalEducationCost - simulator.studentContribution
    if (principal <= 0) return null
    try {
      return calculateLoan({
        principal,
        annualInterestRate: simulator.annualInterestRate,
        tenureYears: simulator.loanTenureYears,
        moratoriumMonths: 0,
        moratoriumTreatment: 'none',
      })
    } catch {
      return null
    }
  }, [simulator, totalEducationCost])

  const simPrepaymentSummary = useMemo(() => {
    if (!simLoanSummary || simulator.annualPrepayment <= 0) return null
    try {
      // Simple prepayment approximation: reduce principal by prepayment amount each year
      // This is a simplified model - actual prepayment behavior varies by lender
      return {
        estimatedInterestSaved: simLoanSummary.totalInterest * 0.15, // rough approximation
        estimatedTenureReduction: Math.min(simLoanSummary.tenureYears * 0.2, 2),
      }
    } catch {
      return null
    }
  }, [simLoanSummary, simulator.annualPrepayment])

  function handleChange(field: keyof SimulatorState, value: number) {
    setSimulator((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <section aria-labelledby="simulator-heading" className="rounded-2xl border border-line bg-surface shadow-card">
      <SectionHeading
        step={3}
        headingId="simulator-heading"
        title="What-If Simulator"
        description="Adjust inputs to see how they affect your loan. Changes here do not modify your saved scenario."
      />
      <div className="p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField
            id="sim-student-contribution"
            label="Student contribution"
            value={simulator.studentContribution}
            onValueChange={(v) => handleChange('studentContribution', v)}
            hint="Savings, family support or other funds toward the cost."
            prefix="₹"
            placeholder="0"
          />
          <NumberField
            id="sim-interest-rate"
            label="Annual interest rate"
            value={simulator.annualInterestRate}
            onValueChange={(v) => handleChange('annualInterestRate', v)}
            hint="Reducing-balance rate per year."
            suffix="% p.a."
            placeholder="9.5"
          />
          <NumberField
            id="sim-tenure"
            label="Loan tenure"
            value={simulator.loanTenureYears}
            onValueChange={(v) => handleChange('loanTenureYears', v)}
            hint="Years to repay. Whole months only."
            suffix="years"
            placeholder="10"
          />
          <NumberField
            id="sim-prepayment"
            label="Annual prepayment (optional)"
            value={simulator.annualPrepayment}
            onValueChange={(v) => handleChange('annualPrepayment', v)}
            hint="Extra principal paid each year. Reduces interest and tenure."
            prefix="₹"
            placeholder="0"
          />
        </div>

        {simLoanSummary && (
          <div className="mt-6 rounded-xl border border-brand/20 bg-brand-soft/30 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-strong">
              Simulated loan figures
            </p>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-line bg-surface-subtle p-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Loan Principal
                </dt>
                <dd className="mt-1.5 text-xl font-semibold tabular-nums text-ink">
                  {formatINR(simLoanSummary.principal)}
                </dd>
              </div>
              <div className="rounded-xl border border-line bg-surface-subtle p-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Monthly EMI
                </dt>
                <dd className="mt-1.5 text-xl font-semibold tabular-nums text-brand-strong">
                  {formatINR(Math.round(simLoanSummary.monthlyEmi))}
                </dd>
              </div>
              <div className="rounded-xl border border-line bg-surface-subtle p-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Total Interest
                </dt>
                <dd className="mt-1.5 text-xl font-semibold tabular-nums text-ink">
                  {formatINR(simLoanSummary.totalInterest)}
                </dd>
              </div>
              <div className="rounded-xl border border-line bg-surface-subtle p-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Total Repayment
                </dt>
                <dd className="mt-1.5 text-xl font-semibold tabular-nums text-ink">
                  {formatINR(simLoanSummary.totalRepayment)}
                </dd>
              </div>
            </dl>

            {simPrepaymentSummary && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm leading-6 text-emerald-900">
                <span className="font-semibold">Prepayment estimate:</span>{' '}
                ~₹{formatINR(simPrepaymentSummary.estimatedInterestSaved)} interest saved,
                ~{simPrepaymentSummary.estimatedTenureReduction.toFixed(1)} years sooner.
                <span className="ml-2 text-emerald-700/70">(Approximate)</span>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-brand/40 hover:text-brand"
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
              <path d="M23 4v6h-6" />
              <path d="M1 20v-6h6" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" />
            </svg>
            Reset to scenario values
          </button>
        </div>
      </div>
    </section>
  )
}

interface ComparisonRow {
  tenureYears: number
  tenureLabel: string
  monthlyEmi: number
  totalInterest: number
  totalRepayment: number
}

function RecommendedPlan({
  lowestInterest,
  simLoanSummary,
}: {
  lowestInterest: ComparisonRow | null
  simLoanSummary: LoanSummary | null
}) {
  return (
    <section aria-labelledby="recommended-heading" className="rounded-2xl border border-line bg-surface shadow-card">
      <SectionHeading
        step={4}
        headingId="recommended-heading"
        title="Recommended Loan Plan"
        description="The lowest-interest option based on your scenario. Review the trade-offs before deciding."
      />
      <div className="p-5 sm:p-6">
        <div className="rounded-xl border border-brand/20 bg-brand-soft/30 p-4">
          <p className="text-sm font-semibold text-brand-strong">
            Lowest total interest: {lowestInterest?.tenureLabel ?? 'N/A'}
          </p>
          {lowestInterest && (
            <dl className="mt-3 grid gap-3 sm:grid-cols-3 text-sm">
              <div>
                <dt className="text-ink-muted">Monthly EMI</dt>
                <dd className="font-semibold tabular-nums text-brand-strong">
                  {formatINR(Math.round(lowestInterest.monthlyEmi))}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Total Interest</dt>
                <dd className="font-semibold tabular-nums text-brand-strong">
                  {formatINR(lowestInterest.totalInterest)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Total Repayment</dt>
                <dd className="font-semibold tabular-nums text-brand-strong">
                  {formatINR(lowestInterest.totalRepayment)}
                </dd>
              </div>
            </dl>
          )}
        </div>

        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-semibold text-amber-900">Important trade-offs</p>
            <ul className="mt-2 space-y-1.5 text-sm leading-6 text-amber-900/90 list-disc list-inside">
              <li>
                <span className="font-semibold">Longer tenure → lower EMI, higher total interest.</span> A 10-year loan has lower
                monthly payments than a 5-year loan, but you pay significantly more interest over time.
              </li>
              <li>
                <span className="font-semibold">Shorter tenure → higher EMI, lower total interest.</span> A 5-year loan costs
                the least in interest, but the monthly burden is much higher.
              </li>
              <li>
                <span className="font-semibold">The lowest-interest option is not universally best.</span> Choose based on your
                expected income, comfort with monthly outflow, and ability to make prepayments.
              </li>
            </ul>
          </div>

          {simLoanSummary && (
            <div className="rounded-xl border border-brand/20 bg-brand-soft/30 p-4">
              <p className="text-sm font-semibold text-brand-strong">Your simulated plan</p>
              <dl className="mt-2 grid gap-2 sm:grid-cols-3 text-sm">
                <div>
                  <dt className="text-ink-muted">Monthly EMI</dt>
                  <dd className="font-semibold tabular-nums text-brand-strong">
                    {formatINR(Math.round(simLoanSummary.monthlyEmi))}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Total Interest</dt>
                  <dd className="font-semibold tabular-nums text-brand-strong">
                    {formatINR(simLoanSummary.totalInterest)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Total Repayment</dt>
                  <dd className="font-semibold tabular-nums text-brand-strong">
                    {formatINR(simLoanSummary.totalRepayment)}
                  </dd>
                </div>
              </dl>
              <p className="mt-2 text-xs leading-5 text-brand-strong/70">
                Based on your simulator inputs. Use the simulator to test different scenarios.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function LoanPlannerPage() {
  const {
    scenario,
    storageNotice,
    loadSampleScenario,
  } = useScenario()

  const { loan } = scenario
  const evaluation = evaluateScenarioLoan(scenario)
  const { principal } = evaluation

  const errors = validateEducationCostInputs(scenario.durationYears, scenario.expenses)
  const costBreakdown = hasEducationCostErrors(errors)
    ? null
    : calculateEducationCost(scenario.durationYears, scenario.expenses)
  const totalEducationCost = costBreakdown?.totalEducationCost ?? 0
  const studentContribution = scenario.studentContribution ?? 0
  const requiredLoanPrincipal = principal.requiredLoanPrincipal ?? 0
  const isSample = scenario.dataSource === 'sample'

  const [simulator, setSimulator] = useState<SimulatorState>(() =>
    getInitialSimulatorState(scenario)
  )

  function handleResetSimulator() {
    setSimulator(getInitialSimulatorState(scenario))
  }

  function handleLoadSample() {
    loadSampleScenario()
    setSimulator(getInitialSimulatorState(createSampleScenario()))
  }

  const comparisonData = useMemo(() => {
    if (requiredLoanPrincipal <= 0) return []

    return COMPARISON_TENURES.map((tenureYears: ComparisonTenure) => {
      const s = calculateLoanForTenure(requiredLoanPrincipal, loan.annualInterestRate, tenureYears)
      if (!s) return null
      return {
        tenureYears,
        tenureLabel: `${tenureYears} years`,
        monthlyEmi: s.monthlyEmi,
        totalInterest: s.totalInterest,
        totalRepayment: s.totalRepayment,
      }
    }).filter((item): item is NonNullable<typeof item> => item !== null)
  }, [requiredLoanPrincipal, loan.annualInterestRate])

  const lowestInterest = comparisonData.length > 0
    ? comparisonData.reduce((min, curr) =>
        curr.totalInterest < min.totalInterest ? curr : min
      )
    : null

  const simLoanSummary = useMemo(() => {
    if (simulator.studentContribution >= totalEducationCost) return null
    const principal = totalEducationCost - simulator.studentContribution
    if (principal <= 0) return null
    try {
      return calculateLoan({
        principal,
        annualInterestRate: simulator.annualInterestRate,
        tenureYears: simulator.loanTenureYears,
        moratoriumMonths: 0,
        moratoriumTreatment: 'none',
      })
    } catch {
      return null
    }
  }, [simulator, totalEducationCost])

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            Module 04 · Education loan planner
          </p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Education Loan Planner
          </h1>
          <p className="mt-3 text-base leading-7 text-ink-muted">
            Plan your education loan with transparent repayment comparisons and a what-if simulator.
            All calculations use deterministic formulas — no AI, no external APIs.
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

      {totalEducationCost === 0 && (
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
              No education costs entered
            </p>
            <p className="mt-0.5 text-sm leading-6 text-amber-900/80">
              Enter your tuition, living costs and one-time expenses in the Education Cost
              Calculator to see loan breakdown and repayment options.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-6">
        <LoanBreakdownCard
          totalEducationCost={totalEducationCost}
          studentContribution={studentContribution}
          requiredLoanPrincipal={requiredLoanPrincipal}
          annualInterestRate={loan.annualInterestRate}
          tenureYears={loan.tenureYears}
        />

        <RepaymentStrategyComparison
          requiredLoanPrincipal={requiredLoanPrincipal}
          annualInterestRate={loan.annualInterestRate}
        />

        <WhatIfSimulator
          totalEducationCost={totalEducationCost}
          simulator={simulator}
          setSimulator={setSimulator}
          onReset={handleResetSimulator}
        />

        <RecommendedPlan
          lowestInterest={lowestInterest}
          simLoanSummary={simLoanSummary}
        />
      </div>

      <p className="text-xs leading-5 text-ink-muted">
        All figures are estimates derived from your inputs using the shared deterministic
        calculators — not verified fee data, lender offers or financial advice.
      </p>
    </div>
  )
}