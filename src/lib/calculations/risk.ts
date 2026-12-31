import type {
  StudentScenario,
} from '../../types/finance'
import type { EducationCostBreakdown } from './educationCost'
import type { ScenarioLoanEvaluation } from './loan'
import { calculateEducationCost } from './educationCost'
import { evaluateScenarioLoan } from './loan'
import { validateEducationCostInputs } from '../validation'
import { formatINR } from '../currency'

/**
 * Risk observation categories for the financial risk report.
 * Each observation has a severity level and a human-readable explanation.
 */
export type RiskSeverity = 'info' | 'warning' | 'concern'

export interface RiskObservation {
  /** Short label for the observation. */
  label: string
  /** Detailed explanation including the rule that triggered it. */
  explanation: string
  /** Severity level for visual prioritization. */
  severity: RiskSeverity
  /** Optional numeric value for reference (e.g., ratio percentage). */
  value?: number
}

/**
 * Complete risk assessment result for a scenario.
 */
export interface RiskAssessment {
  /** Overall risk classification derived from individual observations. */
  overallRisk: 'low' | 'moderate' | 'high'
  /** Individual risk observations with severity and explanations. */
  observations: RiskObservation[]
  /** Whether the assessment has any missing data that affects completeness. */
  hasIncompleteData: boolean
  /** Missing data fields that affect the assessment. */
  missingFields: string[]
}

/**
 * Evaluates the EMI-to-income ratio risk.
 * Only calculated when expected monthly income is known and > 0.
 */
function assessEmiToIncomeRatio(
  monthlyEmi: number,
  expectedMonthlyIncome: number | null
): RiskObservation | null {
  if (expectedMonthlyIncome === null || expectedMonthlyIncome <= 0) {
    return null
  }

  const ratio = (monthlyEmi / expectedMonthlyIncome) * 100
  let severity: RiskSeverity = 'info'
  let label = 'EMI-to-income ratio'

  if (ratio > 50) {
    severity = 'concern'
    label = 'High EMI-to-income ratio'
  } else if (ratio > 30) {
    severity = 'warning'
    label = 'Elevated EMI-to-income ratio'
  }

  return {
    label,
    explanation:
      `Your monthly EMI of ${formatINR(monthlyEmi)} is ${ratio.toFixed(1)}% of your expected monthly income of ${formatINR(expectedMonthlyIncome)}. ` +
      (severity === 'concern'
        ? 'This exceeds 50%, which may indicate significant repayment strain. Consider increasing your contribution, extending the tenure, or exploring lower interest rates.'
        : severity === 'warning'
        ? 'This exceeds 30%, which suggests a moderate repayment burden. Review your budget and consider ways to reduce the EMI.'
        : 'This is within a generally manageable range. Continue to monitor your financial situation.'),
    severity,
    value: ratio,
  }
}

/**
 * Evaluates the loan principal relative to total education cost.
 */
function assessLoanPrincipalRatio(
  loanPrincipal: number,
  totalEducationCost: number
): RiskObservation {
  if (totalEducationCost <= 0) {
    return {
      label: 'Loan principal',
      explanation: 'Total education cost is not available, so the loan burden cannot be assessed.',
      severity: 'info',
      value: loanPrincipal,
    }
  }

  const ratio = loanPrincipal / totalEducationCost
  const percentage = (ratio * 100).toFixed(1)

  if (ratio >= 0.8) {
    return {
      label: 'High loan-to-cost ratio',
      explanation:
        `The loan principal (${formatINR(loanPrincipal)}) covers ${percentage}% of the total education cost (${formatINR(totalEducationCost)}). ` +
        'Borrowing 80% or more of the total cost indicates high leverage. Consider increasing your contribution or exploring scholarships and grants.',
      severity: 'concern',
      value: ratio,
    }
  } else if (ratio >= 0.5) {
    return {
      label: 'Moderate loan-to-cost ratio',
      explanation:
        `The loan principal (${formatINR(loanPrincipal)}) covers ${percentage}% of the total education cost (${formatINR(totalEducationCost)}). ` +
        'Borrowing 50-80% of the total cost represents moderate leverage. Ensure the EMI fits within your expected post-graduation income.',
      severity: 'warning',
      value: ratio,
    }
  }

  return {
    label: 'Loan principal',
    explanation:
      `The loan principal (${formatINR(loanPrincipal)}) covers ${percentage}% of the total education cost (${formatINR(totalEducationCost)}). ` +
      'This is a relatively low leverage level.',
    severity: 'info',
    value: ratio,
  }
}

