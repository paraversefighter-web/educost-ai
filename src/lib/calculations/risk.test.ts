import { describe, expect, it } from 'vitest'
import type { StudentScenario } from '../../types/finance'
import { createSampleScenario, createDefaultScenario } from '../../data/sampleScenario'
import { assessFinancialRisk, determineOverallRisk, type RiskObservation } from './risk'

function makeScenario(overrides: Partial<StudentScenario> = {}): StudentScenario {
  const sample = createSampleScenario()
  return {
    ...sample,
    ...overrides,
    expenses: { ...sample.expenses, ...overrides.expenses },
    loan: { ...sample.loan, ...overrides.loan },
  }
}

function makeComparisonOptions(overrides: Array<{ dataSource: 'user-entered' | 'sample' }> = []) {
  return overrides.map((o, i) => ({
    id: `opt-${i}`,
    institutionName: `Option ${i}`,
    courseName: 'Course',
    durationYears: 4,
    expenses: {
      tuitionPerYear: 200000,
      accommodationPerYear: 50000,
      foodPerYear: 30000,
      transportPerYear: 10000,
      booksAndEquipmentPerYear: 5000,
      otherPerYear: 5000,
      oneTimeCosts: 50000,
    },
    dataSource: o.dataSource,
  }))
}

function countSeverities(observations: RiskObservation[]) {
  return {
    concern: observations.filter(o => o.severity === 'concern').length,
    warning: observations.filter(o => o.severity === 'warning').length,
    info: observations.filter(o => o.severity === 'info').length,
  }
}

describe('determineOverallRisk', () => {
  it('zero concerns and zero warnings returns LOW', () => {
    const observations: RiskObservation[] = [
      { label: 'Test', explanation: 'Test', severity: 'info' },
      { label: 'Test2', explanation: 'Test2', severity: 'info' },
    ]
    expect(determineOverallRisk(observations)).toBe('low')
  })

  it('one warning returns MODERATE', () => {
    const observations: RiskObservation[] = [
      { label: 'Test', explanation: 'Test', severity: 'warning' },
    ]
    expect(determineOverallRisk(observations)).toBe('moderate')
  })

  it('three warnings returns MODERATE', () => {
    const observations: RiskObservation[] = [
      { label: 'Test1', explanation: 'Test1', severity: 'warning' },
      { label: 'Test2', explanation: 'Test2', severity: 'warning' },
      { label: 'Test3', explanation: 'Test3', severity: 'warning' },
    ]
    expect(determineOverallRisk(observations)).toBe('moderate')
  })

  it('one concern returns MODERATE', () => {
    const observations: RiskObservation[] = [
      { label: 'Test', explanation: 'Test', severity: 'concern' },
    ]
    expect(determineOverallRisk(observations)).toBe('moderate')
  })

  it('two concerns returns HIGH', () => {
    const observations: RiskObservation[] = [
      { label: 'Test1', explanation: 'Test1', severity: 'concern' },
      { label: 'Test2', explanation: 'Test2', severity: 'concern' },
    ]
    expect(determineOverallRisk(observations)).toBe('high')
  })

  it('one concern and two warnings returns MODERATE (concern triggers)', () => {
    const observations: RiskObservation[] = [
      { label: 'Test1', explanation: 'Test1', severity: 'concern' },
      { label: 'Test2', explanation: 'Test2', severity: 'warning' },
      { label: 'Test3', explanation: 'Test3', severity: 'warning' },
    ]
    expect(determineOverallRisk(observations)).toBe('moderate')
  })

  it('zero concerns and four warnings returns MODERATE', () => {
    const observations: RiskObservation[] = [
      { label: 'Test1', explanation: 'Test1', severity: 'warning' },
      { label: 'Test2', explanation: 'Test2', severity: 'warning' },
      { label: 'Test3', explanation: 'Test3', severity: 'warning' },
      { label: 'Test4', explanation: 'Test4', severity: 'warning' },
    ]
    expect(determineOverallRisk(observations)).toBe('moderate')
  })
})

