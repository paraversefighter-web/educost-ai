import type {
  LoanCalculationInputs,
  LoanPrincipalMode,
  MoratoriumTreatment,
  StudentScenario,
} from '../../types/finance'
import {
  hasEducationCostErrors,
  hasLoanValidationErrors,
  validateEducationCostInputs,
  validateLoanInputs,
  validateLoanPrincipal,
  validateMoneyAmount,
  type LoanValidationErrors,
} from '../validation'
import { calculateEducationCost } from './educationCost'

/**
 * Required disclosure for the simplified moratorium treatment. The wording is
 * fixed by the calculation specification so every surface shows the same note.
 */
export const MORATORIUM_SIMPLE_INTEREST_DISCLOSURE =
  'Simplified estimate. Actual moratorium interest, compounding, disbursement timing and capitalization depend on lender terms.'

export interface AmortizationRow {
  /** Repayment month, starting at 1 after any moratorium period. */
  month: number
  openingBalance: number
  payment: number
  interest: number
  principal: number
  closingBalance: number
}

export interface YearlyAmortizationRow {
  year: number
  /** Number of scheduled payments in this year (the last year may be partial). */
  months: number
  openingBalance: number
  payment: number
  interest: number
  principal: number
  closingBalance: number
}

export interface LoanSummary {
  /** Original principal used for the calculation (before moratorium interest). */
  principal: number
  annualInterestRate: number
  tenureYears: number
  /** Number of months in the selected repayment tenure (`tenureYears × 12`). */
  tenureMonths: number
  moratoriumMonths: number
  moratoriumTreatment: MoratoriumTreatment
  /** Simple moratorium interest added to the repayment principal (0 for `none`). */
  moratoriumInterest: number
  /** Principal used for EMI and the schedule = principal + moratoriumInterest. */
  repaymentPrincipal: number
  /** Reducing-balance monthly EMI. */
  monthlyEmi: number
  /** Number of scheduled monthly payments (0 when the principal is zero). */
  repaymentMonths: number
  /** Interest accrued during the repayment schedule only. */
  scheduleInterest: number
  /** Total interest = moratorium interest + schedule interest = total repayment − principal. */
  totalInterest: number
  /** Total repayment = monthly EMI × tenure months. */
  totalRepayment: number
  schedule: AmortizationRow[]
  /** Exact simplified-moratorium disclosure when that treatment is selected. */
  moratoriumDisclosure: string | null
}

export interface LoanPrincipalResolution {
  mode: LoanPrincipalMode
  isManualOverride: boolean
  educationCostValid: boolean
  /** Total education cost when the cost inputs are valid; otherwise null. */
  totalEducationCost: number | null
  contributionError: string | null
  /** max(0, total education cost − student contribution) when both are valid. */
  requiredLoanPrincipal: number | null
  /** Principal actually used for EMI, or null when it cannot be resolved. */
  effectivePrincipal: number | null
  /** Why the linked requirement is unavailable or unsupported (linked mode only). */
  linkedError: string | null
  /** Why the manual principal is invalid (manual mode only). */
  manualPrincipalError: string | null
}

export interface ScenarioLoanEvaluation {
  principal: LoanPrincipalResolution
  /** Mode-aware field errors for the loan terms and the entered manual principal. */
  errors: LoanValidationErrors
  canCalculate: boolean
  summary: LoanSummary | null
}

