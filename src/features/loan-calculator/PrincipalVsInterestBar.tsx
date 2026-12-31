import { formatINR } from '../../lib/currency'

interface PrincipalVsInterestBarProps {
  principal: number
  interest: number
  totalRepayment: number
}

function sharePercent(part: number, total: number): number {
  if (total <= 0 || part <= 0) {
    return 0
  }
  return (part / total) * 100
}

function formatShare(percent: number): string {
  return `${percent.toFixed(1)}%`
}

/**
 * Accessible stacked-bar visual for how total repayment splits between the
 * original principal and total interest. The bar itself is decorative and
 * carries a text summary for assistive tech; the legend is real text.
 */
export function PrincipalVsInterestBar({
  principal,
  interest,
  totalRepayment,
}: PrincipalVsInterestBarProps) {
  const principalShare = sharePercent(principal, totalRepayment)
  const interestShare = sharePercent(interest, totalRepayment)

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold text-ink">Principal vs interest</h3>
        <p className="text-xs text-ink-muted">Share of total repayment</p>
      </div>

      <div
        role="img"
        aria-label={`Principal ${formatINR(principal)} (${formatShare(principalShare)}) and interest ${formatINR(interest)} (${formatShare(interestShare)}) of total repayment ${formatINR(totalRepayment)}.`}
        className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-surface-subtle ring-1 ring-line"
      >
        {principalShare > 0 ? (
          <div className="h-full bg-brand" style={{ width: `${principalShare}%` }} />
        ) : null}
        {interestShare > 0 ? (
          <div className="h-full bg-amber-400" style={{ width: `${interestShare}%` }} />
        ) : null}
      </div>

      <ul className="mt-3 space-y-2">
        <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
          <span className="flex items-center gap-2 text-ink-muted">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
            Principal
          </span>
          <span className="font-medium tabular-nums text-ink">
            {formatINR(principal)}{' '}
            <span className="text-xs font-normal text-ink-muted">
              ({formatShare(principalShare)})
            </span>
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
          <span className="flex items-center gap-2 text-ink-muted">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400"
            />
            Interest
          </span>
          <span className="font-medium tabular-nums text-ink">
            {formatINR(interest)}{' '}
            <span className="text-xs font-normal text-ink-muted">
              ({formatShare(interestShare)})
            </span>
          </span>
        </li>
      </ul>
    </div>
  )
}