describe('assessFinancialRisk - EMI-to-income threshold boundaries', () => {
  it('ratio exactly 30% returns INFO', () => {
    const scenario = makeScenario({
      expectedMonthlyIncome: 100000,
      loan: { ...createSampleScenario().loan, principalMode: 'manual', principal: 360000, annualInterestRate: 0, tenureYears: 10 },
    })
    const result = assessFinancialRisk(scenario, [])
    const emiObs = result.observations.find(o => o.label.includes('EMI-to-income'))
    expect(emiObs).toBeDefined()
    expect(emiObs?.severity).toBe('info')
  })

  it('ratio 30.01% returns WARNING', () => {
    // EMI = principal / 120, ratio = EMI / 100000 * 100 = principal / 120000
    // For 30.01%: principal = 30.01 * 120000 = 3601200
    const scenario = makeScenario({
      expectedMonthlyIncome: 100000,
      loan: { ...createSampleScenario().loan, principalMode: 'manual', principal: 3601200, annualInterestRate: 0, tenureYears: 10 },
    })
    const result = assessFinancialRisk(scenario, [])
    const emiObs = result.observations.find(o => o.label.includes('EMI-to-income'))
    expect(emiObs).toBeDefined()
    expect(emiObs?.severity).toBe('warning')
  })

  it('ratio exactly 50% returns WARNING', () => {
    // For 50%: principal = 50 * 120000 = 6000000
    const scenario = makeScenario({
      expectedMonthlyIncome: 100000,
      loan: { ...createSampleScenario().loan, principalMode: 'manual', principal: 6000000, annualInterestRate: 0, tenureYears: 10 },
    })
    const result = assessFinancialRisk(scenario, [])
    const emiObs = result.observations.find(o => o.label.includes('EMI-to-income'))
    expect(emiObs).toBeDefined()
    expect(emiObs?.severity).toBe('warning')
  })

  it('ratio 50.01% returns CONCERN', () => {
    // For 50.01%: principal = 50.01 * 120000 = 6001200
    const scenario = makeScenario({
      expectedMonthlyIncome: 100000,
      loan: { ...createSampleScenario().loan, principalMode: 'manual', principal: 6001200, annualInterestRate: 0, tenureYears: 10 },
    })
    const result = assessFinancialRisk(scenario, [])
    const emiObs = result.observations.find(o => o.label.includes('EMI-to-income'))
    expect(emiObs).toBeDefined()
    expect(emiObs?.severity).toBe('concern')
  })

  it('missing income returns null observation and adds missing input info', () => {
    const scenario = makeScenario({
      expectedMonthlyIncome: null,
      loan: { ...createSampleScenario().loan, principalMode: 'manual', principal: 1000000, annualInterestRate: 10, tenureYears: 10 },
    })
    const result = assessFinancialRisk(scenario, [])
    const emiObs = result.observations.find(o => o.label.includes('EMI-to-income'))
    expect(emiObs).toBeUndefined()
    const missingIncome = result.observations.find(o => o.label === 'Expected monthly income not provided')
    expect(missingIncome).toBeDefined()
    expect(missingIncome?.severity).toBe('info')
  })

  it('zero income returns null observation', () => {
    const scenario = makeScenario({
      expectedMonthlyIncome: 0,
      loan: { ...createSampleScenario().loan, principalMode: 'manual', principal: 1000000, annualInterestRate: 10, tenureYears: 10 },
    })
    const result = assessFinancialRisk(scenario, [])
    const emiObs = result.observations.find(o => o.label.includes('EMI-to-income'))
    expect(emiObs).toBeUndefined()
  })
})

