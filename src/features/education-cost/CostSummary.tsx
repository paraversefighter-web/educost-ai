import { MetricCard } from '../../components/MetricCard'
import { SampleBadge } from '../../components/SampleBadge'
import type { EducationCostBreakdown } from '../../lib/calculations/educationCost'
import { formatINR } from '../../lib/currency'
import { formatDuration } from '../../lib/format'
import type { ExpenseInputs } from '../../types/finance'
import { ANNUAL_EXPENSE_CONFIGS, getCategoryTotal } from './expenseFields'

interface CostSummaryProps {
  durationYears: number
  expenses: ExpenseInputs
  breakdown: EducationCostBreakdown | null
  isSample: boolean
}

/**
 * Live result panel. It renders only values derived from shared state and the
 * pure education cost engine — nothing here is stored or hardcoded.
 */
export function CostSummary({
  durationYears,
  expenses,
  breakdown,
  isSample,
}: CostSummaryProps) {
  const durationLabel = formatDuration(durationYears)

  return (
    <section
      aria-labelledby="cost-summary-heading"
      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
    >
      <div className="bg-navy px-5 pb-6 pt-5 text-white sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="cost-summary-heading"
            className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-200"
          >
            Estimated total education cost
          </h2>
          {isSample ? <SampleBadge /> : null}
        </div>

        {breakdown ? (
          <>
            <p
              className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-white sm:text-4xl"
              aria-live="polite"
              aria-atomic="true"
            >
              {formatINR(breakdown.totalEducationCost)}
            </p>
            <p className="mt-2 text-xs leading-5 text-blue-100/80">
              Annual recurring cost × {durationLabel} + one-time costs
            </p>
          </>
        ) : (
          <>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-white/70 sm:text-4xl">
              —
            </p>
            <p className="mt-2 text-xs leading-5 text-amber-200">
              Calculations paused until the highlighted inputs are valid.
            </p>
          </>
        )}
      </div>

      {breakdown ? (
        <div className="space-y-5 p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-3">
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

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="text-sm font-semibold text-ink">Cost breakdown</h3>
              <p className="text-xs text-ink-muted">Annual × {durationLabel}</p>
            </div>

            <dl className="mt-3 divide-y divide-line/70 border-t border-line/70">
              {ANNUAL_EXPENSE_CONFIGS.map((config) => (
                <div
                  key={config.field}
                  className="flex items-start justify-between gap-3 py-2.5"
                >
                  <dt className="min-w-0">
                    <span className="block text-sm text-ink">{config.summaryLabel}</span>
                    <span className="block text-xs leading-5 text-ink-muted">
                      {formatINR(expenses[config.field])} / yr × {durationLabel}
                    </span>
                  </dt>
                  <dd className="shrink-0 text-sm font-medium tabular-nums text-ink">
                    {formatINR(getCategoryTotal(breakdown, config))}
                  </dd>
                </div>
              ))}

              <div className="flex items-start justify-between gap-3 py-2.5">
                <dt className="min-w-0">
                  <span className="block text-sm font-medium text-ink">
                    Recurring subtotal
                  </span>
                  <span className="block text-xs leading-5 text-ink-muted">
                    {formatINR(breakdown.annualRecurringCost)} / yr × {durationLabel}
                  </span>
                </dt>
                <dd className="shrink-0 text-sm font-semibold tabular-nums text-ink">
                  {formatINR(breakdown.recurringTotal)}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3 py-2.5">
                <dt className="min-w-0">
                  <span className="block text-sm text-ink">One-time costs</span>
                  <span className="block text-xs leading-5 text-ink-muted">
                    Added once — not multiplied
                  </span>
                </dt>
                <dd className="shrink-0 text-sm font-medium tabular-nums text-ink">
                  {formatINR(breakdown.oneTimeCosts)}
                </dd>
              </div>
            </dl>

            <div className="mt-1 flex items-center justify-between gap-3 rounded-xl bg-brand-soft px-3.5 py-3">
              <p className="text-sm font-semibold text-brand-strong">Total education cost</p>
              <p className="shrink-0 text-base font-semibold tabular-nums text-brand-strong">
                {formatINR(breakdown.totalEducationCost)}
              </p>
            </div>
          </div>

          <p className="border-t border-line/70 pt-4 text-xs leading-5 text-ink-muted">
            Estimates only, based on the values you enter. Not verified fee data or financial
            advice.
          </p>
        </div>
      ) : (
        <div className="space-y-3 p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-3">
            <MetricCard label="Annual recurring" value="—" hint="Waiting for valid inputs" />
            <MetricCard label="One-time costs" value="—" hint="Waiting for valid inputs" />
          </div>
          <p
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm leading-6 text-amber-900"
          >
            Your estimate will appear here once the highlighted inputs are fixed. Negative
            amounts and a course duration of zero or less are never calculated.
          </p>
        </div>
      )}
    </section>
  )
}
