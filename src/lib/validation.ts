import type {
  DataSource,
  EducationOption,
  ExpenseInputs,
  LoanCalculationInputs,
  LoanInputs,
  LoanPrincipalMode,
  MoratoriumTreatment,
  StudentScenario,
} from '../types/finance'

/** Upper bounds that keep arithmetic finite and within a sensible prototype range. */
export const MAX_MONEY_AMOUNT = 1_000_000_000_000
export const MAX_COURSE_DURATION_YEARS = 15
export const MAX_INTEREST_RATE_PERCENT = 30
export const MAX_LOAN_TENURE_YEARS = 50
export const MAX_MORATORIUM_MONTHS = 120
export const MAX_COMPARISON_OPTIONS = 3

export const EXPENSE_FIELDS = [
  'tuitionPerYear',
  'accommodationPerYear',
  'foodPerYear',
  'transportPerYear',
  'booksAndEquipmentPerYear',
  'otherPerYear',
  'oneTimeCosts',
] as const satisfies readonly (keyof ExpenseInputs)[]

export type ExpenseField = (typeof EXPENSE_FIELDS)[number]

export const ANNUAL_EXPENSE_FIELDS = [
  'tuitionPerYear',
  'accommodationPerYear',
  'foodPerYear',
  'transportPerYear',
  'booksAndEquipmentPerYear',
  'otherPerYear',
] as const satisfies readonly Exclude<ExpenseField, 'oneTimeCosts'>[]

export type AnnualExpenseField = (typeof ANNUAL_EXPENSE_FIELDS)[number]

export type ExpenseValidationErrors = Record<ExpenseField, string | null>

export interface EducationCostValidationErrors {
  durationYears: string | null
  expenses: ExpenseValidationErrors
}

/** Returns an error message for an invalid non-negative money amount, or `null`. */
export function validateMoneyAmount(value: number): string | null {
  if (!Number.isFinite(value)) {
    return 'Enter a valid amount.'
  }
  if (value < 0) {
    return 'Amount cannot be negative.'
  }
  if (value > MAX_MONEY_AMOUNT) {
    return 'Amount is larger than this calculator supports.'
  }
  return null
}

export function validateDurationYears(durationYears: number): string | null {
  if (!Number.isFinite(durationYears)) {
    return 'Enter a valid course duration.'
  }
  if (durationYears <= 0) {
    return 'Course duration must be greater than 0 years.'
  }
  if (durationYears > MAX_COURSE_DURATION_YEARS) {
    return `Course duration must be ${MAX_COURSE_DURATION_YEARS} years or less.`
  }
  return null
}

export function validateExpenseInputs(expenses: ExpenseInputs): ExpenseValidationErrors {
  const errors: ExpenseValidationErrors = {
    tuitionPerYear: null,
    accommodationPerYear: null,
    foodPerYear: null,
    transportPerYear: null,
    booksAndEquipmentPerYear: null,
    otherPerYear: null,
    oneTimeCosts: null,
  }

  for (const field of EXPENSE_FIELDS) {
    errors[field] = validateMoneyAmount(expenses[field])
  }

  return errors
}

export function validateEducationCostInputs(
  durationYears: number,
  expenses: ExpenseInputs,
): EducationCostValidationErrors {
  return {
    durationYears: validateDurationYears(durationYears),
    expenses: validateExpenseInputs(expenses),
  }
}

export function hasEducationCostErrors(errors: EducationCostValidationErrors): boolean {
  return (
    errors.durationYears !== null ||
    EXPENSE_FIELDS.some((field) => errors.expenses[field] !== null)
  )
}

export type LoanValidationField =
  | 'principal'
  | 'annualInterestRate'
  | 'tenureYears'
  | 'moratoriumMonths'
  | 'moratoriumTreatment'

export type LoanValidationErrors = Record<LoanValidationField, string | null>

export const LOAN_VALIDATION_FIELDS = [
  'principal',
  'annualInterestRate',
  'tenureYears',
  'moratoriumMonths',
  'moratoriumTreatment',
] as const satisfies readonly LoanValidationField[]

/** Whole-month tolerance for floating-point year conversions such as 1.5 × 12. */
const WHOLE_MONTH_TOLERANCE = 1e-9

export function validateLoanPrincipal(principal: number): string | null {
  if (!Number.isFinite(principal)) {
    return 'Enter a valid loan principal.'
  }
  if (principal < 0) {
    return 'Loan principal cannot be negative.'
  }
  if (principal > MAX_MONEY_AMOUNT) {
    return 'Loan principal is larger than this calculator supports.'
  }
  return null
}

export function validateAnnualInterestRate(annualInterestRate: number): string | null {
  if (!Number.isFinite(annualInterestRate)) {
    return 'Enter a valid interest rate.'
  }
  if (annualInterestRate < 0) {
    return 'Interest rate cannot be negative.'
  }
  if (annualInterestRate > MAX_INTEREST_RATE_PERCENT) {
    return `Interest rate must be ${MAX_INTEREST_RATE_PERCENT}% or less.`
  }
  return null
}

