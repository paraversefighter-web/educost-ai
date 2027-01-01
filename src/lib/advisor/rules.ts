import { evaluateScenarioLoan } from '../calculations/loan'
import { calculateEducationCost } from '../calculations/educationCost'
import { formatINR } from '../currency'
import { formatMonths } from '../format'

export interface AdvisorInsight {
  id: string
  category: 'affordability' | 'emi-burden' | 'interest-burden' | 'loan-ratio' | 'comparison' | 'risk' | 'recommendation'
  severity: 'info' | 'warning' | 'concern'
  title: string
  description: string
  actionable?: boolean
  suggestedAction?: string
}

export interface AdvisorResult {
  insights: AdvisorInsight[]
  summary: string
  hasWarnings: boolean
  hasConcerns: boolean
}

const EMI_AFFORDABILITY_THRESHOLDS = {
  low: 30,      // EMI < 30% of income
  moderate: 50, // EMI 30-50% of income
  high: 50      // EMI >= 50% of income
} as const

const LOAN_TO_COST_THRESHOLDS = {
  low: 50,      // Loan < 50% of education cost
  moderate: 80, // Loan 50-80% of education cost
  high: 80      // Loan >= 80% of education cost
} as const

const INTEREST_BURDEN_THRESHOLDS = {
  low: 25,      // Total interest < 25% of principal
  moderate: 50, // Total interest 25-50% of principal
  high: 100     // Total interest >= 100% of principal (repaying double)
} as const

