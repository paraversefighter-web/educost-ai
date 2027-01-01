import { formatINR } from '../currency'
import { formatDuration } from '../format'
import { calculateLoan } from '../calculations/loan'
import { calculateEducationCost } from '../calculations/educationCost'

/**
 * Builds a response for MISSING_COSTS intent
 */
export function buildMissingCostsResponse(
  scenario: {
    expenses: {
      tuitionPerYear: number
      accommodationPerYear: number
      foodPerYear: number
      transportPerYear: number
      booksAndEquipmentPerYear: number
      otherPerYear: number
      oneTimeCosts: number
    }
    durationYears: number
  }
): string {
  const costCategories = [
    { name: 'Tuition', value: scenario.expenses.tuitionPerYear },
    { name: 'Accommodation', value: scenario.expenses.accommodationPerYear },
    { name: 'Food & Living', value: scenario.expenses.foodPerYear },
    { name: 'Transport', value: scenario.expenses.transportPerYear },
    { name: 'Books & Equipment', value: scenario.expenses.booksAndEquipmentPerYear },
    { name: 'Other/Miscellaneous', value: scenario.expenses.otherPerYear },
    { name: 'One-time Costs (admission, laptop, etc.)', value: scenario.expenses.oneTimeCosts },
  ]

  const zeroCosts = costCategories.filter(c => c.value === 0)
  const lowCosts = costCategories.filter(c => c.value > 0 && c.value < 5000)

  let response = 'Based on your current inputs, here are the expense categories you may want to review:\n\n'
  
  if (zeroCosts.length > 0) {
    response += `**Categories with ₹0 entered:**\n`
    zeroCosts.forEach(c => {
      response += `• ${c.name} — Currently ₹0\n`
    })
    response += '\n'
  }
  
  if (lowCosts.length > 0) {
    response += `**Categories with potentially low estimates:**\n`
    lowCosts.forEach(c => {
      response += `• ${c.name}: ${formatINR(c.value)}/year — Please verify this covers actual costs\n`
    })
    response += '\n'
  }
  
  response += '**Commonly overlooked expenses:**\n'
  response += '• Health insurance / medical emergencies\n'
  response += '• Laptop, software, and course materials\n'
  response += '• Travel (home visits, internships, placements)\n'
  response += '• Exam fees, certification costs, project expenses\n'
  response += '• Personal expenses (phone, internet, entertainment)\n'
  response += '• Emergency fund for unexpected expenses\n\n'
  
  response += '💡 **Suggested Action:** Review each category and update with realistic estimates based on your university location and lifestyle.'
  
  return response
}

/**
 * Builds response for education affordability questions
 */
export function buildEducationAffordabilityResponse(
  _scenario: {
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
    expectedMonthlyIncome: number
    loan: {
      principal: number
      annualInterestRate: number
      tenureYears: number
      moratoriumMonths: number
      moratoriumTreatment: 'none' | 'simple-interest-estimate'
    }
  },
  totalEducationCost: number,
  studentContribution: number,
  _loanPrincipalEffective: number
): string {
  const studentContributionPct = totalEducationCost > 0 ? (studentContribution / totalEducationCost) * 100 : 0
  
  let response = `**Education Affordability Analysis**\n\n`
  response += `**Total Education Cost:** ${formatINR(totalEducationCost)}\n`
  response += `**Your Contribution:** ${formatINR(studentContribution)} (${studentContributionPct.toFixed(1)}%)\n`
  response += `**Loan Required:** ${formatINR(totalEducationCost - studentContribution)} (${(100 - studentContributionPct).toFixed(1)}%)\n\n`
  
  if (studentContribution === 0) {
    return response + `⚠️ **Concern:** You have not allocated any personal contribution. The entire cost (${formatINR(totalEducationCost)}) would need to be borrowed.\n\n💡 **Suggested Action:** Even a modest contribution (5-10%) significantly reduces your loan burden and total interest paid.`
  }
  
  if (studentContributionPct < 20) {
    return response + `⚠️ **Warning:** Your contribution of ${(studentContributionPct).toFixed(1)}% is relatively low. A higher contribution reduces both principal and interest burden.\n\n💡 **Suggested Action:** Explore part-time work, family support, or scholarship opportunities to increase your contribution.`
  }
  
  return response + `✅ **Good:** Your contribution of ${studentContributionPct.toFixed(1)}% provides a balanced approach to financing your education.`
}

