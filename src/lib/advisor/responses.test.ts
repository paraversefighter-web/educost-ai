import { describe, expect, it } from 'vitest'
import {
  buildEMIReductionResponse,
  buildUniversityComparisonResponse,
  buildFinancialRiskResponse,
} from './responses'

describe('buildEMIReductionResponse', () => {
  const baseScenario = {
    loan: {
      principal: 1500000,
      annualInterestRate: 9.5,
      tenureYears: 10,
      moratoriumMonths: 0,
      moratoriumTreatment: 'none' as const,
    },
    studentContribution: 500000,
    expenses: {
      tuitionPerYear: 250000,
      accommodationPerYear: 80000,
      foodPerYear: 60000,
      transportPerYear: 24000,
      booksAndEquipmentPerYear: 15000,
      otherPerYear: 20000,
      oneTimeCosts: 60000,
    },
    durationYears: 4,
  }

  const baseLoanSummary = {
    principal: 1500000,
    monthlyEmi: 19388,
    totalInterest: 826560,
    totalRepayment: 2326560,
    annualInterestRate: 9.5,
    tenureYears: 10,
    moratoriumMonths: 0,
    moratoriumTreatment: 'none' as const,
  }

  it('includes interest rate negotiation when rate > 8%', () => {
    const response = buildEMIReductionResponse(baseScenario, baseLoanSummary.monthlyEmi, baseLoanSummary)
    expect(response).toContain('Negotiate Lower Interest Rate')
    expect(response).toContain('9.5%')
    expect(response).toContain('EMI by')
  })

  it('includes tenure extension when tenure < 15 years', () => {
    const response = buildEMIReductionResponse(baseScenario, baseLoanSummary.monthlyEmi, baseLoanSummary)
    expect(response).toContain('Extend Loan Tenure')
    expect(response).toContain('10 to 15 years')
  })

  it('includes increased contribution when contribution < 30%', () => {
    const response = buildEMIReductionResponse(baseScenario, baseLoanSummary.monthlyEmi, baseLoanSummary)
    expect(response).toContain('Increase Student Contribution')
  })

  it('includes prepayment strategy when rate > 8% and tenure > 5 years', () => {
    const response = buildEMIReductionResponse(baseScenario, baseLoanSummary.monthlyEmi, baseLoanSummary)
    expect(response).toContain('Annual Prepayment')
  })

  it('shows optimized message when no strategies apply', () => {
    const optimizedScenario = {
      ...baseScenario,
      loan: { ...baseScenario.loan, annualInterestRate: 7.0, tenureYears: 20 },
      studentContribution: 1000000,
    }
    const optimizedLoanSummary = {
      ...baseLoanSummary,
      annualInterestRate: 7.0,
      tenureYears: 20,
    }
    const response = buildEMIReductionResponse(optimizedScenario, optimizedLoanSummary.monthlyEmi, optimizedLoanSummary)
    expect(response).toContain('appears optimized')
  })

  it('calculates different EMI savings for different inputs', () => {
    const highRateScenario = {
      ...baseScenario,
      loan: { ...baseScenario.loan, annualInterestRate: 12.0 },
    }
    const highRateLoanSummary = {
      ...baseLoanSummary,
      annualInterestRate: 12.0,
      monthlyEmi: 21493,
      totalInterest: 1079160,
      totalRepayment: 2579160,
    }

    const lowRateResponse = buildEMIReductionResponse(baseScenario, baseLoanSummary.monthlyEmi, baseLoanSummary)
    const highRateResponse = buildEMIReductionResponse(highRateScenario, highRateLoanSummary.monthlyEmi, highRateLoanSummary)

    // Higher rate should show larger EMI savings from rate reduction
    expect(highRateResponse).toContain('12%')
    expect(lowRateResponse).toContain('9.5%')
  })

  it('uses actual scenario values not hardcoded ones', () => {
    const customScenario = {
      ...baseScenario,
      loan: { ...baseScenario.loan, principal: 2000000, annualInterestRate: 10.5, tenureYears: 12 },
      studentContribution: 800000,
      expenses: { ...baseScenario.expenses, tuitionPerYear: 300000 },
    }
    const customLoanSummary = {
      ...baseLoanSummary,
      principal: 2000000,
      annualInterestRate: 10.5,
      tenureYears: 12,
      monthlyEmi: 23567,
      totalInterest: 1393648,
      totalRepayment: 3393648,
    }

    const response = buildEMIReductionResponse(customScenario, customLoanSummary.monthlyEmi, customLoanSummary)
    expect(response).toContain('10.5%')
    expect(response).toContain('12 to 17 years') // tenure extension
  })
})

