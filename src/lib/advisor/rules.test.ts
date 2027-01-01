import { describe, expect, it } from 'vitest'
import { generateAdvisorInsights } from './rules'

describe('generateAdvisorInsights', () => {
  const baseScenario = {
    institutionName: 'Test University',
    courseName: 'B.Tech Computer Science',
    durationYears: 4,
    expenses: {
      tuitionPerYear: 250000,
      accommodationPerYear: 80000,
      foodPerYear: 60000,
      transportPerYear: 24000,
      booksAndEquipmentPerYear: 15000,
      otherPerYear: 20000,
      oneTimeCosts: 60000,
    },
    studentContribution: 500000,
    expectedMonthlyIncome: 50000,
    loan: {
      principal: 1500000,
      annualInterestRate: 9.5,
      tenureYears: 10,
      moratoriumMonths: 0,
      moratoriumTreatment: 'none' as const,
    },
  }

  const baseComparisonOptions = [
    {
      id: 'opt-1',
      institutionName: 'University A',
      courseName: 'B.Tech CS',
      durationYears: 4,
      expenses: {
        tuitionPerYear: 200000,
        accommodationPerYear: 80000,
        foodPerYear: 60000,
        transportPerYear: 24000,
        booksAndEquipmentPerYear: 15000,
        otherPerYear: 20000,
        oneTimeCosts: 60000,
      },
      dataSource: 'user-entered' as const,
    },
    {
      id: 'opt-2',
      institutionName: 'University B',
      courseName: 'B.Tech CS',
      durationYears: 4,
      expenses: {
        tuitionPerYear: 300000,
        accommodationPerYear: 100000,
        foodPerYear: 70000,
        transportPerYear: 30000,
        booksAndEquipmentPerYear: 20000,
        otherPerYear: 25000,
        oneTimeCosts: 80000,
      },
      dataSource: 'user-entered' as const,
    },
  ]

  describe('Education affordability analysis', () => {
    it('flags high loan-to-cost ratio as concern', () => {
      const scenario = {
        ...baseScenario,
        studentContribution: 100000, // Low contribution -> high loan ratio
      }
      const result = generateAdvisorInsights(scenario, [])
      const highRatioInsight = result.insights.find(i => i.id === 'high-loan-ratio')
      expect(highRatioInsight).toBeDefined()
      expect(highRatioInsight?.severity).toBe('concern')
    })

    it('flags zero contribution as concern', () => {
      const scenario = {
        ...baseScenario,
        studentContribution: 0,
      }
      const result = generateAdvisorInsights(scenario, [])
      const zeroContrib = result.insights.find(i => i.id === 'zero-contribution')
      expect(zeroContrib).toBeDefined()
      expect(zeroContrib?.severity).toBe('concern')
    })

    it('flags low contribution as warning', () => {
      const scenario = {
        ...baseScenario,
        studentContribution: 100000, // ~5%
      }
      const result = generateAdvisorInsights(scenario, [])
      const lowContrib = result.insights.find(i => i.id === 'low-contribution')
      expect(lowContrib).toBeDefined()
      expect(lowContrib?.severity).toBe('warning')
    })

    it('reports low loan ratio as warning at 50%', () => {
      // 50% loan ratio = studentContribution = 50% of totalEducationCost
      const scenario = {
        ...baseScenario,
        studentContribution: 928000, // 50% of 1856000
      }
      const result = generateAdvisorInsights(scenario, [])
      const lowRatio = result.insights.find(i => i.id === 'low-loan-ratio')
      expect(lowRatio).toBeDefined()
      expect(lowRatio?.severity).toBe('warning')
    })
  })

  describe('EMI burden analysis', () => {
    it('flags high EMI-to-income ratio as concern', () => {
      const scenario = {
        ...baseScenario,
        expectedMonthlyIncome: 30000, // Low income -> high EMI ratio
      }
      const result = generateAdvisorInsights(scenario, [])
      const highEmi = result.insights.find(i => i.id === 'high-emi-burden')
      expect(highEmi).toBeDefined()
      expect(highEmi?.severity).toBe('concern')
    })

    it('flags moderate EMI-to-income ratio as warning', () => {
      const scenario = {
        ...baseScenario,
        expectedMonthlyIncome: 40000,
      }
      const result = generateAdvisorInsights(scenario, [])
      const moderateEmi = result.insights.find(i => i.id === 'low-emi-burden')
      expect(moderateEmi).toBeDefined()
      expect(moderateEmi?.severity).toBe('warning')
    })

    it('reports healthy EMI ratio as info', () => {
      const scenario = {
        ...baseScenario,
        expectedMonthlyIncome: 100000,
      }
      const result = generateAdvisorInsights(scenario, [])
      const healthyEmi = result.insights.find(i => i.id === 'healthy-emi-burden')
      expect(healthyEmi).toBeDefined()
      expect(healthyEmi?.severity).toBe('info')
    })

    it('flags missing income data as warning', () => {
      const scenario = {
        ...baseScenario,
        expectedMonthlyIncome: null,
      }
      const result = generateAdvisorInsights(scenario, [])
      const missingIncome = result.insights.find(i => i.id === 'missing-income-data')
      expect(missingIncome).toBeDefined()
      expect(missingIncome?.severity).toBe('warning')
    })
  })

  describe('Interest burden analysis', () => {
    it('flags high interest burden as concern', () => {
      const scenario = {
        ...baseScenario,
        loan: {
          principal: 2000000,
          annualInterestRate: 12,
          tenureYears: 20,
          moratoriumMonths: 0,
          moratoriumTreatment: 'none' as const,
        },
      }
      const result = generateAdvisorInsights(scenario, [])
      const highInterest = result.insights.find(i => i.id === 'high-interest-burden')
      expect(highInterest).toBeDefined()
      expect(highInterest?.severity).toBe('concern')
    })
  })

  describe('University comparison insights', () => {
    it('generates cost comparison insight', () => {
      const scenario = { ...baseScenario }
      const result = generateAdvisorInsights(scenario, baseComparisonOptions)
      const comparisonInsight = result.insights.find(i => i.id === 'comparison-cost-difference')
      expect(comparisonInsight).toBeDefined()
      expect(comparisonInsight?.severity).toBe('info')
    })
  })

  describe('Risk warnings', () => {
    it('flags high interest rate as concern', () => {
      const scenario = {
        ...baseScenario,
        loan: {
          ...baseScenario.loan,
          annualInterestRate: 14,
        },
      }
      const result = generateAdvisorInsights(scenario, [])
      const highRate = result.insights.find(i => i.id === 'high-interest-rate')
      expect(highRate).toBeDefined()
      expect(highRate?.severity).toBe('concern')
    })

    it('flags moderate interest rate as warning', () => {
      const scenario = {
        ...baseScenario,
        loan: {
          ...baseScenario.loan,
          annualInterestRate: 11,
        },
      }
      const result = generateAdvisorInsights(scenario, [])
      const moderateRate = result.insights.find(i => i.id === 'moderate-interest-rate')
      expect(moderateRate).toBeDefined()
      expect(moderateRate?.severity).toBe('warning')
    })

    it('flags long tenure as warning', () => {
      const scenario = {
        ...baseScenario,
        loan: {
          ...baseScenario.loan,
          tenureYears: 20,
        },
      }
      const result = generateAdvisorInsights(scenario, [])
      const longTenure = result.insights.find(i => i.id === 'long-tenure')
      expect(longTenure).toBeDefined()
      expect(longTenure?.severity).toBe('warning')
    })
  })

  describe('Practical recommendations', () => {
    it('includes tax benefits recommendation', () => {
      const result = generateAdvisorInsights(baseScenario, [])
      const taxBenefit = result.insights.find(i => i.id === 'tax-benefits')
      expect(taxBenefit).toBeDefined()
      expect(taxBenefit?.severity).toBe('info')
      expect(taxBenefit?.actionable).toBe(true)
    })

    it('includes loan insurance recommendation for large loans', () => {
      const scenario = {
        ...baseScenario,
        loan: {
          ...baseScenario.loan,
          principal: 1500000,
        },
      }
      const result = generateAdvisorInsights(scenario, [])
      const insurance = result.insights.find(i => i.id === 'loan-insurance')
      expect(insurance).toBeDefined()
      expect(insurance?.severity).toBe('info')
    })
  })

  describe('Summary generation', () => {
    it('generates concern summary when concerns exist', () => {
      const scenario = {
        ...baseScenario,
        loan: { ...baseScenario.loan, annualInterestRate: 14 },
        studentContribution: 100000,
        expectedMonthlyIncome: 30000,
      }
      const result = generateAdvisorInsights(scenario, [])
      expect(result.hasConcerns).toBe(true)
      expect(result.summary).toContain('critical concern')
    })

    it('generates warning summary when only warnings exist', () => {
      const scenario = {
        ...baseScenario,
        loan: { ...baseScenario.loan, annualInterestRate: 11 },
        expectedMonthlyIncome: 40000,
        studentContribution: 1000000, // High enough to avoid loan ratio concern
      }
      const result = generateAdvisorInsights(scenario, [])
      expect(result.hasWarnings).toBe(true)
      expect(result.hasConcerns).toBe(false)
      expect(result.summary).toContain('warning')
    })

    it('generates info summary when only info insights exist', () => {
      const scenario = {
        ...baseScenario,
        studentContribution: 1000000,
        expectedMonthlyIncome: 100000,
        loan: { ...baseScenario.loan, annualInterestRate: 8, tenureYears: 5 },
      }
      const result = generateAdvisorInsights(scenario, [])
      expect(result.hasWarnings).toBe(false)
      expect(result.hasConcerns).toBe(false)
      expect(result.summary).toContain('informational')
    })
  })
})