export function validateLoanTenureYears(tenureYears: number): string | null {
  if (!Number.isFinite(tenureYears)) {
    return 'Enter a valid repayment tenure.'
  }
  if (tenureYears <= 0) {
    return 'Repayment tenure must be greater than 0 years.'
  }
  if (tenureYears > MAX_LOAN_TENURE_YEARS) {
    return `Repayment tenure must be ${MAX_LOAN_TENURE_YEARS} years or less.`
  }

  const months = tenureYears * 12
  if (Math.abs(months - Math.round(months)) > WHOLE_MONTH_TOLERANCE) {
    return 'Repayment tenure must be a whole number of months.'
  }
  return null
}

export function validateMoratoriumMonths(moratoriumMonths: number): string | null {
  if (!Number.isFinite(moratoriumMonths)) {
    return 'Enter a valid number of moratorium months.'
  }
  if (moratoriumMonths < 0) {
    return 'Moratorium months cannot be negative.'
  }
  if (!Number.isInteger(moratoriumMonths)) {
    return 'Moratorium months must be a whole number.'
  }
  if (moratoriumMonths > MAX_MORATORIUM_MONTHS) {
    return `Moratorium months must be ${MAX_MORATORIUM_MONTHS} or less.`
  }
  return null
}

export function validateLoanInputs(loan: LoanCalculationInputs): LoanValidationErrors {
  return {
    principal: validateLoanPrincipal(loan.principal),
    annualInterestRate: validateAnnualInterestRate(loan.annualInterestRate),
    tenureYears: validateLoanTenureYears(loan.tenureYears),
    moratoriumMonths: validateMoratoriumMonths(loan.moratoriumMonths),
    moratoriumTreatment: isMoratoriumTreatment(loan.moratoriumTreatment)
      ? null
      : 'Choose a supported moratorium treatment.',
  }
}

export function hasLoanValidationErrors(errors: LoanValidationErrors): boolean {
  return LOAN_VALIDATION_FIELDS.some((field) => errors[field] !== null)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDataSource(value: unknown): value is DataSource {
  return value === 'user-entered' || value === 'sample'
}

export function isLoanPrincipalMode(value: unknown): value is LoanPrincipalMode {
  return value === 'linked' || value === 'manual'
}

function isMoratoriumTreatment(value: unknown): value is MoratoriumTreatment {
  return value === 'none' || value === 'simple-interest-estimate'
}

function isValidMoneyNumber(value: unknown): value is number {
  return typeof value === 'number' && validateMoneyAmount(value) === null
}

export function isValidExpenseInputs(value: unknown): value is ExpenseInputs {
  if (!isRecord(value)) {
    return false
  }

  return EXPENSE_FIELDS.every((field) => isValidMoneyNumber(value[field]))
}

export function isValidLoanInputs(value: unknown): value is LoanInputs {
  if (!isRecord(value)) {
    return false
  }

  const {
    principal,
    principalMode,
    annualInterestRate,
    tenureYears,
    moratoriumMonths,
    moratoriumTreatment,
  } = value

  if (!isLoanPrincipalMode(principalMode) || typeof principal !== 'number') {
    return false
  }
  if (validateLoanPrincipal(principal) !== null) {
    return false
  }
  if (
    typeof annualInterestRate !== 'number' ||
    validateAnnualInterestRate(annualInterestRate) !== null
  ) {
    return false
  }
  if (typeof tenureYears !== 'number' || validateLoanTenureYears(tenureYears) !== null) {
    return false
  }
  if (
    typeof moratoriumMonths !== 'number' ||
    validateMoratoriumMonths(moratoriumMonths) !== null
  ) {
    return false
  }

  return isMoratoriumTreatment(moratoriumTreatment)
}

export function isValidStudentScenario(value: unknown): value is StudentScenario {
  if (!isRecord(value)) {
    return false
  }

  if (
    typeof value.institutionName !== 'string' ||
    typeof value.courseName !== 'string' ||
    typeof value.durationYears !== 'number' ||
    validateDurationYears(value.durationYears) !== null
  ) {
    return false
  }
  if (!isValidExpenseInputs(value.expenses) || !isValidMoneyNumber(value.studentContribution)) {
    return false
  }

  const income = value.expectedMonthlyIncome
  const hasValidIncome =
    income === undefined || income === null || isValidMoneyNumber(income)
  if (!hasValidIncome) {
    return false
  }

  return (
    isValidLoanInputs(value.loan) && isDataSource(value.dataSource)
  )
}

export function isValidEducationOption(value: unknown): value is EducationOption {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.institutionName === 'string' &&
    typeof value.courseName === 'string' &&
    typeof value.durationYears === 'number' &&
    validateDurationYears(value.durationYears) === null &&
    isValidExpenseInputs(value.expenses) &&
    isDataSource(value.dataSource)
  )
}