/**
 * Builds response for EMI explanation
 */
export function buildEMIExplanationResponse(
  _scenario: any,
  monthlyEmi: number,
  totalInterest: number,
  totalRepayment: number,
  loanPrincipalEffective: number,
  tenureMonths: number,
  annualInterestRate: number
): string {
  let response = `**Your EMI Breakdown**\n\n`
  response += `**Monthly EMI:** ${formatINR(Math.round(monthlyEmi))}\n`
  response += `**Loan Principal:** ${formatINR(loanPrincipalEffective)}\n`
  response += `**Interest Rate:** ${annualInterestRate}% per annum\n`
  response += `**Tenure:** ${formatDuration(tenureMonths / 12)} (${tenureMonths} months)\n\n`
  
  response += `**Total Interest Payable:** ${formatINR(totalInterest)}\n`
  response += `**Total Repayment:** ${formatINR(totalRepayment)}\n\n`
  
  response += `**How EMI is calculated:**\n`
  response += `EMI = P × r × (1+r)^n / ((1+r)^n - 1)\n`
  response += `Where: P = Principal (${formatINR(loanPrincipalEffective)}), r = monthly interest rate (${(annualInterestRate/12/100).toFixed(4)}%), n = tenure in months (${tenureMonths})\n\n`
  
  response += `💡 **Note:** This is a reducing balance EMI calculation. The interest component decreases each month as you repay the principal.`
  
  return response
}

/**
 * Builds response for EMI reduction strategies
 */