/**
 * Evaluates total interest as a share of principal.
 */
function assessInterestBurden(
  totalInterest: number,
  principal: number
): RiskObservation {
  if (principal <= 0) {
    return {
      label: 'Interest burden',
      explanation: 'No loan principal, so no interest burden.',
      severity: 'info',
      value: 0,
    }
  }

  const ratio = totalInterest / principal
  const percentage = (ratio * 100).toFixed(1)

  if (ratio >= 1.0) {
    return {
      label: 'High interest burden',
      explanation:
        `Total interest (${formatINR(totalInterest)}) equals ${percentage}% of the loan principal (${formatINR(principal)}). ` +
        'Interest equals or exceeds the principal, meaning you will repay at least double the borrowed amount. Consider a shorter tenure, lower interest rate, or higher contribution.',
      severity: 'concern',
      value: ratio,
    }
  } else if (ratio >= 0.5) {
    return {
      label: 'Moderate interest burden',
      explanation:
        `Total interest (${formatINR(totalInterest)}) equals ${percentage}% of the loan principal (${formatINR(principal)}). ` +
        'Interest is a significant portion of the principal. Consider a shorter tenure or lower interest rate to reduce the total cost.',
      severity: 'warning',
      value: ratio,
    }
  }

  return {
    label: 'Interest burden',
    explanation:
      `Total interest (${formatINR(totalInterest)}) equals ${percentage}% of the loan principal (${formatINR(principal)}). ` +
      'Interest is a moderate portion of the principal.',
    severity: 'info',
    value: ratio,
  }
}

/**
 * Evaluates student contribution relative to total cost.
 */
function assessStudentContribution(
  studentContribution: number,
  totalEducationCost: number
): RiskObservation {
  if (totalEducationCost <= 0) {
    return {
      label: 'Student contribution',
      explanation: 'Total education cost is not available.',
      severity: 'info',
      value: 0,
    }
  }

  const ratio = studentContribution / totalEducationCost
  const percentage = (ratio * 100).toFixed(1)

  if (ratio === 0) {
    return {
      label: 'No student contribution',
      explanation:
        `You have not entered any student contribution. The entire education cost of ${formatINR(totalEducationCost)} would need to be borrowed. ` +
        'Even a small contribution reduces the loan principal and total interest.',
      severity: 'concern',
      value: 0,
    }
  } else if (ratio < 0.2) {
    return {
      label: 'Low student contribution',
      explanation:
        `Your contribution (${formatINR(studentContribution)}) covers only ${percentage}% of the total education cost (${formatINR(totalEducationCost)}). ` +
        'A higher contribution reduces the loan amount and total interest paid.',
      severity: 'warning',
      value: ratio,
    }
  }

  return {
    label: 'Student contribution',
    explanation:
      `Your contribution (${formatINR(studentContribution)}) covers ${percentage}% of the total education cost (${formatINR(totalEducationCost)}). ` +
      'This reduces the loan amount and total interest.',
    severity: 'info',
    value: ratio,
  }
}

/**
 * Evaluates moratorium interest impact.
 */