export function generateAdvisorInsights(
  scenario: {
    institutionName: string
    courseName: string
    durationYears: number
    expenses: {
      tuitionPerYear: number
      accommodationPerYear: number
      foodPerYear: number
      transportPerYear: number
      booksAndEquipmentPerYear: number
      otherPerYear: number
      oneTimeCosts: number
    }
    studentContribution: number
    expectedMonthlyIncome: number | null
    loan: {
      principal: number
      annualInterestRate: number
      tenureYears: number
      moratoriumMonths: number
      moratoriumTreatment: 'none' | 'simple-interest-estimate'
    }
  },
  comparisonOptions: Array<{
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    expenses: {
      tuitionPerYear: number
      accommodationPerYear: number
      foodPerYear: number
      transportPerYear: number
      booksAndEquipmentPerYear: number
      otherPerYear: number
      oneTimeCosts: number
    }
    dataSource: 'user-entered' | 'sample'
  }>
): AdvisorResult {
  const insights: AdvisorInsight[] = []

  // Calculate verified figures using deterministic engines
  const costBreakdown = calculateEducationCost(scenario.durationYears, scenario.expenses)
  const totalEducationCost = costBreakdown.totalEducationCost
  const studentContribution = scenario.studentContribution ?? 0
  const moratoriumMonths = scenario.loan.moratoriumMonths
  const moratoriumTreatment = scenario.loan.moratoriumTreatment
  const expectedMonthlyIncome = scenario.expectedMonthlyIncome ?? null

  // Evaluate loan using existing deterministic engine (linked mode for consistency with frontend)
  const loanEvaluation = evaluateScenarioLoan({
    institutionName: '',
    courseName: '',
    durationYears: scenario.durationYears,
    expenses: scenario.expenses,
    studentContribution,
    expectedMonthlyIncome,
    loan: {
      principal: 0, // Ignored in linked mode
      principalMode: 'linked',
      annualInterestRate: scenario.loan.annualInterestRate,
      tenureYears: scenario.loan.tenureYears,
      moratoriumMonths: scenario.loan.moratoriumMonths,
      moratoriumTreatment: scenario.loan.moratoriumTreatment,
    },
    dataSource: 'user-entered',
  })

  const loanSummary = loanEvaluation.summary
  const monthlyEmi = loanSummary?.monthlyEmi ?? 0
  const totalInterest = loanSummary?.totalInterest ?? 0
  const loanPrincipalEffective = loanSummary?.principal ?? 0

  // 1. Education Affordability Analysis
  if (totalEducationCost > 0) {
    const studentContributionPct = (scenario.studentContribution / totalEducationCost) * 100
    const loanToCostPct = (loanPrincipalEffective / totalEducationCost) * 100

    if (loanToCostPct >= LOAN_TO_COST_THRESHOLDS.high) {
      insights.push({
        id: 'high-loan-ratio',
        category: 'loan-ratio',
        severity: 'concern',
        title: 'High Loan-to-Education-Cost Ratio',
        description: `Your loan covers ${loanToCostPct.toFixed(1)}% of the total education cost (${formatINR(loanPrincipalEffective)} of ${formatINR(totalEducationCost)}). This indicates high reliance on borrowed funds.`,
        actionable: true,
        suggestedAction: 'Consider increasing your student contribution or exploring scholarships/grants to reduce loan dependence.'
      })
    } else if (loanToCostPct >= LOAN_TO_COST_THRESHOLDS.moderate) {
      insights.push({
        id: 'moderate-loan-ratio',
        category: 'loan-ratio',
        severity: 'warning',
        title: 'Moderate Loan-to-Education-Cost Ratio',
        description: `Your loan covers ${loanToCostPct.toFixed(1)}% of the total education cost. While manageable, reducing loan dependence would improve financial flexibility.`,
        actionable: true,
        suggestedAction: 'Explore part-time work, family support, or scholarship opportunities to increase your contribution.'
      })
    } else if (loanToCostPct >= LOAN_TO_COST_THRESHOLDS.low) {
      insights.push({
        id: 'low-loan-ratio',
        category: 'loan-ratio',
        severity: 'warning',
        title: 'Low Loan-to-Education-Cost Ratio',
        description: `Your loan covers ${loanToCostPct.toFixed(1)}% of the total education cost. While manageable, reducing loan dependence would improve financial flexibility.`,
        actionable: true,
        suggestedAction: 'Explore part-time work, family support, or scholarship opportunities to increase your contribution.'
      })
    } else {
      insights.push({
        id: 'healthy-loan-ratio',
        category: 'loan-ratio',
        severity: 'info',
        title: 'Healthy Loan-to-Education-Cost Ratio',
        description: `Your loan covers ${loanToCostPct.toFixed(1)}% of the total education cost. This indicates a balanced approach to financing your education.`
      })
    }

    // Student contribution analysis
    if (studentContributionPct === 0) {
      insights.push({
        id: 'zero-contribution',
        category: 'affordability',
        severity: 'concern',
        title: 'No Student Contribution',
        description: 'You have not allocated any personal contribution toward your education costs. The entire amount would need to be borrowed.',
        actionable: true,
        suggestedAction: 'Even a modest contribution (5-10%) significantly reduces your loan burden and total interest paid.'
      })
    } else if (studentContributionPct < 20) {
      insights.push({
        id: 'low-contribution',
        category: 'affordability',
        severity: 'warning',
        title: 'Low Student Contribution',
        description: `Your contribution of ${studentContributionPct.toFixed(1)}% (${formatINR(scenario.studentContribution)}) is relatively low. A higher contribution reduces both principal and interest burden.`
      })
    }
  } else {
    insights.push({
      id: 'missing-cost-data',
      category: 'affordability',
      severity: 'concern',
      title: 'Incomplete Education Cost Data',
      description: 'Some education cost inputs are missing or invalid. Complete all cost fields to enable accurate affordability analysis.',
      actionable: true,
      suggestedAction: 'Review and complete all expense fields in the Education Cost Calculator.'
    })
  }

  // 2. EMI Burden Analysis
  if (expectedMonthlyIncome !== null && expectedMonthlyIncome > 0 && monthlyEmi > 0) {
    const emiToIncomeRatio = (monthlyEmi / expectedMonthlyIncome) * 100

    if (emiToIncomeRatio >= EMI_AFFORDABILITY_THRESHOLDS.high) {
      insights.push({
        id: 'high-emi-burden',
        category: 'emi-burden',
        severity: 'concern',
        title: 'High EMI-to-Income Ratio',
        description: `Your monthly EMI of ${formatINR(monthlyEmi)} represents ${emiToIncomeRatio.toFixed(1)}% of your expected monthly income of ${formatINR(expectedMonthlyIncome)}. This exceeds the recommended 50% threshold and may cause financial strain.`,
        actionable: true,
        suggestedAction: 'Consider extending loan tenure, increasing student contribution, or negotiating a lower interest rate to reduce EMI.'
      })
    } else if (emiToIncomeRatio >= EMI_AFFORDABILITY_THRESHOLDS.moderate) {
      insights.push({
        id: 'moderate-emi-burden',
        category: 'emi-burden',
        severity: 'warning',
        title: 'Moderate EMI-to-Income Ratio',
        description: `Your EMI of ${formatINR(monthlyEmi)} is ${emiToIncomeRatio.toFixed(1)}% of your expected income of ${formatINR(expectedMonthlyIncome)}. This is above the comfortable 30% threshold but may be manageable with careful budgeting.`,
        actionable: true,
        suggestedAction: 'Create a detailed monthly budget to ensure EMI payments are sustainable alongside living expenses.'
      })
    } else if (emiToIncomeRatio >= EMI_AFFORDABILITY_THRESHOLDS.low) {
      insights.push({
        id: 'low-emi-burden',
        category: 'emi-burden',
        severity: 'warning',
        title: 'Elevated EMI-to-Income Ratio',
        description: `Your EMI of ${formatINR(monthlyEmi)} is ${emiToIncomeRatio.toFixed(1)}% of your expected income of ${formatINR(expectedMonthlyIncome)}. This is above the comfortable 30% threshold but may be manageable with careful budgeting.`,
        actionable: true,
        suggestedAction: 'Create a detailed monthly budget to ensure EMI payments are sustainable alongside living expenses.'
      })
    } else {
      insights.push({
        id: 'healthy-emi-burden',
        category: 'emi-burden',
        severity: 'info',
        title: 'Manageable EMI-to-Income Ratio',
        description: `Your EMI of ${formatINR(monthlyEmi)} is ${emiToIncomeRatio.toFixed(1)}% of your expected income of ${formatINR(expectedMonthlyIncome)}. This is within the recommended 30% threshold.`
      })
    }
  } else if (expectedMonthlyIncome !== null && expectedMonthlyIncome > 0) {
    insights.push({
      id: 'emi-zero-but-income',
      category: 'emi-burden',
      severity: 'info',
      title: 'No EMI Burden',
      description: 'With your current inputs, no loan is required or EMI is zero. You have no monthly repayment obligation.'
    })
  } else if (monthlyEmi > 0) {
    insights.push({
      id: 'missing-income-data',
      category: 'emi-burden',
      severity: 'warning',
      title: 'Missing Expected Income Data',
      description: `Your EMI is ${formatINR(monthlyEmi)} but no expected monthly income was provided. Cannot assess EMI affordability.`,
      actionable: true,
      suggestedAction: 'Enter your expected monthly income in the Loan Calculator to enable EMI affordability analysis.'
    })
  }

  // 3. Total Interest Burden
  if (loanPrincipalEffective > 0 && totalInterest > 0) {
    const interestBurdenPct = (totalInterest / loanPrincipalEffective) * 100

    if (interestBurdenPct >= INTEREST_BURDEN_THRESHOLDS.high) {
      insights.push({
        id: 'high-interest-burden',
        category: 'interest-burden',
        severity: 'concern',
        title: 'High Total Interest Burden',
        description: `Total interest of ${formatINR(totalInterest)} is ${interestBurdenPct.toFixed(1)}% of the loan principal (${formatINR(loanPrincipalEffective)}). You will repay more than double the borrowed amount.`,
        actionable: true,
        suggestedAction: 'Consider shorter tenure, lower interest rate, or higher student contribution to reduce total interest.'
      })
    } else if (interestBurdenPct >= INTEREST_BURDEN_THRESHOLDS.moderate) {
      insights.push({
        id: 'moderate-interest-burden',
        category: 'interest-burden',
        severity: 'warning',
        title: 'Moderate Interest Burden',
        description: `Total interest of ${formatINR(totalInterest)} is ${interestBurdenPct.toFixed(1)}% of the loan principal. This is a significant additional cost on top of the principal.`
      })
    } else if (interestBurdenPct >= INTEREST_BURDEN_THRESHOLDS.low) {
      insights.push({
        id: 'moderate-low-interest-burden',
        category: 'interest-burden',
        severity: 'warning',
        title: 'Elevated Interest Burden',
        description: `Total interest of ${formatINR(totalInterest)} is ${interestBurdenPct.toFixed(1)}% of the loan principal. This is a noticeable additional cost on top of the principal.`
      })
    } else {
      insights.push({
        id: 'low-interest-burden',
        category: 'interest-burden',
        severity: 'info',
        title: 'Low Interest Burden',
        description: `Total interest of ${formatINR(totalInterest)} is ${interestBurdenPct.toFixed(1)}% of the loan principal. The interest cost is relatively low.`
      })
    }
  }

  // 4. Loan-to-Education-Cost Ratio (merged with earlier loan ratio check)
  // Note: The loan-to-cost ratio is already analyzed in section 1 (Education Affordability Analysis).
  // This section is kept for any additional loan-specific dependency checks.

  // 5. University Comparison Insights
  if (comparisonOptions.length > 0) {
    const optionsWithCosts = comparisonOptions.map(opt => {
      const breakdown = calculateEducationCost(opt.durationYears, opt.expenses)
      const totalCost = breakdown.totalEducationCost
      const loanReq = Math.max(0, totalCost - (scenario.studentContribution ?? 0))
      return { ...opt, totalCost, loanRequirement: loanReq }
    })

    const validOptions = optionsWithCosts.filter(opt => opt.totalCost > 0)
    if (validOptions.length > 1) {
      const cheapest = validOptions.reduce((min, opt) => opt.totalCost < min.totalCost ? opt : min)
      const mostExpensive = validOptions.reduce((max, opt) => opt.totalCost > max.totalCost ? opt : max)
      const costDiff = mostExpensive.totalCost - cheapest.totalCost
      const pctDiff = ((costDiff / cheapest.totalCost) * 100).toFixed(1)

      insights.push({
        id: 'comparison-cost-difference',
        category: 'comparison',
        severity: 'info',
        title: 'University Cost Comparison',
        description: `${cheapest.institutionName} (${cheapest.courseName}) is the most affordable option at ${formatINR(cheapest.totalCost)}. ${mostExpensive.institutionName} is ${pctDiff}% more expensive at ${formatINR(mostExpensive.totalCost)}.`,
        actionable: true,
        suggestedAction: 'Consider the total cost difference alongside academic quality, placement records, and location when making your decision.'
      })

      // Loan requirement comparison
      const validWithLoans = validOptions.filter(opt => opt.loanRequirement > 0)
      if (validWithLoans.length > 1) {
        const lowestLoan = validWithLoans.reduce((min, opt) => opt.loanRequirement < min.loanRequirement ? opt : min)
        const highestLoan = validWithLoans.reduce((max, opt) => opt.loanRequirement > max.loanRequirement ? opt : max)
        const loanDiff = highestLoan.loanRequirement - lowestLoan.loanRequirement

        insights.push({
          id: 'comparison-loan-difference',
          category: 'comparison',
          severity: 'info',
          title: 'Loan Requirement Comparison',
          description: `${lowestLoan.institutionName} requires the lowest loan (${formatINR(lowestLoan.loanRequirement)}). ${highestLoan.institutionName} requires ${formatINR(loanDiff)} more (${formatINR(highestLoan.loanRequirement)}).`,
          actionable: true,
          suggestedAction: 'Lower loan requirement means lower EMI and total interest. Factor this into your university choice.'
        })
      }
    }

    // Check for sample data in comparisons
    const sampleComparisons = comparisonOptions.filter(opt => opt.dataSource === 'sample')
    if (sampleComparisons.length > 0) {
      insights.push({
        id: 'sample-comparison-data',
        category: 'comparison',
        severity: 'warning',
        title: 'Sample Data in Comparisons',
        description: `${sampleComparisons.length} of ${comparisonOptions.length} comparison options use sample data. Results may not reflect actual costs.`,
        actionable: true,
        suggestedAction: 'Replace sample data with actual university fees and expenses for accurate comparison.'
      })
    }
  }

  // 6. Financial Risks and Warnings
  if (moratoriumMonths > 0 && moratoriumTreatment === 'simple-interest-estimate') {
    const loanEval = evaluateScenarioLoan({
      institutionName: '',
      courseName: '',
      durationYears: scenario.durationYears,
      expenses: scenario.expenses,
      studentContribution: scenario.studentContribution ?? 0,
      expectedMonthlyIncome: scenario.expectedMonthlyIncome ?? null,
      loan: {
        principal: scenario.loan.principal,
        principalMode: 'manual',
        annualInterestRate: scenario.loan.annualInterestRate,
        tenureYears: scenario.loan.tenureYears,
        moratoriumMonths: scenario.loan.moratoriumMonths,
        moratoriumTreatment: scenario.loan.moratoriumTreatment,
      },
      dataSource: 'user-entered',
    })

    if (loanEval.summary && loanEval.summary.moratoriumInterest > 0) {
      insights.push({
        id: 'moratorium-interest',
        category: 'risk',
        severity: 'warning',
        title: 'Moratorium Interest Accrual',
        description: `A ${moratoriumMonths}-month moratorium with simple interest adds ${formatINR(loanSummary?.moratoriumInterest ?? 0)} to your loan principal. This increases your EMI and total repayment. Actual terms may involve compounding.`,
        actionable: true,
        suggestedAction: 'Confirm exact moratorium terms with your lender. Interest capitalization during moratorium can significantly increase total cost.'
      })
    }
  }

  // High interest rate warning
  if (scenario.loan.annualInterestRate > 12) {
    insights.push({
      id: 'high-interest-rate',
      category: 'risk',
      severity: 'concern',
      title: 'High Interest Rate',
      description: `Your loan interest rate of ${scenario.loan.annualInterestRate}% is above 12%. This significantly increases your EMI and total interest burden.`,
      actionable: true,
      suggestedAction: 'Shop around for better rates. A 1% reduction on a large loan can save lakhs in interest over the tenure.'
    })
  } else if (scenario.loan.annualInterestRate > 10) {
    insights.push({
      id: 'moderate-interest-rate',
      category: 'risk',
      severity: 'warning',
      title: 'Moderately High Interest Rate',
      description: `Your interest rate of ${scenario.loan.annualInterestRate}% is above 10%. Consider negotiating for a better rate.`
    })
  }

  // Long tenure warning
  if (scenario.loan.tenureYears > 15) {
    insights.push({
      id: 'long-tenure',
      category: 'risk',
      severity: 'warning',
      title: 'Long Loan Tenure',
      description: `A ${scenario.loan.tenureYears}-year tenure reduces EMI but significantly increases total interest. You will pay interest for ${formatMonths(scenario.loan.tenureYears * 12)}.`
    })
  }

  // 7. Practical Recommendations
  if (monthlyEmi > 0) {
    // Prepayment recommendation
    if (scenario.loan.annualInterestRate > 8 && scenario.loan.tenureYears > 10) {
      insights.push({
        id: 'prepayment-recommendation',
        category: 'recommendation',
        severity: 'info',
        title: 'Consider Prepayments',
        description: 'With your interest rate and tenure, even small annual prepayments (e.g., 10% of outstanding principal) can save significant interest and reduce tenure.',
        actionable: true,
        suggestedAction: 'Check with your lender about prepayment terms and penalties. Plan for annual bonus/salary hike allocations toward prepayment.'
      })
    }

    // Emergency fund recommendation
    if (expectedMonthlyIncome !== null && expectedMonthlyIncome > 0) {
      const emiToIncomeRatio = (monthlyEmi / expectedMonthlyIncome) * 100
      if (emiToIncomeRatio > 30) {
        insights.push({
          id: 'emergency-fund',
          category: 'recommendation',
          severity: 'warning',
          title: 'Build Emergency Fund',
          description: `With EMI at ${((monthlyEmi / (expectedMonthlyIncome ?? 1)) * 100).toFixed(1)}% of income, any income disruption could jeopardize repayments.`,
          actionable: true,
          suggestedAction: 'Build an emergency fund covering 6-12 months of EMI payments before starting repayments.'
        })
      }
    }

    // Tax benefits reminder
    insights.push({
      id: 'tax-benefits',
      category: 'recommendation',
      severity: 'info',
      title: 'Education Loan Tax Benefits (Section 80E)',
      description: 'Under Section 80E of the Income Tax Act, interest paid on education loans is fully deductible for up to 8 years from the year repayment begins. This deduction is available only under the old tax regime. If you opt for the new tax regime (Section 115BAC), this deduction is not available.',
      actionable: true,
      suggestedAction: 'Check which tax regime applies to you. Obtain interest certificate from your lender annually and claim deduction under Section 80E when filing taxes under the old regime.'
    })

    // Loan insurance recommendation (conditional on personal circumstances)
    if (loanPrincipalEffective > 1000000) {
      insights.push({
        id: 'loan-insurance',
        category: 'recommendation',
        severity: 'info',
        title: 'Consider Loan Insurance',
        description: 'For loans above ₹10L, consider a term insurance cover equal to the loan amount. This protects your family from loan liability in case of unforeseen events. This is especially relevant if you have dependants, limited existing life cover, or want to protect co-borrowers from inheriting the debt.',
        actionable: true,
        suggestedAction: 'Assess your existing life cover, dependants\' financial dependence, and co-borrower exposure. Compare pure term plans — they are usually more cost-effective than lender-provided loan insurance.'
      })
    }
  }

  // Build summary
  const concernCount = insights.filter(i => i.severity === 'concern').length
  const warningCount = insights.filter(i => i.severity === 'warning').length
  const infoCount = insights.filter(i => i.severity === 'info').length

  let summary = ''
  if (concernCount > 0) {
    summary = `${concernCount} critical concern${concernCount > 1 ? 's' : ''} identified. Immediate attention recommended.`
  } else if (warningCount > 0) {
    summary = `${warningCount} warning${warningCount > 1 ? 's' : ''} identified. Review and plan accordingly.`
  } else if (infoCount > 0) {
    summary = `${infoCount} informational insight${infoCount > 1 ? 's' : ''}. Your financial profile appears manageable.`
  } else {
    summary = 'No specific insights generated. Complete all input fields for comprehensive analysis.'
  }

  return {
    insights,
    summary,
    hasWarnings: warningCount > 0,
    hasConcerns: concernCount > 0,
  }
}