export function buildEMIReductionResponse(
  scenario: {
    loan: {
      principal: number
      annualInterestRate: number
      tenureYears: number
      moratoriumMonths: number
      moratoriumTreatment: 'none' | 'simple-interest-estimate'
    }
    studentContribution: number
    expenses: {
      tuitionPerYear: number
      accommodationPerYear: number
      foodPerYear: number
      transportPerYear: number
      booksAndEquipmentPerYear: number
      otherPerYear: number
      oneTimeCosts: number
    }
    durationYears: number
  },
  currentMonthlyEmi: number,
  currentLoanSummary: {
    principal: number
    monthlyEmi: number
    totalInterest: number
    totalRepayment: number
    annualInterestRate: number
    tenureYears: number
    moratoriumMonths: number
    moratoriumTreatment: 'none' | 'simple-interest-estimate'
  }
): string {
  const totalEducationCost = calculateEducationCost(scenario.durationYears, scenario.expenses).totalEducationCost
  const studentContribution = scenario.studentContribution ?? 0
  const currentPrincipal = currentLoanSummary.principal
  const currentRate = currentLoanSummary.annualInterestRate
  const currentTenureYears = currentLoanSummary.tenureYears
  const currentMoratoriumMonths = currentLoanSummary.moratoriumMonths
  const currentMoratoriumTreatment = currentLoanSummary.moratoriumTreatment
  const currentTotalInterest = currentLoanSummary.totalInterest

  const suggestions = []

  // 1. Negotiate lower interest rate
  if (currentRate > 8) {
    // Calculate EMI with 0.5% lower rate
    const lowerRate = Math.max(currentRate - 0.5, 7.0)
    const lowerRateLoan = calculateLoan({
      principal: currentPrincipal,
      annualInterestRate: lowerRate,
      tenureYears: currentTenureYears,
      moratoriumMonths: currentMoratoriumMonths,
      moratoriumTreatment: currentMoratoriumTreatment,
    })
    const emiSaving = currentMonthlyEmi - lowerRateLoan.monthlyEmi
    const interestSaving = currentTotalInterest - lowerRateLoan.totalInterest

    suggestions.push({
      title: 'Negotiate Lower Interest Rate',
      description: `Current rate: ${currentRate}%. Reducing to ${lowerRate}% would lower EMI by ${formatINR(Math.round(emiSaving))}/month and save ${formatINR(interestSaving)} in total interest.`,
      action: 'Compare offers from multiple banks. Negotiate with your preferred bank using competing offers.'
    })
  }

  // 2. Extend loan tenure
  if (currentTenureYears < 15) {
    const extendedTenure = Math.min(currentTenureYears + 5, 20)
    const extendedLoan = calculateLoan({
      principal: currentPrincipal,
      annualInterestRate: currentRate,
      tenureYears: extendedTenure,
      moratoriumMonths: currentMoratoriumMonths,
      moratoriumTreatment: currentMoratoriumTreatment,
    })
    const emiReduction = currentMonthlyEmi - extendedLoan.monthlyEmi
    const extraInterest = extendedLoan.totalInterest - currentTotalInterest

    suggestions.push({
      title: 'Extend Loan Tenure',
      description: `Extending from ${currentTenureYears} to ${extendedTenure} years reduces EMI by ${formatINR(Math.round(emiReduction))}/month but increases total interest by ${formatINR(extraInterest)}.`,
      action: 'Ask your lender about extending tenure. Calculate the EMI difference vs. total interest cost before deciding.'
    })
  }

  // 3. Increase student contribution (if current contribution is low relative to total cost)
  const contributionPct = totalEducationCost > 0 ? (studentContribution / totalEducationCost) * 100 : 0
  if (studentContribution > 0 && contributionPct < 30 && totalEducationCost > 0) {
    // Calculate what EMI would be with 10% more contribution
    const additionalContribution = Math.min(totalEducationCost * 0.1, totalEducationCost - studentContribution)
    const newPrincipal = Math.max(0, currentPrincipal - additionalContribution)
    if (newPrincipal < currentPrincipal) {
      const increasedContributionLoan = calculateLoan({
        principal: newPrincipal,
        annualInterestRate: currentRate,
        tenureYears: currentTenureYears,
        moratoriumMonths: currentMoratoriumMonths,
        moratoriumTreatment: currentMoratoriumTreatment,
      })
      const emiReduction = currentMonthlyEmi - increasedContributionLoan.monthlyEmi
      const interestSaving = currentTotalInterest - increasedContributionLoan.totalInterest

      suggestions.push({
        title: 'Increase Student Contribution',
        description: `Adding ${formatINR(additionalContribution)} to your contribution (new total: ${formatINR(studentContribution + additionalContribution)}) would reduce EMI by ${formatINR(Math.round(emiReduction))}/month and save ${formatINR(interestSaving)} in interest.`,
        action: 'Consider increasing your contribution using savings, family support, or part-time income.'
      })
    }
  }

  // 4. Prepayment strategy (if rate > 8% and tenure > 5 years)
  if (currentRate > 8 && currentTenureYears > 5 && currentPrincipal > 0) {
    // Calculate impact of 10% annual prepayment
    const prepaymentAmount = currentPrincipal * 0.1
    const prepaymentLoan = calculateLoan({
      principal: currentPrincipal - prepaymentAmount,
      annualInterestRate: currentRate,
      tenureYears: currentTenureYears,
      moratoriumMonths: currentMoratoriumMonths,
      moratoriumTreatment: currentMoratoriumTreatment,
    })
    const emiReduction = currentMonthlyEmi - prepaymentLoan.monthlyEmi
    const interestSaving = currentTotalInterest - prepaymentLoan.totalInterest

    suggestions.push({
      title: 'Annual Prepayment (10% of Principal)',
      description: `Prepaying ${formatINR(prepaymentAmount)} annually reduces EMI by ${formatINR(Math.round(emiReduction))}/month and saves ${formatINR(interestSaving)} in total interest.`,
      action: 'Check prepayment terms with your lender. Allocate annual bonuses/salary hikes toward prepayment.'
    })
  }

  if (suggestions.length === 0) {
    return 'Your current EMI structure appears optimized for your given parameters. Consider the general strategies above if you need further reduction.'
  }

  let response = `**Strategies to Reduce Your EMI (Current: ${formatINR(Math.round(currentMonthlyEmi))}/month)**\n\n`
  suggestions.forEach((s, i) => {
    response += `${i + 1}. **${s.title}**\n`
    response += `${s.description}\n`
    response += `💡 Action: ${s.action}\n\n`
  })

  response += `⚠️ **Important:** Extending tenure reduces EMI but increases total interest paid. Always calculate the total cost before deciding. Prepayment terms vary by lender — confirm penalties before committing.`

  return response
}

/**
 * Builds response for interest analysis
 */
