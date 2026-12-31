import { SampleBadge } from '../../components/SampleBadge'
import type { ScenarioLoanEvaluation } from '../../lib/calculations/loan'
import { formatINR } from '../../lib/currency'
import { formatDuration, formatMonths } from '../../lib/format'
import { PrincipalVsInterestBar } from './PrincipalVsInterestBar'

interface LoanSummaryCardProps {
  evaluation: ScenarioLoanEvaluation
  isSample: boolean
}

interface SummaryRowProps {
  label: string
  detail: string
  value: string
}

function SummaryRow({ label, detail, value }: SummaryRowProps) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <dt className="min-w-0">
        <span className="block text-sm text-ink">{label}</span>
        <span className="mt-0.5 block text-xs leading-5 text-ink-muted">{detail}</span>
      </dt>
      <dd className="min-w-0 max-w-[55%] shrink-0 break-words text-right text-sm font-medium tabular-nums text-ink">
        {value}
      </dd>
    </div>
  )
}

const LOAN_TERM_FIELDS = [
  'annualInterestRate',
  'tenureYears',
  'moratoriumMonths',
  'moratoriumTreatment',
] as const

/** First reason the shared evaluation cannot produce an EMI, for the paused state. */
function getPausedReason({ principal, errors }: ScenarioLoanEvaluation): string {
  if (principal.mode === 'linked' && principal.linkedError) {
    return principal.linkedError
  }
  const principalError = principal.mode === 'manual' ? errors.principal : null
  if (principalError) {
    return principalError
  }
  for (const field of LOAN_TERM_FIELDS) {
    const message = errors[field]
    if (message) {
      return message
    }
  }
  return 'Check the highlighted loan inputs.'
}

function formatRateLabel(annualInterestRate: number): string {
  return annualInterestRate === 0
    ? '0% p.a. (interest-free)'
    : `${annualInterestRate}% p.a.`
}

/**
 * Live EMI result panel. Renders only values derived from shared state and the
 * pure loan engine — nothing here is stored or hardcoded.
 */
export function LoanSummaryCard({ evaluation, isSample }: LoanSummaryCardProps) {
  const { principal, summary } = evaluation
  const sourceLabel = principal.isManualOverride
    ? 'Manual override — user-entered amount'
    : 'Linked to education cost'
  const sourceShortLabel = principal.isManualOverride ? 'Manual override' : 'Linked to education cost'

  return (
    <section
      aria-labelledby="loan-summary-heading"
      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
    >
      <div className="bg-navy px-5 pb-6 pt-5 text-white sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="loan-summary-heading"
            className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-200"
          >
            Estimated monthly EMI
          </h2>
          {isSample ? <SampleBadge /> : null}
        </div>

        {summary ? (
          <>
            <p
              className="mt-3 flex flex-wrap items-baseline gap-x-2 text-white"
              aria-live="polite"
              aria-atomic="true"
            >
              <span
                id="emi-value"
                className="text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl"
              >
                {formatINR(summary.monthlyEmi)}
              </span>
              <span className="text-sm font-medium text-blue-100/80">/ month</span>
            </p>
            <p className="mt-2 text-xs leading-5 text-blue-100/80">
              {summary.principal > 0
                ? `${formatMonths(summary.tenureMonths)} of EMIs at ${formatRateLabel(summary.annualInterestRate)} · ${sourceShortLabel}`
                : `No EMI is due because the loan principal is ₹0 · ${sourceShortLabel}`}
            </p>
            {summary.moratoriumMonths > 0 ? (
              <p className="mt-1 text-xs leading-5 text-blue-100/80">
                A {summary.moratoriumMonths}-month moratorium runs before the first EMI and is not
                counted in the repayment tenure.
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-white/70 sm:text-4xl">
              —
            </p>
            <p className="mt-2 text-xs leading-5 text-amber-200">
              EMI is paused until the highlighted inputs are valid.
            </p>
          </>
        )}
      </div>

      {summary ? (
        <div className="space-y-5 p-5 sm:p-6">
          <dl className="divide-y divide-line/70 border-y border-line/70">
            <SummaryRow
              label="Loan principal"
              detail={sourceLabel}
              value={formatINR(summary.principal)}
            />
            {summary.moratoriumTreatment === 'simple-interest-estimate' ? (
              <>
                <SummaryRow
                  label="Moratorium interest"
                  detail="Simple estimate added to principal before EMI"
                  value={`+ ${formatINR(summary.moratoriumInterest)}`}
                />
                <SummaryRow
                  label="Repayment principal"
                  detail="Loan principal + moratorium interest"
                  value={formatINR(summary.repaymentPrincipal)}
                />
              </>
            ) : null}
            <SummaryRow
              label="Total interest"
              detail={
                summary.principal <= 0
                  ? 'No loan, so no interest'
                  : summary.moratoriumInterest > 0
                    ? `Includes ${formatINR(summary.moratoriumInterest)} moratorium interest`
                    : 'Interest cost over the repayment tenure'
              }
              value={formatINR(summary.totalInterest)}
            />
          </dl>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-soft px-3.5 py-3">
            <p className="text-sm font-semibold text-brand-strong">Total repayment</p>
            <p
              id="total-repayment-value"
              className="min-w-0 break-words text-right text-base font-semibold tabular-nums text-brand-strong"
            >
              {formatINR(summary.totalRepayment)}
            </p>
          </div>

          <PrincipalVsInterestBar
            principal={summary.principal}
            interest={summary.totalInterest}
            totalRepayment={summary.totalRepayment}
          />

          <dl className="space-y-1.5 border-t border-line/70 pt-4 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-ink-muted">Repayment duration</dt>
              <dd className="min-w-0 text-right font-medium tabular-nums text-ink">
                {summary.principal > 0
                  ? `${formatMonths(summary.tenureMonths)} (${formatDuration(summary.tenureYears)})`
                  : 'No payments due'}
              </dd>
            </div>
            {summary.moratoriumMonths > 0 ? (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-ink-muted">Moratorium</dt>
                  <dd className="min-w-0 text-right font-medium tabular-nums text-ink">
                    {formatMonths(summary.moratoriumMonths)} before first EMI
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-ink-muted">Total time to repay</dt>
                  <dd className="min-w-0 text-right font-medium tabular-nums text-ink">
                    {formatMonths(summary.tenureMonths + summary.moratoriumMonths)} including
                    moratorium
                  </dd>
                </div>
              </>
            ) : null}
          </dl>

          <p className="border-t border-line/70 pt-4 text-xs leading-5 text-ink-muted">
            {principal.isManualOverride
              ? 'Loan principal is a manual override — a user-entered amount that is not forced to match the education cost requirement.'
              : 'Loan principal is linked to total education cost minus student contribution.'}{' '}
            Estimates only, not a lender offer. Assumptions and method are listed below.
          </p>
        </div>
      ) : (
        <div className="space-y-3 p-5 sm:p-6">
          <dl className="divide-y divide-line/70 border-y border-line/70">
            <SummaryRow
              label="Total interest"
              detail="Waiting for valid inputs"
              value="—"
            />
            <SummaryRow
              label="Total repayment"
              detail="Waiting for valid inputs"
              value="—"
            />
          </dl>
          <p
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm leading-6 text-amber-900"
          >
            Your EMI estimate will appear here once the highlighted inputs are valid.{' '}
            {getPausedReason(evaluation)}
          </p>
        </div>
      )}
    </section>
  )
}