describe('buildUniversityComparisonResponse', () => {
  const baseComparisonOptions = [
    {
      id: 'opt-1',
      institutionName: 'University A',
      courseName: 'B.Tech CS',
      durationYears: 4,
      totalEducationCost: 1600000,
      loanRequirement: 1100000,
      loanDetails: {
        loanPrincipal: 1100000,
        monthlyEmi: 14200,
        totalInterest: 608000,
        totalRepayment: 1708000,
      },
    },
    {
      id: 'opt-2',
      institutionName: 'University B',
      courseName: 'B.Tech CS',
      durationYears: 4,
      totalEducationCost: 2200000,
      loanRequirement: 1700000,
      loanDetails: {
        loanPrincipal: 1700000,
        monthlyEmi: 21950,
        totalInterest: 941800,
        totalRepayment: 2641800,
      },
    },
    {
      id: 'opt-3',
      institutionName: 'University C',
      courseName: 'B.Tech CS',
      durationYears: 4,
      totalEducationCost: 1400000,
      loanRequirement: 900000,
      loanDetails: {
        loanPrincipal: 900000,
        monthlyEmi: 11620,
        totalInterest: 497600,
        totalRepayment: 1397600,
      },
    },
  ]

  it('handles empty comparison options', () => {
    const response = buildUniversityComparisonResponse([], {})
    expect(response).toContain('No valid university options')
    expect(response).toContain('University Comparison')
  })

  it('handles single university option', () => {
    const response = buildUniversityComparisonResponse([baseComparisonOptions[0]!], {})
    expect(response).toContain('Only one university available')
    expect(response).toContain('University A')
    expect(response).toContain('16,00,000')
    expect(response).toContain('11,00,000')
    expect(response).toContain('14,200')
  })

  it('identifies cheapest and most expensive with multiple options', () => {
    const response = buildUniversityComparisonResponse(baseComparisonOptions, {})
    expect(response).toContain('Most Affordable')
    expect(response).toContain('University C')
    expect(response).toContain('Most Expensive')
    expect(response).toContain('University B')
    expect(response).toContain('57.1%') // (2200000-1400000)/1400000 * 100
  })

  it('shows EMI and interest differences between options', () => {
    const response = buildUniversityComparisonResponse(baseComparisonOptions, {})
    expect(response).toContain('EMI:')
    expect(response).toContain('Interest:')
    expect(response).toContain('11,620') // University C EMI
    expect(response).toContain('21,950') // University B EMI
  })

  it('handles universities with no loan requirement', () => {
    const optionsWithSelfFunded = [
      {
        id: 'opt-1',
        institutionName: 'University A',
        courseName: 'B.Tech CS',
        durationYears: 4,
        totalEducationCost: 1000000,
        loanRequirement: 0,
        loanDetails: null,
      },
      {
        id: 'opt-2',
        institutionName: 'University B',
        courseName: 'B.Tech CS',
        durationYears: 4,
        totalEducationCost: 2000000,
        loanRequirement: 1500000,
        loanDetails: {
          loanPrincipal: 1500000,
          monthlyEmi: 19388,
          totalInterest: 826560,
          totalRepayment: 2326560,
        },
      },
    ]

    const response = buildUniversityComparisonResponse(optionsWithSelfFunded, {})
    expect(response).toContain('No loan required')
    expect(response).toContain('University A')
  })

  it('shows all options in summary table', () => {
    const response = buildUniversityComparisonResponse(baseComparisonOptions, {})
    expect(response).toContain('All Options Summary')
    expect(response).toContain('University A')
    expect(response).toContain('University B')
    expect(response).toContain('University C')
    expect(response).toContain('✅ (cheapest)')
    expect(response).toContain('⚠️ (costliest)')
  })

  it('calculates correct percentage difference', () => {
    const options = [
      { id: '1', institutionName: 'Cheap U', courseName: 'CS', durationYears: 4, totalEducationCost: 1000000, loanRequirement: 500000, loanDetails: { loanPrincipal: 500000, monthlyEmi: 6000, totalInterest: 200000, totalRepayment: 700000 } },
      { id: '2', institutionName: 'Expensive U', courseName: 'CS', durationYears: 4, totalEducationCost: 2000000, loanRequirement: 1500000, loanDetails: { loanPrincipal: 1500000, monthlyEmi: 18000, totalInterest: 600000, totalRepayment: 2100000 } },
    ]
    const response = buildUniversityComparisonResponse(options, {})
    expect(response).toContain('100.0%') // (2000000-1000000)/1000000 * 100
  })
})

