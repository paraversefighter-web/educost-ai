import {
  MORATORIUM_SIMPLE_INTEREST_DISCLOSURE,
  type LoanPrincipalResolution,
} from '../../lib/calculations/loan'
import { formatINR } from '../../lib/currency'
import type { LoanInputs } from '../../types/finance'

interface LoanAssumptionsProps {
  principal: LoanPrincipalResolution
  loan: LoanInputs
}

const TERM = 'text-sm font-semibold text-ink'
const DETAIL = 'mt-1 text-sm leading-6 text-ink-muted'

/**
 * Explains every formula and assumption behind the estimate, including the
 * fixed simplified-moratorium disclosure when that option is selected.
 */
export function LoanAssumptions({ principal, loan }: LoanAssumptionsProps) {
  const isSimpleMoratorium = loan.moratoriumTreatment === 'simple-interest-estimate'
  const effectivePrincipal = principal.effectivePrincipal
  const requirement = principal.requiredLoanPrincipal

  return (
    <section
      aria-labelledby="assumptions-heading"
      className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex gap-3.5 border-b border-line/80 pb-4">
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 7.5h.01" />
          </svg>
        </span>
        <div className="min-w-0">
          <h2 id="assumptions-heading" className="text-base font-semibold text-ink">
            Assumptions &amp; method
          </h2>
          <p className="mt-0.5 text-sm leading-6 text-ink-muted">
            How this estimate is calculated, and what it does not include.
          </p>
        </div>
      </div>

      {isSimpleMoratorium ? (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
          <p className="text-sm font-semibold text-amber-900">Moratorium assumption</p>
          <p className="mt-1 text-sm leading-6 text-amber-900/90">
            {MORATORIUM_SIMPLE_INTEREST_DISCLOSURE}
          </p>
        </div>
      ) : null}

      <dl className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2">
        <div>
          <dt className={TERM}>Loan principal source</dt>
          <dd className={DETAIL}>
            {principal.isManualOverride ? (
              <>
                Manual override: EMI uses the user-entered loan principal
                {effectivePrincipal !== null ? ` of ${formatINR(effectivePrincipal)}` : ''}, not
                the cost-based requirement
                {requirement !== null ? ` of ${formatINR(requirement)}` : ''}. It is never forced
                to match the education cost.
              </>
            ) : (
              <>
                Linked to your shared scenario: max(0, total education cost − student
                contribution)
                {effectivePrincipal !== null ? ` = ${formatINR(effectivePrincipal)}` : ''}.
                Changes to education costs or student contribution update the principal
                automatically.
              </>
            )}
          </dd>
        </div>

        <div>
          <dt className={TERM}>Reducing-balance EMI</dt>
          <dd className={DETAIL}>
            Monthly rate r = annual interest rate ÷ 12; n = tenure in years × 12. When r &gt; 0,
            EMI = P × r × (1 + r)<sup>n</sup> ÷ ((1 + r)<sup>n</sup> − 1), where P is the
            repayment principal. At 0% interest, EMI = P ÷ n. With zero principal, EMI and
            totals are ₹0.
          </dd>
        </div>

        <div>
          <dt className={TERM}>Schedule &amp; rounding</dt>
          <dd className={DETAIL}>
            Each month, interest = opening balance × r, and the payment covers that interest
            before reducing principal. The final payment is adjusted to clear the remaining
            balance so it never goes negative. Calculations keep full precision; displayed
            amounts are rounded to the nearest rupee.
          </dd>
        </div>

        <div>
          <dt className={TERM}>Moratorium treatment</dt>
          <dd className={DETAIL}>
            {isSimpleMoratorium ? (
              <>
                Simple interest estimate: loan principal × annual interest rate × (moratorium
                months ÷ 12) is added to the loan principal before the standard EMI calculation.
                Moratorium months are not included in the selected repayment tenure or the
                monthly schedule, and compounding is not modelled.
              </>
            ) : (
              <>
                None: no moratorium interest is added to the loan principal in this estimate. A
                moratorium period shown before the first EMI does not change EMI or totals under
                this option. Actual lender moratorium rules vary.
              </>
            )}
          </dd>
        </div>

        <div>
          <dt className={TERM}>Totals &amp; duration</dt>
          <dd className={DETAIL}>
            Total repayment = monthly EMI × number of monthly payments. Total interest = total
            repayment − loan principal, so it includes any moratorium interest added above.
            Repayment duration shows the EMI tenure separately from any moratorium period before
            the first EMI.
          </dd>
        </div>

        <div>
          <dt className={TERM}>Estimates only</dt>
          <dd className={DETAIL}>
            These figures are illustrative estimates, not a lender offer, credit decision or
            financial advice. Actual interest rates, processing fees, insurance, prepayment
            rules and moratorium terms depend on the lender.
          </dd>
        </div>
      </dl>
    </section>
  )
}