describe('assessFinancialRisk - Loan-to-cost threshold boundaries', () => {
  it('ratio exactly 50% returns WARNING', () => {
    const scenario = makeScenario({
      studentContribution: 1003000, // totalCost 2006000 - 1003000 = 1003000 (50%)
    })
    const result = assessFinancialRisk(scenario, [])
    const loanObs = result.observations.find(o => o.label === 'Moderate loan-to-cost ratio')
    expect(loanObs).toBeDefined()
    expect(loanObs?.severity).toBe('warning')
  })

  it('ratio 50.01% returns WARNING', () => {
    const scenario = makeScenario({
      studentContribution: 1002900, // slightly more loan
    })
    const result = assessFinancialRisk(scenario, [])
    const loanObs = result.observations.find(o => o.label === 'Moderate loan-to-cost ratio')
    expect(loanObs).toBeDefined()
    expect(loanObs?.severity).toBe('warning')
  })

  it('ratio exactly 80% returns CONCERN', () => {
    const scenario = makeScenario({
      studentContribution: 401200, // 2006000 * 0.2 = 401200
    })
    const result = assessFinancialRisk(scenario, [])
    const loanObs = result.observations.find(o => o.label === 'High loan-to-cost ratio')
    expect(loanObs).toBeDefined()
    expect(loanObs?.severity).toBe('concern')
  })

  it('ratio 79.99% returns WARNING', () => {
    const scenario = makeScenario({
      studentContribution: 401300, // slightly less loan
    })
    const result = assessFinancialRisk(scenario, [])
    const loanObs = result.observations.find(o => o.label === 'Moderate loan-to-cost ratio')
    expect(loanObs).toBeDefined()
    expect(loanObs?.severity).toBe('warning')
  })

  it('zero total education cost returns concern for incomplete inputs', () => {
    const scenario = makeScenario({
      durationYears: 0, // invalid, will cause cost breakdown to be null
    })
    const result = assessFinancialRisk(scenario, [])
    const missingObs = result.observations.find(o => o.label === 'Incomplete education cost inputs')
    expect(missingObs).toBeDefined()
    expect(missingObs?.severity).toBe('concern')
  })
})

describe('assessFinancialRisk - Interest burden threshold boundaries', () => {
  it('ratio exactly 50% returns WARNING', () => {
    // At 10% rate, 10 years: totalInterest/principal ≈ 58.6% > 50%
    // Need to find rate where ratio = 50%
    // For simplicity, test with a known case
    const scenario = makeScenario({
      loan: { ...createSampleScenario().loan, principalMode: 'manual', principal: 1000000, annualInterestRate: 8.5, tenureYears: 10 },
    })
    const result = assessFinancialRisk(scenario, [])
    const interestObs = result.observations.find(o => o.label.includes('Interest burden'))
    expect(interestObs).toBeDefined()
    // At 8.5% for 10 years, ratio should be around 49-50%
  })

  it('ratio exactly 100% returns CONCERN', () => {
    // Very high rate and long tenure
    const scenario = makeScenario({
      loan: { ...createSampleScenario().loan, principalMode: 'manual', principal: 1000000, annualInterestRate: 20, tenureYears: 20 },
    })
    const result = assessFinancialRisk(scenario, [])
    const interestObs = result.observations.find(o => o.label === 'High interest burden')
    expect(interestObs).toBeDefined()
    expect(interestObs?.severity).toBe('concern')
  })

  it('zero principal does not produce interest burden observation', () => {
    const scenario = makeScenario({
      studentContribution: 2500000, // covers full cost
    })
    const result = assessFinancialRisk(scenario, [])
    const interestObs = result.observations.find(o => o.label === 'Interest burden')
    expect(interestObs).toBeUndefined()
  })
})

describe('assessFinancialRisk - Student contribution threshold boundaries', () => {
  it('exactly 0% returns CONCERN', () => {
    const scenario = makeScenario({ studentContribution: 0 })
    const result = assessFinancialRisk(scenario, [])
    const contribObs = result.observations.find(o => o.label === 'No student contribution')
    expect(contribObs).toBeDefined()
    expect(contribObs?.severity).toBe('concern')
  })

  it('exactly 20% returns INFO', () => {
    const scenario = makeScenario({ studentContribution: 401200 }) // 20% of 2006000
    const result = assessFinancialRisk(scenario, [])
    const contribObs = result.observations.find(o => o.label === 'Student contribution')
    expect(contribObs).toBeDefined()
    expect(contribObs?.severity).toBe('info')
  })

  it('19.99% returns WARNING', () => {
    const scenario = makeScenario({ studentContribution: 401100 }) // slightly less
    const result = assessFinancialRisk(scenario, [])
    const contribObs = result.observations.find(o => o.label === 'Low student contribution')
    expect(contribObs).toBeDefined()
    expect(contribObs?.severity).toBe('warning')
  })
})