function ensureFinite(value: number, label: string): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${label} is not a finite number.`)
  }
  return value
}

function calculateMonthlyEmi(
  repaymentPrincipal: number,
  monthlyRate: number,
  months: number,
): number {
  if (repaymentPrincipal <= 0) {
    return 0
  }
  if (monthlyRate === 0) {
    return repaymentPrincipal / months
  }

  // `log1p`/`expm1` keep the formula accurate for very small positive rates
  // where `(1 + r) ** n - 1` would lose precision or round to zero.
  const exponent = months * Math.log1p(monthlyRate)
  const growth = Math.exp(exponent)
  return (repaymentPrincipal * monthlyRate * growth) / Math.expm1(exponent)
}

/**
 * Builds the reducing-balance schedule. Full precision is kept in every row.
 * The final payment is adjusted to clear any remaining balance so floating
 * point drift can never leave a negative or positive residual.
 */
function buildSchedule(
  repaymentPrincipal: number,
  monthlyRate: number,
  monthlyEmi: number,
  months: number,
): AmortizationRow[] {
  const schedule: AmortizationRow[] = []
  let balance = repaymentPrincipal

  for (let month = 1; month <= months; month += 1) {
    const openingBalance = ensureFinite(balance, 'Opening balance')
    const interest = ensureFinite(openingBalance * monthlyRate, 'Monthly interest')

    let payment: number
    let principalPaid: number
    let closingBalance: number

    if (month === months) {
      // Final payment clears the remaining balance exactly.
      payment = openingBalance + interest
      principalPaid = openingBalance
      closingBalance = 0
    } else {
      payment = monthlyEmi
      principalPaid = payment - interest
      closingBalance = Math.max(0, openingBalance - principalPaid)
    }

    ensureFinite(payment, 'Monthly payment')
    ensureFinite(principalPaid, 'Monthly principal')
    ensureFinite(closingBalance, 'Closing balance')

    schedule.push({
      month,
      openingBalance,
      payment,
      interest,
      principal: principalPaid,
      closingBalance,
    })
    balance = closingBalance
  }

  return schedule
}

/**
 * Pure loan engine: reducing-balance EMI, moratorium treatment and schedule.
 *
 * - Zero principal produces zero totals and an empty schedule.
 * - Zero interest produces EMI = repayment principal / months.
 * - `simple-interest-estimate` adds P × annual rate × (months / 12) to the
 *   repayment principal before the standard EMI formula.
 *
 * Invalid inputs (negative/non-finite values, rate or tenure beyond supported
 * limits, unsupported moratorium treatment, or tenure not in whole months)
 * throw a RangeError. UI callers validate first so they can display messages.
 */
export function calculateLoan(inputs: LoanCalculationInputs): LoanSummary {
  const errors = validateLoanInputs(inputs)
  if (hasLoanValidationErrors(errors)) {
    throw new RangeError('Loan inputs are invalid.')
  }

  const principal = inputs.principal
  const annualRate = inputs.annualInterestRate / 100
  const monthlyRate = annualRate / 12
  const tenureMonths = Math.round(inputs.tenureYears * 12)
  const moratoriumMonths = inputs.moratoriumMonths
  const usesSimpleMoratorium = inputs.moratoriumTreatment === 'simple-interest-estimate'

  const moratoriumInterest =
    usesSimpleMoratorium && principal > 0
      ? principal * annualRate * (moratoriumMonths / 12)
      : 0
  const repaymentPrincipal = principal + moratoriumInterest

  const monthlyEmi =
    principal > 0
      ? calculateMonthlyEmi(repaymentPrincipal, monthlyRate, tenureMonths)
      : 0
  const totalRepayment = monthlyEmi * tenureMonths
  // Interest can never be negative. At 0% the floating-point product
  // `(P / n) * n` can land a few ulps below P (e.g. 1,000 over 12 months), so
  // clamp that drift to zero instead of reporting tiny negative interest.
  const totalInterest = principal > 0 ? Math.max(0, totalRepayment - principal) : 0
  const scheduleInterest = totalInterest - moratoriumInterest

  const schedule =
    principal > 0
      ? buildSchedule(repaymentPrincipal, monthlyRate, monthlyEmi, tenureMonths)
      : []

  ensureFinite(moratoriumInterest, 'Moratorium interest')
  ensureFinite(repaymentPrincipal, 'Repayment principal')
  ensureFinite(monthlyEmi, 'Monthly EMI')
  ensureFinite(totalRepayment, 'Total repayment')
  ensureFinite(totalInterest, 'Total interest')
  ensureFinite(scheduleInterest, 'Schedule interest')

  return {
    principal,
    annualInterestRate: inputs.annualInterestRate,
    tenureYears: inputs.tenureYears,
    tenureMonths,
    moratoriumMonths,
    moratoriumTreatment: inputs.moratoriumTreatment,
    moratoriumInterest,
    repaymentPrincipal,
    monthlyEmi,
    repaymentMonths: schedule.length,
    scheduleInterest,
    totalInterest,
    totalRepayment,
    schedule,
    moratoriumDisclosure: usesSimpleMoratorium
      ? MORATORIUM_SIMPLE_INTEREST_DISCLOSURE
      : null,
  }
}

/**
 * Aggregates monthly schedule rows into calendar-style repayment years
 * (months 1–12 = year 1, 13–24 = year 2, and so on). The final year may cover
 * fewer than 12 months when the tenure is not a whole number of years.
 */
export function summarizeScheduleByYear(
  schedule: readonly AmortizationRow[],
): YearlyAmortizationRow[] {
  const years: YearlyAmortizationRow[] = []

  for (const row of schedule) {
    const year = Math.ceil(row.month / 12)
    const current = years[years.length - 1]

    if (!current || current.year !== year) {
      years.push({
        year,
        months: 1,
        openingBalance: row.openingBalance,
        payment: row.payment,
        interest: row.interest,
        principal: row.principal,
        closingBalance: row.closingBalance,
      })
    } else {
      current.months += 1
      current.payment += row.payment
      current.interest += row.interest
      current.principal += row.principal
      current.closingBalance = row.closingBalance
    }
  }

  return years
}

/** max(0, total education cost − student contribution). */
export function calculateRequiredLoanPrincipal(
  totalEducationCost: number,
  studentContribution: number,
): number {
  if (!Number.isFinite(totalEducationCost) || totalEducationCost < 0) {
    throw new RangeError('Total education cost must be a finite non-negative number.')
  }
  if (!Number.isFinite(studentContribution) || studentContribution < 0) {
    throw new RangeError('Student contribution must be a finite non-negative number.')
  }

  return Math.max(0, totalEducationCost - studentContribution)
}

/**
 * Resolves which principal the loan calculator should use. Linked mode derives
 * the requirement from shared cost inputs; manual mode uses the stored,
 * user-entered override and never silently replaces it with the requirement.
 */
export function resolveLoanPrincipal(scenario: StudentScenario): LoanPrincipalResolution {
  const { loan, durationYears, expenses, studentContribution } = scenario
  const educationErrors = validateEducationCostInputs(durationYears, expenses)
  const educationCostValid = !hasEducationCostErrors(educationErrors)
  const contributionError = validateMoneyAmount(studentContribution)
  const contributionValid = contributionError === null

  const totalEducationCost = educationCostValid
    ? calculateEducationCost(durationYears, expenses).totalEducationCost
    : null

  const requiredLoanPrincipal =
    totalEducationCost !== null && contributionValid
      ? calculateRequiredLoanPrincipal(totalEducationCost, studentContribution)
      : null

  if (loan.principalMode === 'manual') {
    const manualPrincipalError = validateLoanPrincipal(loan.principal)

    return {
      mode: 'manual',
      isManualOverride: true,
      educationCostValid,
      totalEducationCost,
      contributionError,
      requiredLoanPrincipal,
      effectivePrincipal: manualPrincipalError === null ? loan.principal : null,
      linkedError: null,
      manualPrincipalError,
    }
  }

  let linkedError: string | null = null
  if (requiredLoanPrincipal === null) {
    const costMissing = !educationCostValid
    const contributionMissing = !contributionValid

    if (costMissing && contributionMissing) {
      linkedError =
        'Education cost inputs and student contribution need attention before the linked principal can be calculated.'
    } else if (costMissing) {
      linkedError =
        'Education cost inputs need attention before the linked principal can be calculated.'
    } else {
      linkedError = 'Enter a valid student contribution to calculate the linked principal.'
    }
  } else if (validateLoanPrincipal(requiredLoanPrincipal) !== null) {
    linkedError =
      'The estimated loan requirement is larger than this calculator supports. Lower education costs or increase student contribution.'
  }

  const effectivePrincipal =
    requiredLoanPrincipal !== null && validateLoanPrincipal(requiredLoanPrincipal) === null
      ? requiredLoanPrincipal
      : null

  return {
    mode: 'linked',
    isManualOverride: false,
    educationCostValid,
    totalEducationCost,
    contributionError,
    requiredLoanPrincipal,
    effectivePrincipal,
    linkedError,
    manualPrincipalError: null,
  }
}

/**
 * One-stop derived evaluation shared by the Loan Calculator, Overview and
 * later modules so every surface uses identical effective principal and EMI.
 */
export function evaluateScenarioLoan(scenario: StudentScenario): ScenarioLoanEvaluation {
  const principal = resolveLoanPrincipal(scenario)
  const rawErrors = validateLoanInputs(scenario.loan)
  const errors: LoanValidationErrors = {
    ...rawErrors,
    // In linked mode the stored principal is only a placeholder and is ignored.
    principal: principal.mode === 'manual' ? rawErrors.principal : null,
  }

  const effectivePrincipal = principal.effectivePrincipal
  const canCalculate =
    effectivePrincipal !== null && !hasLoanValidationErrors(errors)

  const summary = canCalculate
    ? calculateLoan({
        principal: effectivePrincipal,
        annualInterestRate: scenario.loan.annualInterestRate,
        tenureYears: scenario.loan.tenureYears,
        moratoriumMonths: scenario.loan.moratoriumMonths,
        moratoriumTreatment: scenario.loan.moratoriumTreatment,
      })
    : null

  return { principal, errors, canCalculate, summary }
}
