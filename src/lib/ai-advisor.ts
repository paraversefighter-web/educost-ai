import type {
  StudentScenario,
  EducationOption,
} from '../types/finance'
import { calculateEducationCost } from './calculations/educationCost'
import { evaluateScenarioLoan } from './calculations/loan'
import { formatINR } from './currency'
import { formatDuration, formatMonths } from './format'

export interface AIScenarioContext {
  currency: 'INR'
  courseDurationYears: number
  totalEducationCost: number
  studentContribution: number
  loanPrincipal: number
  annualInterestRate: number
  tenureYears: number
  monthlyEmi: number
  totalInterest: number
  totalRepayment: number
  expectedMonthlyIncome: number | null
  moratoriumMonths: number
  moratoriumTreatment: 'none' | 'simple-interest-estimate'
  comparisonOptions: Array<{
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    totalEducationCost: number
    loanRequirement: number
  }>
}

export function buildAIScenarioContext(
  scenario: StudentScenario,
  comparisonOptions: EducationOption[]
): AIScenarioContext {
  const costErrors = validateEducationCostInputs(scenario.durationYears, scenario.expenses)
  const hasCostErrors = costErrors && Object.values(costErrors).some(v => v !== null)
  const costBreakdown = hasCostErrors ? null : calculateEducationCost(scenario.durationYears, scenario.expenses)
  const totalEducationCost = costBreakdown?.totalEducationCost ?? 0
  const studentContribution = scenario.studentContribution ?? 0
  const loanEvaluation = evaluateScenarioLoan(scenario)
  const loanSummary = loanEvaluation.summary
  const loanPrincipal = loanSummary?.principal ?? 0
  const annualInterestRate = scenario.loan.annualInterestRate
  const tenureYears = scenario.loan.tenureYears
  const monthlyEmi = loanSummary?.monthlyEmi ?? 0
  const totalInterest = loanSummary?.totalInterest ?? 0
  const totalRepayment = loanSummary?.totalRepayment ?? 0
  const moratoriumMonths = scenario.loan.moratoriumMonths
  const moratoriumTreatment = scenario.loan.moratoriumTreatment
  const expectedMonthlyIncome = scenario.expectedMonthlyIncome ?? null

  const comparisonData = comparisonOptions.map(opt => {
    const costErrors = validateEducationCostInputs(opt.durationYears, opt.expenses)
    const hasCostErrors = costErrors && Object.values(costErrors).some(v => v !== null)
    const costBreakdown = hasCostErrors ? null : calculateEducationCost(opt.durationYears, opt.expenses)
    const totalEducationCost = costBreakdown?.totalEducationCost ?? 0
    const loanRequirement = Math.max(0, totalEducationCost - 0)

    return {
      id: opt.id,
      institutionName: opt.institutionName,
      courseName: opt.courseName,
      durationYears: opt.durationYears,
      totalEducationCost,
      loanRequirement,
    }
  })

  return {
    currency: 'INR',
    courseDurationYears: scenario.durationYears,
    totalEducationCost,
    studentContribution,
    loanPrincipal,
    annualInterestRate,
    tenureYears,
    monthlyEmi,
    totalInterest,
    totalRepayment,
    expectedMonthlyIncome,
    moratoriumMonths,
    moratoriumTreatment,
    comparisonOptions: comparisonData,
  }
}

function validateEducationCostInputs(durationYears: number, expenses: any): Record<string, string | null> | null {
  if (!Number.isFinite(durationYears) || durationYears <= 0) {
    return { durationYears: 'Course duration must be greater than 0 years.' }
  }
  if (durationYears > 15) {
    return { durationYears: 'Course duration must be 15 years or less.' }
  }
  const expenseFields = ['tuitionPerYear', 'accommodationPerYear', 'foodPerYear', 'transportPerYear', 'booksAndEquipmentPerYear', 'otherPerYear', 'oneTimeCosts']
  const errors: Record<string, string | null> = {}
  for (const field of expenseFields) {
    const value = expenses[field]
    if (!Number.isFinite(value)) {
      errors[field] = 'Enter a valid amount.'
    } else if (value < 0) {
      errors[field] = 'Amount cannot be negative.'
    } else if (value > 1_000_000_000_000) {
      errors[field] = 'Amount is larger than this calculator supports.'
    } else {
      errors[field] = null
    }
  }
  return errors
}

export function formatScenarioForAI(context: AIScenarioContext): string {
  const lines: string[] = []
  lines.push(`Course Duration: ${formatDuration(context.courseDurationYears)}`)
  lines.push(`Total Education Cost: ${formatINR(context.totalEducationCost)}`)
  lines.push(`Student Contribution: ${formatINR(context.studentContribution)}`)
  lines.push(`Loan Principal: ${formatINR(context.loanPrincipal)}`)
  lines.push(`Annual Interest Rate: ${context.annualInterestRate}%`)
  lines.push(`Tenure: ${formatDuration(context.tenureYears)} (${formatMonths(Math.round(context.tenureYears * 12))})`)
  lines.push(`Monthly EMI: ${formatINR(context.monthlyEmi)}`)
  lines.push(`Total Interest: ${formatINR(context.totalInterest)}`)
  lines.push(`Total Repayment: ${formatINR(context.totalRepayment)}`)
  
  if (context.expectedMonthlyIncome !== null && context.expectedMonthlyIncome > 0) {
    const ratio = (context.monthlyEmi / context.expectedMonthlyIncome * 100).toFixed(1)
    lines.push(`Expected Monthly Income: ${formatINR(context.expectedMonthlyIncome)}`)
    lines.push(`EMI-to-Income Ratio: ${ratio}%`)
  } else {
    lines.push(`Expected Monthly Income: Not provided`)
  }

  if (context.moratoriumMonths > 0) {
    lines.push(`Moratorium: ${context.moratoriumMonths} months (${context.moratoriumTreatment})`)
  }

  if (context.comparisonOptions.length > 0) {
    lines.push('\nComparison Options:')
    for (const opt of context.comparisonOptions) {
      lines.push(`- ${opt.institutionName} (${opt.courseName}): ${formatDuration(opt.durationYears)}, Total Cost: ${formatINR(opt.totalEducationCost)}, Est. Loan Need: ${formatINR(opt.loanRequirement)}`)
    }
  }

  return lines.join('\n')
}