export function buildInterestAnalysisResponse(
  totalInterest: number,
  loanPrincipal: number,
  totalRepayment: number
): string {
  const interestPercentage = loanPrincipal > 0 ? ((totalInterest / loanPrincipal) * 100).toFixed(1) : '0'
  
  let response = `**Interest Cost Analysis**\n\n`
  response += `**Total Interest Payable:** ${formatINR(totalInterest)}\n`
  response += `**Loan Principal:** ${formatINR(loanPrincipal)}\n`
  response += `**Interest as % of Principal:** ${interestPercentage}%\n\n`
  
  const interestPct = (totalInterest / totalRepayment) * 100
  response += `**Interest as % of Total Repayment:** ${interestPct.toFixed(1)}%\n\n`
  
  if (totalInterest > loanPrincipal) {
    response += `⚠️ **Concern:** You will pay more in interest than the principal amount. You'll repay more than double the borrowed amount.\n\n`
    response += `💡 **Suggested Action:** Consider shorter tenure, lower interest rate, or higher student contribution to reduce total interest.`
  } else if (totalInterest > loanPrincipal * 0.5) {
    response += `⚠️ **Note:** Interest exceeds 50% of principal. This is a significant additional cost.\n\n`
    response += `💡 **Suggested Action:** Consider shorter tenure, lower interest rate, or higher student contribution to reduce total interest.`
  } else {
    response += `✅ **Good:** Interest burden is relatively low (${((totalInterest / loanPrincipal) * 100).toFixed(1)}% of principal).`
  }
  
  return response
}

/**
 * Builds response for loan repayment questions
 */
export function buildLoanRepaymentResponse(
  scenario: any,
  _loanSummary: any,
  monthlyEmi: number,
  totalInterest: number,
  totalRepayment: number
): string {
  let response = `**Loan Repayment Details**\n\n`
  response += `**Loan Principal:** ${formatINR(scenario.loan.principal)}\n`
  response += `**Interest Rate:** ${scenario.loan.annualInterestRate}% p.a.\n`
  response += `**Tenure:** ${scenario.loan.tenureYears} years (${scenario.loan.tenureYears * 12} months)\n`
  response += `**Monthly EMI:** ${formatINR(Math.round(monthlyEmi))}\n`
  response += `**Total Interest:** ${formatINR(totalInterest)}\n`
  response += `**Total Repayment:** ${formatINR(totalRepayment)}\n\n`
  
  if (scenario.loan.moratoriumMonths > 0) {
    response += `**Moratorium:** ${scenario.loan.moratoriumMonths} months (${scenario.loan.moratoriumTreatment})\n`
    response += `Note: Interest accrues during moratorium and is added to principal.\n\n`
  }
  
  response += `**Repayment Schedule:**\n`
  response += `• Monthly EMI: ${formatINR(Math.round(monthlyEmi))} for ${scenario.loan.tenureYears * 12} months\n`
  response += `• Interest component decreases each month (reducing balance method)\n`
  response += `• Principal component increases each month\n\n`
  
  if (scenario.loan.annualInterestRate > 8 && scenario.loan.tenureYears > 10) {
    response += `\n💡 **Prepayment Tip:** With your interest rate and tenure, even small annual prepayments (e.g., 10% of outstanding principal) can save significant interest and reduce tenure.`
  }
  
  return response
}

/**
 * Builds response for student contribution guidance
 */
export function buildStudentContributionResponse(_scenario: any, totalEducationCost: number, studentContribution: number): string {
  const contributionPct = totalEducationCost > 0 ? (studentContribution / totalEducationCost) * 100 : 0
  const loanRequired = Math.max(0, totalEducationCost - studentContribution)
  
  let response = `**Student Contribution Analysis**\n\n`
  response += `**Total Education Cost:** ${formatINR(totalEducationCost)}\n`
  response += `**Your Contribution:** ${formatINR(studentContribution)} (${contributionPct.toFixed(1)}%)\n`
  response += `**Loan Required:** ${formatINR(loanRequired)}\n\n`
  
  if (studentContribution === 0) {
    return `⚠️ **Concern:** You have not allocated any personal contribution. The entire ${formatINR(totalEducationCost)} would need to be borrowed.\n\n💡 **Suggested Action:** Even a modest contribution (5-10%) significantly reduces your loan burden and total interest paid.`
  }
  
  if (contributionPct < 20) {
    return `⚠️ **Warning:** Your contribution of ${(studentContribution / totalEducationCost * 100).toFixed(1)}% is relatively low. A higher contribution reduces both principal and interest burden.\n\n💡 **Suggested Action:** Explore part-time work, family support, or scholarship opportunities to increase your contribution.`
  }
  
  if (contributionPct >= 50) {
    return `✅ **Excellent:** Your contribution of ${(studentContribution / totalEducationCost * 100).toFixed(1)}% provides a strong financial foundation with minimal loan dependency.`
  }
  
  return response + `✅ **Good:** Your contribution of ${contributionPct.toFixed(1)}% provides a balanced approach to financing your education.`
}

