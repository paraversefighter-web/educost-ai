import { useState } from 'react'
import {
  summarizeScheduleByYear,
  type AmortizationRow,
  type LoanSummary,
  type YearlyAmortizationRow,
} from '../../lib/calculations/loan'
import { formatINR } from '../../lib/currency'

type ScheduleView = 'yearly' | 'monthly'

interface RepaymentScheduleProps {
  summary: LoanSummary | null
}

function sumRows(rows: readonly AmortizationRow[]) {
  return rows.reduce(
    (totals, row) => ({
      payment: totals.payment + row.payment,
      interest: totals.interest + row.interest,
      principal: totals.principal + row.principal,
    }),
    { payment: 0, interest: 0, principal: 0 },
  )
}

function MoneyCell({ value, className = '' }: { value: number; className?: string }) {
  return (
    <td
      className={`whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-ink ${className}`}
    >
      {formatINR(value)}
    </td>
  )
}

const HEADER_CELL =
  'sticky top-0 z-10 whitespace-nowrap border-b border-line bg-surface-subtle px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted'
const FIRST_HEADER_CELL =
  'sticky top-0 z-10 whitespace-nowrap border-b border-line bg-surface-subtle px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted sm:px-6'
const FIRST_BODY_CELL =
  'whitespace-nowrap px-4 py-2.5 text-left font-medium text-ink sm:px-6'
const LAST_BODY_CELL =
  'whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-ink sm:pr-6'

interface ScheduleTableProps {
  view: ScheduleView
  schedule: readonly AmortizationRow[]
  yearlyRows: readonly YearlyAmortizationRow[]
}

function ScheduleTable({ view, schedule, yearlyRows }: ScheduleTableProps) {
  const totals = sumRows(schedule)
  const isYearly = view === 'yearly'

  return (
    <div
      role="region"
      aria-label={isYearly ? 'Yearly repayment summary table' : 'Monthly repayment schedule table'}
      tabIndex={0}
      className="max-h-[30rem] overflow-auto"
    >
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <caption className="sr-only">
          {isYearly
            ? 'Yearly repayment summary showing opening balance, payments, interest, principal and closing balance for each repayment year.'
            : 'Monthly repayment schedule showing opening balance, payment, interest, principal and closing balance for each month.'}
        </caption>
        <thead>
          <tr>
            <th scope="col" className={FIRST_HEADER_CELL}>
              {isYearly ? 'Year' : 'Month'}
            </th>
            <th scope="col" className={HEADER_CELL}>
              Opening balance
            </th>
            <th scope="col" className={HEADER_CELL}>
              {isYearly ? 'Payments' : 'Payment'}
            </th>
            <th scope="col" className={HEADER_CELL}>
              Interest
            </th>
            <th scope="col" className={HEADER_CELL}>
              Principal
            </th>
            <th
              scope="col"
              className={`${HEADER_CELL} pr-4 sm:pr-6`}
            >
              Closing balance
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/70">
          {isYearly
            ? yearlyRows.map((row) => (
                <tr key={row.year} className="transition-colors hover:bg-surface-subtle/70">
                  <th scope="row" className={FIRST_BODY_CELL}>
                    Year {row.year}
                    <span className="block text-xs font-normal text-ink-muted">
                      {row.months} {row.months === 1 ? 'payment' : 'payments'}
                    </span>
                  </th>
                  <MoneyCell value={row.openingBalance} />
                  <MoneyCell value={row.payment} />
                  <MoneyCell value={row.interest} />
                  <MoneyCell value={row.principal} />
                  <td className={LAST_BODY_CELL}>{formatINR(row.closingBalance)}</td>
                </tr>
              ))
            : schedule.map((row) => (
                <tr key={row.month} className="transition-colors hover:bg-surface-subtle/70">
                  <th scope="row" className={FIRST_BODY_CELL}>
                    {row.month}
                  </th>
                  <MoneyCell value={row.openingBalance} />
                  <MoneyCell value={row.payment} />
                  <MoneyCell value={row.interest} />
                  <MoneyCell value={row.principal} />
                  <td className={LAST_BODY_CELL}>{formatINR(row.closingBalance)}</td>
                </tr>
              ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-line bg-surface-subtle font-semibold">
            <th scope="row" className={`${FIRST_BODY_CELL} font-semibold`}>
              Total
            </th>
            <td className="whitespace-nowrap px-3 py-3 text-right text-ink-muted">—</td>
            <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-ink">
              {formatINR(totals.payment)}
            </td>
            <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-ink">
              {formatINR(totals.interest)}
            </td>
            <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-ink">
              {formatINR(totals.principal)}
            </td>
            <td className="whitespace-nowrap px-3 py-3 text-right text-ink-muted sm:pr-6">—</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

/**
 * Repayment schedule with a yearly summary (default) and the full monthly
 * amortization table. Values come straight from the pure loan engine.
 */
export function RepaymentSchedule({ summary }: RepaymentScheduleProps) {
  const [view, setView] = useState<ScheduleView>('yearly')

  const schedule = summary?.schedule ?? []
  const hasSchedule = schedule.length > 0
  const yearlyRows = hasSchedule ? summarizeScheduleByYear(schedule) : []

  return (
    <section
      aria-labelledby="schedule-heading"
      aria-describedby="schedule-description"
      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
    >
      <div className="flex flex-col gap-3 border-b border-line/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <h2 id="schedule-heading" className="text-base font-semibold text-ink">
            Repayment schedule
          </h2>
          <p id="schedule-description" className="mt-0.5 text-sm leading-6 text-ink-muted">
            {summary
              ? hasSchedule
                ? `Opening balance, interest and principal for each of the ${summary.repaymentMonths} monthly payments.`
                : 'No scheduled payments because the loan principal is ₹0.'
              : 'The schedule appears once the highlighted loan inputs are valid.'}
          </p>
        </div>

        {hasSchedule ? (
          <div
            role="group"
            aria-label="Schedule view"
            className="inline-flex w-fit shrink-0 rounded-xl border border-line bg-surface-subtle p-1"
          >
            <button
              type="button"
              aria-pressed={view === 'yearly'}
              onClick={() => setView('yearly')}
              className={`min-h-9 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                view === 'yearly'
                  ? 'bg-surface text-brand-strong shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Yearly summary
            </button>
            <button
              type="button"
              aria-pressed={view === 'monthly'}
              onClick={() => setView('monthly')}
              className={`min-h-9 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                view === 'monthly'
                  ? 'bg-surface text-brand-strong shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Monthly schedule
            </button>
          </div>
        ) : null}
      </div>

      {summary ? (
        hasSchedule ? (
          <>
            <ScheduleTable
              key={view}
              view={view}
              schedule={schedule}
              yearlyRows={yearlyRows}
            />
            <p className="border-t border-line/80 px-5 py-3 text-xs leading-5 text-ink-muted sm:px-6">
              Amounts are rounded to the nearest rupee for display; calculations keep full
              precision. The final payment is adjusted to clear any remaining balance. Moratorium
              months are not part of this repayment schedule.
            </p>
          </>
        ) : (
          <p
            role="status"
            className="px-5 py-5 text-sm leading-6 text-ink-muted sm:px-6"
          >
            Nothing to repay — the loan principal is ₹0, so no EMI or repayment schedule is
            generated. Enter education costs (or switch to a manual override) to see a schedule.
          </p>
        )
      ) : (
        <p
          role="status"
          className="px-5 py-5 text-sm leading-6 text-ink-muted sm:px-6"
        >
          The repayment schedule is paused until the loan principal and terms are valid. Fix the
          highlighted fields above to generate it.
        </p>
      )}
    </section>
  )
}