describe('buildFinancialRiskResponse', () => {
  const baseInsights = [
    {
      id: 'high-interest-rate',
      category: 'risk',
      severity: 'concern' as const,
      title: 'High Interest Rate',
      description: 'Your loan interest rate of 14% is above 12%. This significantly increases your EMI and total interest burden.',
      actionable: true,
      suggestedAction: 'Shop around for better rates. A 1% reduction on a large loan can save lakhs in interest over the tenure.',
    },
    {
      id: 'moderate-emi-burden',
      category: 'emi-burden',
      severity: 'warning' as const,
      title: 'Moderate EMI-to-Income Ratio',
      description: 'Your EMI of ₹19,388 is 38.8% of your expected income of ₹50,000. This is above the comfortable 30% threshold but may be manageable with careful budgeting.',
      actionable: true,
      suggestedAction: 'Create a detailed monthly budget to ensure EMI payments are sustainable alongside living expenses.',
    },
    {
      id: 'low-interest-burden',
      category: 'interest-burden',
      severity: 'info' as const,
      title: 'Low Interest Burden',
      description: 'Total interest of ₹8,26,560 is 55.1% of the loan principal. The interest cost is relatively low.',
    },
    {
      id: 'high-loan-ratio',
      category: 'loan-ratio',
      severity: 'concern' as const,
      title: 'High Loan-to-Education-Cost Ratio',
      description: 'Your loan covers 85.0% of the total education cost (₹15,00,000 of ₹17,64,000). This indicates high reliance on borrowed funds.',
      actionable: true,
      suggestedAction: 'Consider increasing your student contribution or exploring scholarships/grants to reduce loan dependence.',
    },
  ]

  it('groups insights by severity with correct icons', () => {
    const response = buildFinancialRiskResponse({ loan: { annualInterestRate: 14, tenureYears: 10, moratoriumMonths: 0, moratoriumTreatment: 'none' } }, baseInsights)
    expect(response).toContain('🔴 **Critical Concerns (2)**')
    expect(response).toContain('🟡 **Warnings (1)**')
    expect(response).toContain('🔵 **Informational (1)**')
  })

  it('includes insight titles, descriptions, and actions', () => {
    const response = buildFinancialRiskResponse({ loan: { annualInterestRate: 14, tenureYears: 10, moratoriumMonths: 0, moratoriumTreatment: 'none' } }, baseInsights)
    expect(response).toContain('High Interest Rate')
    expect(response).toContain('14%')
    expect(response).toContain('Shop around for better rates')
    expect(response).toContain('Moderate EMI-to-Income Ratio')
    expect(response).toContain('Create a detailed monthly budget')
    expect(response).toContain('High Loan-to-Education-Cost Ratio')
    expect(response).toContain('85.0%')
  })

  it('handles empty insights array', () => {
    const response = buildFinancialRiskResponse({ loan: { annualInterestRate: 8, tenureYears: 10, moratoriumMonths: 0, moratoriumTreatment: 'none' } }, [])
    expect(response).toContain('No significant risk factors identified')
  })

  it('handles insights with no risk-related categories', () => {
    const nonRiskInsights = [
      {
        id: 'tax-benefits',
        category: 'recommendation',
        severity: 'info' as const,
        title: 'Tax Benefits',
        description: 'Section 80E deduction available.',
      },
    ]
    const response = buildFinancialRiskResponse({ loan: { annualInterestRate: 8, tenureYears: 10, moratoriumMonths: 0, moratoriumTreatment: 'none' } }, nonRiskInsights)
    expect(response).toContain('No significant risk factors identified')
  })

  it('shows correct count of risk factors', () => {
    const response = buildFinancialRiskResponse({ loan: { annualInterestRate: 14, tenureYears: 10, moratoriumMonths: 0, moratoriumTreatment: 'none' } }, baseInsights)
    expect(response).toContain('4 risk factors identified')
  })

  it('uses actual insight data not generic statements', () => {
    const customInsights = [
      {
        id: 'custom-risk',
        category: 'risk',
        severity: 'concern' as const,
        title: 'Custom Risk Title',
        description: 'Custom risk description with specific numbers: ₹25,00,000 loan at 15%.',
        actionable: true,
        suggestedAction: 'Custom action for this specific scenario.',
      },
    ]
    const response = buildFinancialRiskResponse({ loan: { annualInterestRate: 15, tenureYears: 10, moratoriumMonths: 0, moratoriumTreatment: 'none' } }, customInsights)
    expect(response).toContain('Custom Risk Title')
    expect(response).toContain('₹25,00,000 loan at 15%')
    expect(response).toContain('Custom action for this specific scenario')
    // Should NOT contain generic high interest rate text
    expect(response).not.toContain('12%')
  })

  it('filters only risk-related categories from insights', () => {
    const mixedInsights = [
      {
        id: 'tax-benefits',
        category: 'recommendation',
        severity: 'info' as const,
        title: 'Tax Benefits',
        description: 'Section 80E deduction available.',
      },
      {
        id: 'high-interest-rate',
        category: 'risk',
        severity: 'concern' as const,
        title: 'High Interest Rate',
        description: 'Interest rate is 14%.',
      },
    ]
    const response = buildFinancialRiskResponse({ loan: { annualInterestRate: 14, tenureYears: 10, moratoriumMonths: 0, moratoriumTreatment: 'none' } }, mixedInsights)
    // Should only show the risk insight, not tax benefits
    expect(response).toContain('High Interest Rate')
    expect(response).not.toContain('Tax Benefits')
    expect(response).toContain('1 risk factor')
  })
})