/**
 * Builds response for scholarship guidance
 */
export function buildScholarshipGuidanceResponse(): string {
  return `**Scholarship & Financial Aid Guidance**\n\n` +
    `**Types of Financial Aid Available:**\n` +
    `• **Merit-based Scholarships:** Based on academic excellence, entrance exam scores\n` +
    `• **Need-based Grants:** For students with financial need\n` +
    `• **Category-based Scholarships:** SC/ST/OBC, minority, women, sports, differently-abled\n` +
    `• **Institutional Scholarships:** University-specific merit/need-based awards\n` +
    `• **Government Schemes:** Central/State government scholarship portals\n\n` +
    `**Where to Find Scholarships:**\n` +
    `• **National Scholarship Portal (NSP):** scholarships.gov.in - Central govt schemes\n` +
    `• **State Portals:** Most states have their own scholarship portals\n` +
    `• **University Websites:** Check individual university scholarship pages\n` +
    `• **AICTE/UGC Schemes:** Pragati, Saksham, Ishan Uday, etc.\n\n` +
    `💡 **Action Steps:**\n` +
    `1. Register on National Scholarship Portal (scholarships.gov.in)\n` +
    `2. Check your university's financial aid office\n` +
    `3. Prepare documents: Income certificate, caste certificate, mark sheets, admission letter\n` +
    `4. Apply early - many scholarships have early deadlines\n` +
    `5. Apply to multiple scholarships to increase chances`
}

/**
 * Builds response for university comparison
 */
export function buildUniversityComparisonResponse(
  comparisonOptions: Array<{
    id: string
    institutionName: string
    courseName: string
    durationYears: number
    totalEducationCost: number
    loanRequirement: number
    loanDetails: {
      loanPrincipal: number
      monthlyEmi: number
      totalInterest: number
      totalRepayment: number
    } | null
  }>,
  _scenario: any
): string {
  const validOptions = comparisonOptions.filter(opt => opt.totalEducationCost > 0)

  if (validOptions.length === 0) {
    return `**University Comparison**\n\nNo valid university options available for comparison. Add universities in the University Comparison module with complete cost data.`
  }

  if (validOptions.length === 1) {
    const opt = validOptions[0]!
    let response = `**University Comparison**\n\n`
    response += `Only one university available for comparison:\n\n`
    response += `**${opt.institutionName}** (${opt.courseName})\n`
    response += `• Duration: ${opt.durationYears} year${opt.durationYears !== 1 ? 's' : ''}\n`
    response += `• Total Education Cost: ${formatINR(opt.totalEducationCost)}\n`
    if (opt.loanRequirement > 0) {
      response += `• Loan Required: ${formatINR(opt.loanRequirement)}\n`
      if (opt.loanDetails) {
        response += `• Monthly EMI: ${formatINR(Math.round(opt.loanDetails.monthlyEmi))}\n`
        response += `• Total Interest: ${formatINR(opt.loanDetails.totalInterest)}\n`
        response += `• Total Repayment: ${formatINR(opt.loanDetails.totalRepayment)}\n`
      }
    } else {
      response += `• No loan required (fully self-funded)\n`
    }
    response += `\n💡 **Suggested Action:** Add more universities in the Comparison module to see relative affordability.`
    return response
  }

  // Multiple options - find cheapest and most expensive
  // We know validOptions.length >= 2 here, so [0] is safe
  const firstOption = validOptions[0]!
  const cheapest = validOptions.reduce((min, opt) => opt.totalEducationCost < min.totalEducationCost ? opt : min, firstOption)
  const mostExpensive = validOptions.reduce((max, opt) => opt.totalEducationCost > max.totalEducationCost ? opt : max, firstOption)
  const costDiff = mostExpensive.totalEducationCost - cheapest.totalEducationCost
  const pctDiff = ((costDiff / cheapest.totalEducationCost) * 100).toFixed(1)

  let response = `**University Comparison (${validOptions.length} options)**\n\n`
  response += `**Most Affordable:** ${cheapest.institutionName} (${cheapest.courseName})\n`
  response += `• Total Cost: ${formatINR(cheapest.totalEducationCost)}\n`
  if (cheapest.loanRequirement > 0 && cheapest.loanDetails) {
    response += `• Loan Required: ${formatINR(cheapest.loanRequirement)} | EMI: ${formatINR(Math.round(cheapest.loanDetails.monthlyEmi))}/mo | Total Interest: ${formatINR(cheapest.loanDetails.totalInterest)}\n`
  } else {
    response += `• No loan required\n`
  }
  response += `\n`

  response += `**Most Expensive:** ${mostExpensive.institutionName} (${mostExpensive.courseName})\n`
  response += `• Total Cost: ${formatINR(mostExpensive.totalEducationCost)} (${pctDiff}% more than cheapest)\n`
  if (mostExpensive.loanRequirement > 0 && mostExpensive.loanDetails) {
    response += `• Loan Required: ${formatINR(mostExpensive.loanRequirement)} | EMI: ${formatINR(Math.round(mostExpensive.loanDetails.monthlyEmi))}/mo | Total Interest: ${formatINR(mostExpensive.loanDetails.totalInterest)}\n`
  } else {
    response += `• No loan required\n`
  }
  response += `\n`

  // Show all options in a summary table
  response += `**All Options Summary:**\n`
  validOptions.forEach((opt, idx) => {
    const marker = opt.id === cheapest.id ? ' ✅ (cheapest)' : opt.id === mostExpensive.id ? ' ⚠️ (costliest)' : ''
    response += `${idx + 1}. ${opt.institutionName} (${opt.courseName}) — ${formatINR(opt.totalEducationCost)}${marker}\n`
    if (opt.loanRequirement > 0 && opt.loanDetails) {
      response += `   Loan: ${formatINR(opt.loanRequirement)} | EMI: ${formatINR(Math.round(opt.loanDetails.monthlyEmi))}/mo | Interest: ${formatINR(opt.loanDetails.totalInterest)}\n`
    }
  })

  response += `\n💡 **Suggested Action:** Consider total cost difference alongside academic quality, placement records, and location. Lower loan requirement means lower EMI and total interest.`

  return response
}