function assessMoratoriumImpact(
  moratoriumInterest: number,
  moratoriumMonths: number,
  moratoriumTreatment: 'none' | 'simple-interest-estimate'
): RiskObservation | null {
  if (moratoriumTreatment === 'none' || moratoriumInterest === 0) {
    return null
  }

  return {
    label: 'Moratorium interest included',
    explanation:
      `A moratorium period of ${moratoriumMonths} months adds ${formatINR(moratoriumInterest)} in estimated simple interest to the loan principal. ` +
      'This increases the EMI and total repayment. Actual moratorium terms vary by lender and may involve compounding.',
    severity: 'warning',
    value: moratoriumInterest,
  }
}

/**
 * Evaluates whether inputs are based on sample data.
 */
function assessDataProvenance(
  scenarioDataSource: 'user-entered' | 'sample',
  comparisonOptions: Array<{ dataSource: 'user-entered' | 'sample' }>
): RiskObservation[] {
  const observations: RiskObservation[] = []

  if (scenarioDataSource === 'sample') {
    observations.push({
      label: 'Sample data in use',
      explanation:
        'The active scenario uses illustrative sample values that are not verified university or lender data. Replace with your actual figures for accurate planning.',
      severity: 'warning',
    })
  }

  const sampleComparisons = comparisonOptions.filter((opt) => opt.dataSource === 'sample')
  if (sampleComparisons.length > 0) {
    observations.push({
      label: 'Sample comparison data',
      explanation:
        `${sampleComparisons.length} of ${sampleComparisons.length} comparison option(s) use illustrative sample values. Replace with actual university data for accurate comparison.`,
      severity: 'warning',
    })
  }

  return observations
}

/**
 * Evaluates missing or incomplete financial inputs.
 */
function assessMissingInputs(
  scenario: ScenarioLoanEvaluation,
  educationCostBreakdown: EducationCostBreakdown | null,
  expectedMonthlyIncome: number | null | undefined
): RiskObservation[] {
  const missing: RiskObservation[] = []

  if (!educationCostBreakdown) {
    missing.push({
      label: 'Incomplete education cost inputs',
      explanation: 'One or more education cost inputs are invalid (negative amounts or zero/negative duration). Fix the highlighted fields in the Education Cost Calculator to see accurate totals.',
      severity: 'concern',
    })
  }

  if (scenario.errors.principal !== null) {
    missing.push({
      label: 'Invalid loan principal',
      explanation: scenario.errors.principal,
      severity: 'concern',
    })
  }
  if (scenario.errors.annualInterestRate !== null) {
    missing.push({
      label: 'Invalid interest rate',
      explanation: scenario.errors.annualInterestRate,
      severity: 'concern',
    })
  }
  if (scenario.errors.tenureYears !== null) {
    missing.push({
      label: 'Invalid repayment tenure',
      explanation: scenario.errors.tenureYears,
      severity: 'concern',
    })
  }
  if (scenario.errors.moratoriumMonths !== null) {
    missing.push({
      label: 'Invalid moratorium months',
      explanation: scenario.errors.moratoriumMonths,
      severity: 'concern',
    })
  }
  if (scenario.errors.moratoriumTreatment !== null) {
    missing.push({
      label: 'Invalid moratorium treatment',
      explanation: scenario.errors.moratoriumTreatment,
      severity: 'concern',
    })
  }

  if (expectedMonthlyIncome === null || expectedMonthlyIncome === undefined || expectedMonthlyIncome <= 0) {
    missing.push({
      label: 'Expected monthly income not provided',
      explanation:
        'Without expected monthly income, the EMI-to-income ratio cannot be calculated. This ratio is a key indicator of repayment affordability.',
      severity: 'info',
    })
  }

  return missing
}

/**
 * Determines overall risk level from individual observations.
 */
export function determineOverallRisk(observations: RiskObservation[]): 'low' | 'moderate' | 'high' {
  const concernCount = observations.filter((o) => o.severity === 'concern').length
  const warningCount = observations.filter((o) => o.severity === 'warning').length

  if (concernCount >= 2) return 'high'
  if (concernCount >= 1 || warningCount >= 3) return 'moderate'
  if (warningCount >= 1) return 'moderate'
  return 'low'
}