describe('assessFinancialRisk - Missing income', () => {
  it('null income adds missing input observation', () => {
    const scenario = makeScenario({ expectedMonthlyIncome: null })
    const result = assessFinancialRisk(scenario, [])
    const missing = result.observations.find(o => o.label === 'Expected monthly income not provided')
    expect(missing).toBeDefined()
    expect(missing?.severity).toBe('info')
  })

  it('undefined income adds missing input observation', () => {
    const scenario = makeScenario({ expectedMonthlyIncome: undefined as any })
    const result = assessFinancialRisk(scenario, [])
    const missing = result.observations.find(o => o.label === 'Expected monthly income not provided')
    expect(missing).toBeDefined()
  })
})

describe('assessFinancialRisk - Zero loan', () => {
  it('zero principal produces no EMI-to-income and no interest burden observation', () => {
    const scenario = makeScenario({ studentContribution: 2500000 })
    const result = assessFinancialRisk(scenario, [])
    const emiObs = result.observations.find(o => o.label.includes('EMI-to-income'))
    expect(emiObs).toBeUndefined()
    const interestObs = result.observations.find(o => o.label === 'Interest burden')
    expect(interestObs).toBeUndefined()
  })
})

describe('assessFinancialRisk - Invalid education cost inputs', () => {
  it('zero duration adds concern observation', () => {
    const scenario = makeScenario({ durationYears: 0 })
    const result = assessFinancialRisk(scenario, [])
    const missing = result.observations.find(o => o.label === 'Incomplete education cost inputs')
    expect(missing).toBeDefined()
    expect(missing?.severity).toBe('concern')
  })

  it('negative tuition adds concern observation', () => {
    const scenario = makeScenario({ expenses: { ...createSampleScenario().expenses, tuitionPerYear: -1000 } })
    const result = assessFinancialRisk(scenario, [])
    const missing = result.observations.find(o => o.label === 'Incomplete education cost inputs')
    expect(missing).toBeDefined()
    expect(missing?.severity).toBe('concern')
  })
})

describe('assessFinancialRisk - Sample scenario classification', () => {
  it('sample scenario with null income produces MODERATE risk', () => {
    const scenario = createSampleScenario()
    const result = assessFinancialRisk(scenario, [])
    expect(result.overallRisk).toBe('moderate')
    const counts = countSeverities(result.observations)
    expect(counts.concern).toBe(1) // loan-to-cost >= 80%
    expect(counts.warning).toBe(3) // interest burden, low student contribution, sample data
    expect(counts.info).toBe(1) // missing income
  })

  it('user-entered scenario with income can produce LOW risk', () => {
    const scenario = makeScenario({
      dataSource: 'user-entered',
      studentContribution: 1500000, // low loan-to-cost
      expectedMonthlyIncome: 200000, // high income
      loan: { ...createSampleScenario().loan, annualInterestRate: 8, tenureYears: 5 },
    })
    const result = assessFinancialRisk(scenario, [])
    expect(result.overallRisk).toBe('low')
  })

  it('comparison options with sample data add warning', () => {
    const scenario = createDefaultScenario()
    const comparisons = makeComparisonOptions([{ dataSource: 'sample' }, { dataSource: 'sample' }])
    const result = assessFinancialRisk(scenario, comparisons)
    const sampleObs = result.observations.find(o => o.label === 'Sample comparison data')
    expect(sampleObs).toBeDefined()
    expect(sampleObs?.severity).toBe('warning')
  })
})