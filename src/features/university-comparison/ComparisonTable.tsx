import { calculateEducationCost } from '../../lib/calculations/educationCost'
import { formatINR } from '../../lib/currency'
import { formatDuration } from '../../lib/format'
import type { ExpenseInputs } from '../../types/finance'

interface ComparisonTableProps {
  options: Array<{
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    expenses: ExpenseInputs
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
  onUpdate: (id: string, option: Partial<{
    institutionName: string
    courseName: string
    durationYears: number
    expenses: ExpenseInputs
    dataSource: 'user-entered' | 'sample'
  }>) => void
  onRemove: (id: string) => void
}

const CATEGORIES = [
  { key: 'tuitionTotal' as const, label: 'Tuition' },
  { key: 'accommodationTotal' as const, label: 'Accommodation' },
  { key: 'foodTotal' as const, label: 'Food & living' },
  { key: 'transportTotal' as const, label: 'Transportation' },
  { key: 'booksAndEquipmentTotal' as const, label: 'Books & equipment' },
  { key: 'otherTotal' as const, label: 'Other / misc.' },
] as const

function getBreakdown(option: ComparisonTableProps['options'][0]) {
  return calculateEducationCost(option.durationYears, option.expenses)
}

function getLoanRequirement(breakdown: ReturnType<typeof calculateEducationCost>) {
  return Math.max(0, breakdown.totalEducationCost - 0)
}

export function ComparisonTable({
  options,
  summary,
}: ComparisonTableProps) {
  const optionsWithBreakdown = options.map((opt) => ({
    ...opt,
    breakdown: getBreakdown(opt),
    loanRequirement: getLoanRequirement(getBreakdown(opt)),
  }))

  // Find lowest cost
  const lowestCost = optionsWithBreakdown.reduce((min, opt) =>
    opt.breakdown.totalEducationCost < min.breakdown.totalEducationCost ? opt : min,
  )

  return (
    <section
      aria-labelledby="comparison-table-heading"
      className="rounded-2xl border border-line bg-surface shadow-card"
    >
      <div className="flex flex-col gap-3 border-b border-line/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <h2 id="comparison-table-heading" className="text-base font-semibold text-ink">
            Cost comparison
          </h2>
          <p className="mt-0.5 text-sm leading-6 text-ink-muted">
            {options.length} option{options.length !== 1 ? 's' : ''} — lowest cost highlighted
          </p>
        </div>
        <p className="text-xs text-emerald-700">
          Lowest: {lowestCost.institutionName} ({formatINR(lowestCost.breakdown.totalEducationCost)})
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-surface-subtle">
              <th scope="col" className="sticky left-0 z-10 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Option
              </th>
              <th scope="col" className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Total cost
              </th>
              <th scope="col" className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Annual recurring
              </th>
              <th scope="col" className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Duration
              </th>
              <th scope="col" className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Est. loan need
              </th>
              <th scope="col" className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Est. EMI
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {optionsWithBreakdown.map((opt) => {
              const isLowest = opt.id === lowestCost.id
              return (
                <tr
                  key={opt.id}
                  className={`transition-colors hover:bg-surface-subtle/70 ${
                    isLowest ? 'bg-emerald-50/50' : ''
                  }`}
                >
                  <td className="sticky left-0 z-10 px-4 py-3">
                    <div className="min-w-0">
                      <span className="block font-medium text-ink truncate">
                        {opt.institutionName || 'Unnamed'}
                      </span>
                      <span className="block text-xs leading-5 text-ink-muted truncate">
                        {opt.courseName}
                      </span>
                      {opt.dataSource === 'sample' && (
                        <span className="inline-flex items-center gap-1 mt-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          <span className="h-1 w-1 rounded-full bg-amber-500" aria-hidden="true" />
                          Sample data
                        </span>
                      )}
                      {isLowest && (
                        <span className="inline-flex items-center gap-1 mt-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                          <span className="h-1 w-1 rounded-full bg-emerald-500" aria-hidden="true" />
                          Lowest cost
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-ink">
                    {formatINR(opt.breakdown.totalEducationCost)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-ink">
                    {formatINR(opt.breakdown.annualRecurringCost)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-ink">
                    {formatDuration(opt.durationYears)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-ink">
                    {formatINR(opt.loanRequirement)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-ink">
                    {summary && opt.breakdown.totalEducationCost > 0
                      ? formatINR(summary.monthlyEmi)
                      : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-line/80 p-5">
        <dl className="grid gap-x-8 gap-y-3 md:grid-cols-3">
          {CATEGORIES.map((cat) => (
            <div key={cat.key} className="flex items-baseline justify-between gap-3">
              <dt className="text-sm text-ink-muted">{cat.label}</dt>
              <dd className="shrink-0 text-right font-medium tabular-nums text-ink">
                {optionsWithBreakdown.map((opt) => (
                  <span key={opt.id} className={`block ${opt.id === lowestCost.id ? 'text-emerald-700' : ''}`}>
                    {formatINR(opt.breakdown[cat.key])}
                  </span>
                ))}
              </dd>
            </div>
          ))}

          <div className="flex items-baseline justify-between gap-3 border-t border-line/80 pt-2 md:col-span-3">
            <dt className="font-medium text-ink">Recurring subtotal</dt>
            <dd className="shrink-0 text-right font-semibold tabular-nums text-ink">
              {optionsWithBreakdown.map((opt) => (
                <span key={opt.id} className={`block ${opt.id === lowestCost.id ? 'text-emerald-700' : ''}`}>
                  {formatINR(opt.breakdown.recurringTotal)}
                </span>
              ))}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-3 md:col-span-3">
            <dt className="text-ink-muted">One-time costs</dt>
            <dd className="shrink-0 text-right font-medium tabular-nums text-ink">
              {optionsWithBreakdown.map((opt) => (
                <span key={opt.id} className={`block ${opt.id === lowestCost.id ? 'text-emerald-700' : ''}`}>
                  {formatINR(opt.breakdown.oneTimeCosts)}
                </span>
              ))}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2 md:col-span-3">
            <dt className="font-semibold text-ink">Total education cost</dt>
            <dd className="shrink-0 text-right text-base font-bold tabular-nums text-ink">
              {optionsWithBreakdown.map((opt) => (
                <span key={opt.id} className={`block ${opt.id === lowestCost.id ? 'text-emerald-700' : ''}`}>
                  {formatINR(opt.breakdown.totalEducationCost)}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}