/**
 * Main risk assessment function.
 * Computes all risk observations for a given student scenario.
 */
export function assessFinancialRisk(
  scenario: StudentScenario,
  comparisonOptions: Array<{
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    expenses: { tuitionPerYear: number; accommodationPerYear: number; foodPerYear: number; transportPerYear: number; booksAndEquipmentPerYear: number; otherPerYear: number; oneTimeCosts: number }
    dataSource: 'user-entered' | 'sample'
  }>
): RiskAssessment {
  const observations: RiskObservation[] = []

  // Evaluate education cost
  const costErrors = validateEducationCostInputs(scenario.durationYears, scenario.expenses)
  const hasCostErrors = costErrors && (costErrors.durationYears !== null || Object.values(costErrors.expenses).some(v => v !== null))
  const costBreakdown = hasCostErrors ? null : calculateEducationCost(scenario.durationYears, scenario.expenses)
  const totalEducationCost = costBreakdown?.totalEducationCost ?? 0

  // Evaluate loan
  const loanEvaluation = evaluateScenarioLoan(scenario)
  const loanSummary = loanEvaluation.summary
  const loanPrincipal = loanSummary?.principal ?? 0
  const monthlyEmi = loanSummary?.monthlyEmi ?? 0
  const totalInterest = loanSummary?.totalInterest ?? 0
  const moratoriumInterest = loanSummary?.moratoriumInterest ?? 0

  const expectedMonthlyIncome = scenario.expectedMonthlyIncome ?? null

  // Core financial assessments
  if (totalEducationCost > 0) {
    observations.push(assessStudentContribution(scenario.studentContribution ?? 0, totalEducationCost))
    observations.push(assessLoanPrincipalRatio(loanPrincipal, totalEducationCost))
  }

  if (loanPrincipal > 0) {
    observations.push(assessInterestBurden(totalInterest, loanPrincipal))
    const emiRatioObs = assessEmiToIncomeRatio(monthlyEmi, scenario.expectedMonthlyIncome ?? null)
    if (emiRatioObs) observations.push(emiRatioObs)
  }

  const moratoriumObs = assessMoratoriumImpact(moratoriumInterest, scenario.loan.moratoriumMonths, scenario.loan.moratoriumTreatment)
  if (moratoriumObs) observations.push(moratoriumObs)

  // Data provenance
  observations.push(...assessDataProvenance(scenario.dataSource, comparisonOptions))

  // Missing inputs
  observations.push(...assessMissingInputs(loanEvaluation, costBreakdown, expectedMonthlyIncome))

  // Determine overall risk
  const overallRisk = determineOverallRisk(observations)

  // Collect missing fields
  const missingFields: string[] = []
  if (!costBreakdown) missingFields.push('Education cost inputs')
  if (loanEvaluation.errors.principal) missingFields.push('Loan principal')
  if (loanEvaluation.errors.annualInterestRate) missingFields.push('Annual interest rate')
  if (loanEvaluation.errors.tenureYears) missingFields.push('Repayment tenure')
  if (loanEvaluation.errors.moratoriumMonths) missingFields.push('Moratorium months')
  if (loanEvaluation.errors.moratoriumTreatment) missingFields.push('Moratorium treatment')
  if (!scenario.expectedMonthlyIncome || scenario.expectedMonthlyIncome <= 0) missingFields.push('Expected monthly income')

  return {
    overallRisk,
    observations,
    hasIncompleteData: missingFields.length > 0,
    missingFields,
  }
}

// Re-export needed functions for external use
export { calculateEducationCost } from './educationCost'
export { evaluateScenarioLoan, calculateLoan, type LoanSummary, type ScenarioLoanEvaluation } from './loan'
export { formatINR } from '../currency'
export { formatDuration, formatMonths } from '../format'