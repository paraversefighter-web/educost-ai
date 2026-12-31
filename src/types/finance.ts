/**
 * Shared data model for EduCost AI (source of truth for scenario state).
 *
 * Derived values — annual recurring cost, total education cost, required loan
 * principal, EMI, total interest, total repayment, EMI-to-income ratio and
 * comparison ranking — are never stored here. They are computed from these
 * inputs by pure functions.
 */

export type DataSource = 'user-entered' | 'sample'
export type LoanPrincipalMode = 'linked' | 'manual'
export type MoratoriumTreatment = 'none' | 'simple-interest-estimate'
export type AdvisorRole = 'user' | 'assistant'

export interface ExpenseInputs {
  tuitionPerYear: number
  accommodationPerYear: number
  foodPerYear: number
  transportPerYear: number
  booksAndEquipmentPerYear: number
  otherPerYear: number
  oneTimeCosts: number
}

export interface EducationOption {
  id: string
  institutionName: string
  courseName: string
  durationYears: number
  expenses: ExpenseInputs
  dataSource: DataSource
}

export interface LoanInputs {
  /**
   * Manual loan amount. Only used when `principalMode` is `'manual'`; while
   * `'linked'`, the effective principal is derived from education cost minus
   * student contribution and this field stays at 0.
   */
  principal: number
  /**
   * `'linked'` derives the loan principal from the shared education cost and
   * student contribution. `'manual'` is an explicit user-entered override.
   */
  principalMode: LoanPrincipalMode
  annualInterestRate: number
  tenureYears: number
  moratoriumMonths: number
  moratoriumTreatment: MoratoriumTreatment
}

/** Loan terms after the effective principal has been resolved. */
export type LoanCalculationInputs = Omit<LoanInputs, 'principalMode'>

export interface StudentScenario {
  institutionName: string
  courseName: string
  durationYears: number
  expenses: ExpenseInputs
  studentContribution: number
  /** `null` or omitted means unknown; it is distinct from a zero income. */
  expectedMonthlyIncome?: number | null
  loan: LoanInputs
  /** `sample` marks illustrative data; any user edit switches this to `user-entered`. */
  dataSource: DataSource
}

export interface AdvisorMessage {
  id: string
  role: AdvisorRole
  content: string
  createdAt: number
  /** Optional flag to indicate this is a retry/error message */
  isRetry?: boolean
}

export interface AppState {
  scenario: StudentScenario
  comparisonOptions: EducationOption[]
  advisorMessages: AdvisorMessage[]
}