/**
 * Builds response for financial risk analysis
 */
export function buildFinancialRiskResponse(
  _scenario: {
    loan: {
      annualInterestRate: number
      tenureYears: number
      moratoriumMonths: number
      moratoriumTreatment: 'none' | 'simple-interest-estimate'
    }
  },
  insights: Array<{
    id: string
    category: string
    severity: 'info' | 'warning' | 'concern'
    title: string
    description: string
    actionable?: boolean
    suggestedAction?: string
  }>
): string {
  // Filter insights for risk-related categories
  const riskInsights = insights.filter(i =>
    i.category === 'risk' ||
    i.category === 'emi-burden' ||
    i.category === 'interest-burden' ||
    i.category === 'loan-ratio' ||
    i.id === 'high-interest-rate' ||
    i.id === 'moderate-interest-rate' ||
    i.id === 'long-tenure' ||
    i.id === 'moratorium-interest' ||
    i.id === 'high-emi-burden' ||
    i.id === 'moderate-emi-burden' ||
    i.id === 'low-emi-burden' ||
    i.id === 'high-interest-burden' ||
    i.id === 'moderate-interest-burden' ||
    i.id === 'moderate-low-interest-burden' ||
    i.id === 'high-loan-ratio' ||
    i.id === 'moderate-loan-ratio' ||
    i.id === 'low-loan-ratio'
  )

  if (riskInsights.length === 0) {
    return `**Financial Risk Assessment**\n\nNo significant risk factors identified based on your current inputs. Complete all fields for comprehensive risk analysis.`
  }

  let response = `**Financial Risk Assessment** (${riskInsights.length} risk factor${riskInsights.length !== 1 ? 's' : ''} identified)\n\n`

  // Group by severity
  const concerns = riskInsights.filter(i => i.severity === 'concern')
  const warnings = riskInsights.filter(i => i.severity === 'warning')
  const infos = riskInsights.filter(i => i.severity === 'info')

  if (concerns.length > 0) {
    response += `🔴 **Critical Concerns (${concerns.length})**\n`
    concerns.forEach(insight => {
      response += `**${insight.title}**\n`
      response += `${insight.description}\n`
      if (insight.actionable && insight.suggestedAction) {
        response += `💡 Action: ${insight.suggestedAction}\n`
      }
      response += `\n`
    })
  }

  if (warnings.length > 0) {
    response += `🟡 **Warnings (${warnings.length})**\n`
    warnings.forEach(insight => {
      response += `**${insight.title}**\n`
      response += `${insight.description}\n`
      if (insight.actionable && insight.suggestedAction) {
        response += `💡 Action: ${insight.suggestedAction}\n`
      }
      response += `\n`
    })
  }

  if (infos.length > 0) {
    response += `🔵 **Informational (${infos.length})**\n`
    infos.forEach(insight => {
      response += `**${insight.title}**\n`
      response += `${insight.description}\n`
      if (insight.actionable && insight.suggestedAction) {
        response += `💡 Action: ${insight.suggestedAction}\n`
      }
      response += `\n`
    })
  }

  return response.trim()
}

/**
 * Builds response for tax benefits
 */
export function buildTaxBenefitsResponse(): string {
  return `**Education Loan Tax Benefits (Section 80E)**\n\n` +
    `Under Section 80E of the Income Tax Act:\n` +
    `• Interest paid on education loans is **fully deductible** for up to 8 years from the year repayment begins\n` +
    `• This deduction is available **only under the old tax regime**\n` +
    `• If you opt for the new tax regime (Section 115BAC), this deduction is **NOT available**.\n\n` +
    `⚠️ **Important:** The deduction is for **interest only**, not principal repayment.\n\n` +
    `💡 **Action Steps:**\n` +
    `1. Check which tax regime applies to you (old vs new regime)\n` +
    `2. Obtain interest certificate from your lender annually\n` +
    `3. Claim deduction under Section 80E when filing taxes (old regime only)\n` +
    `4. Keep loan documents and interest certificates for records`
}

/**
 * Builds response for loan insurance
 */
export function buildLoanInsuranceResponse(loanPrincipal: number): string {
  if (loanPrincipal <= 1000000) {
    return `**Loan Insurance**\n\nYour loan amount (${formatINR(loanPrincipal)}) is below ₹10L. Loan insurance is typically recommended for larger loans (₹10L+).`
  }
  
  return `**Loan Insurance Consideration**\n\n` +
    `**Loan Amount:** ${formatINR(loanPrincipal)}\n\n` +
    `**When to Consider Loan Insurance:**\n` +
    `• You have **dependants** who would struggle with EMI payments\n` +
    `• You have **limited existing life insurance** coverage\n` +
    `• You want to protect **co-borrowers/co-applicants** from inheriting the debt\n\n` +
    `**Types of Loan Insurance:**\n` +
    `• **Term Insurance (Recommended):** Pure term cover = loan amount. Usually cheaper, covers all liabilities.\n` +
    `• **Loan Protection Plans:** Lender-provided, often more expensive, coverage reduces with loan balance\n\n` +
    `💡 **Action Steps:**\n` +
    `1. Assess your existing life insurance coverage\n` +
    `2. Evaluate dependants' financial dependence on your income\n` +
    `3. Compare pure term plans vs lender-provided loan protection\n` +
    `4. Pure term plans are usually more cost-effective than lender-provided loan insurance`
}

/**
 * Builds fallback response for unrecognized questions
 */
export function buildFallbackResponse(): string {
  return `I'm not sure I understand your question completely. Could you please rephrase or ask about one of these topics?\n\n` +
    `**I can help you with:**\n` +
    `• 💰 **Education Costs:** "What costs am I missing?" | "Can I afford this education?"\n` +
    `• 💳 **EMI & Repayment:** "What's my EMI?" | "How to reduce EMI?" | "Explain my repayment"\n` +
    `• 💸 **Interest & Costs:** "How much interest will I pay?" | "Total interest cost"\n` +
    `• 🏫 **University Comparison:** "Which university is cheaper?" | "Compare my options"\n` +
    `• 💰 **Student Contribution:** "How much should I contribute?" | "How much should I save?"\n` +
    `• 🎓 **Scholarships & Aid:** "What scholarships are available?" | "How to apply for financial aid"\n` +
    `• ⚠️ **Financial Risks:** "What are the risks?" | "What if I can't pay EMI?"\n` +
    `• 💰 **Tax Benefits:** "Section 80E benefits" | "Tax deduction on education loan"\n` +
    `• 🛡️ **Loan Insurance:** "Do I need loan insurance?" | "Should I get loan insurance?"\n` +
    `• 📊 **Full Summary:** "Give me a financial summary" | "Complete financial picture"\n\n` +
    `💡 Try rephrasing your question or pick from the suggested questions above.`
}