import { describe, expect, it } from 'vitest'
import { createDefaultScenario, createSampleScenario } from '../../data/sampleScenario'
import type {
  LoanCalculationInputs,
  MoratoriumTreatment,
  StudentScenario,
} from '../../types/finance'
import {
  calculateLoan,
  calculateRequiredLoanPrincipal,
  evaluateScenarioLoan,
  MORATORIUM_SIMPLE_INTEREST_DISCLOSURE,
  resolveLoanPrincipal,
  summarizeScheduleByYear,
  type AmortizationRow,
} from './loan'

const STANDARD_CASE: LoanCalculationInputs = {
  principal: 1_000_000,
  annualInterestRate: 10,
  tenureYears: 10,
  moratoriumMonths: 0,
  moratoriumTreatment: 'none',
}

function makeInputs(overrides: Partial<LoanCalculationInputs> = {}): LoanCalculationInputs {
  return { ...STANDARD_CASE, ...overrides }
}

/** Relative comparison for full-precision financial values. */
function expectRelativeClose(actual: number, expected: number, relativeTolerance = 1e-9) {
  expect(Number.isFinite(actual)).toBe(true)
  const difference = Math.abs(actual - expected)
  const scale = Math.max(Math.abs(expected), 1)
  expect(difference).toBeLessThanOrEqual(scale * relativeTolerance)
}

function makeScenario(overrides: Partial<StudentScenario> = {}): StudentScenario {
  const sample = createSampleScenario()
  return {
    ...sample,
    ...overrides,
    expenses: { ...sample.expenses, ...overrides.expenses },
    loan: { ...sample.loan, ...overrides.loan },
  }
}

function sumSchedule(rows: readonly AmortizationRow[]) {
  return rows.reduce(
    (totals, row) => ({
      payment: totals.payment + row.payment,
      interest: totals.interest + row.interest,
      principal: totals.principal + row.principal,
    }),
    { payment: 0, interest: 0, principal: 0 },
  )
}

describe('calculateLoan — reducing-balance EMI', () => {
  it('matches a manually verified standard case at 10% for 10 years', () => {
    const result = calculateLoan(makeInputs())

    // P = 10,00,000, r = 0.10 / 12, n = 120.
    expectRelativeClose(result.monthlyEmi, 13215.073688176166)
    expectRelativeClose(result.totalRepayment, 1585808.8425811399)
    expectRelativeClose(result.totalInterest, 585808.8425811399)
    expectRelativeClose(result.scheduleInterest, 585808.8425811399)

    expect(result.principal).toBe(1_000_000)
    expect(result.annualInterestRate).toBe(10)
    expect(result.tenureYears).toBe(10)
    expect(result.tenureMonths).toBe(120)
    expect(result.repaymentMonths).toBe(120)
    expect(result.moratoriumInterest).toBe(0)
    expect(result.repaymentPrincipal).toBe(1_000_000)
    expect(result.moratoriumTreatment).toBe('none')
    expect(result.moratoriumDisclosure).toBeNull()
    expect(result.schedule).toHaveLength(120)
  })

  it('matches manual expected values for the sample-linked scenario', () => {
    const result = calculateLoan(
      makeInputs({ principal: 1_706_000, annualInterestRate: 9.5, tenureYears: 10 }),
    )

    expectRelativeClose(result.monthlyEmi, 22075.2233199)
    expectRelativeClose(result.totalRepayment, 2649026.79838)
    expectRelativeClose(result.totalInterest, 943026.7983842274)
  })

  it('matches manual expected values for a short one-year loan', () => {
    const result = calculateLoan(
      makeInputs({ principal: 100_000, annualInterestRate: 12, tenureYears: 1 }),
    )

    expectRelativeClose(result.monthlyEmi, 8884.87886783)
    expectRelativeClose(result.totalRepayment, 106618.54641401005)
    expectRelativeClose(result.totalInterest, 6618.546414010049)
    expect(result.schedule).toHaveLength(12)
  })

  it('handles zero interest with EMI equal to principal divided by months', () => {
    const result = calculateLoan(
      makeInputs({ principal: 1_706_000, annualInterestRate: 0, tenureYears: 10 }),
    )

    expectRelativeClose(result.monthlyEmi, 1_706_000 / 120)
    expectRelativeClose(result.totalRepayment, 1_706_000)
    expect(result.totalInterest).toBe(0)
    expect(result.scheduleInterest).toBe(0)
    expect(result.schedule).toHaveLength(120)
    expect(result.schedule.every((row) => row.interest === 0)).toBe(true)
    expect(result.schedule.at(-1)?.closingBalance).toBe(0)
    expectRelativeClose(sumSchedule(result.schedule).principal, 1_706_000)
  })

  it('never reports negative interest at 0% when principal is not evenly divisible by months', () => {
    // (1,000 / 12) * 12 lands a few ulps below 1,000 in floating point.
    const result = calculateLoan(
      makeInputs({ principal: 1_000, annualInterestRate: 0, tenureYears: 1 }),
    )

    expect(result.totalInterest).toBe(0)
    expect(result.scheduleInterest).toBe(0)
    expect(result.totalInterest).toBeGreaterThanOrEqual(0)
    expect(Number.isFinite(result.totalRepayment)).toBe(true)
    expect(Math.abs(result.totalRepayment - 1_000)).toBeLessThan(1e-9)
    expect(result.schedule).toHaveLength(12)
    expect(result.schedule.every((row) => row.interest === 0)).toBe(true)
    expect(result.schedule.at(-1)?.closingBalance).toBe(0)
  })

  it('returns zero EMI and totals for zero principal, with an empty schedule', () => {
    const result = calculateLoan(
      makeInputs({ principal: 0, annualInterestRate: 9, tenureYears: 5, moratoriumMonths: 6 }),
    )

    expect(result.principal).toBe(0)
    expect(result.monthlyEmi).toBe(0)
    expect(result.totalRepayment).toBe(0)
    expect(result.totalInterest).toBe(0)
    expect(result.scheduleInterest).toBe(0)
    expect(result.moratoriumInterest).toBe(0)
    expect(result.repaymentPrincipal).toBe(0)
    expect(result.repaymentMonths).toBe(0)
    expect(result.schedule).toEqual([])
    expect(result.moratoriumDisclosure).toBeNull()
  })

  it('returns zero EMI for zero principal even when the simple moratorium mode is selected', () => {
    const result = calculateLoan(
      makeInputs({
        principal: 0,
        annualInterestRate: 9,
        tenureYears: 5,
        moratoriumMonths: 12,
        moratoriumTreatment: 'simple-interest-estimate',
      }),
    )

    expect(result.monthlyEmi).toBe(0)
    expect(result.totalRepayment).toBe(0)
    expect(result.totalInterest).toBe(0)
    expect(result.moratoriumInterest).toBe(0)
    expect(result.schedule).toEqual([])
  })

  it('shows EMI falling and total interest rising as tenure lengthens', () => {
    const fiveYears = calculateLoan(makeInputs({ principal: 1_706_000, annualInterestRate: 9.5, tenureYears: 5 }))
    const tenYears = calculateLoan(makeInputs({ principal: 1_706_000, annualInterestRate: 9.5, tenureYears: 10 }))
    const fifteenYears = calculateLoan(makeInputs({ principal: 1_706_000, annualInterestRate: 9.5, tenureYears: 15 }))

    expectRelativeClose(fiveYears.monthlyEmi, 35829.17539437466)
    expectRelativeClose(tenYears.monthlyEmi, 22075.2233199)
    expectRelativeClose(fifteenYears.monthlyEmi, 17814.4730897)

    expect(fiveYears.monthlyEmi).toBeGreaterThan(tenYears.monthlyEmi)
    expect(tenYears.monthlyEmi).toBeGreaterThan(fifteenYears.monthlyEmi)
    expect(fiveYears.totalInterest).toBeLessThan(tenYears.totalInterest)
    expect(tenYears.totalInterest).toBeLessThan(fifteenYears.totalInterest)
    expectRelativeClose(fiveYears.totalInterest, 443750.52366247965)
    expectRelativeClose(fifteenYears.totalInterest, 1500605.15614)
  })

  it('shows EMI and total interest rising as the interest rate rises', () => {
    const ninePointFive = calculateLoan(makeInputs({ principal: 1_706_000, annualInterestRate: 9.5, tenureYears: 10 }))
    const ten = calculateLoan(makeInputs({ principal: 1_706_000, annualInterestRate: 10, tenureYears: 10 }))
    const twelve = calculateLoan(makeInputs({ principal: 1_706_000, annualInterestRate: 12, tenureYears: 10 }))

    expect(ten.monthlyEmi).toBeGreaterThan(ninePointFive.monthlyEmi)
    expect(twelve.monthlyEmi).toBeGreaterThan(ten.monthlyEmi)
    expect(twelve.totalInterest).toBeGreaterThan(ten.totalInterest)
    expect(ten.totalInterest).toBeGreaterThan(ninePointFive.totalInterest)
  })

  it('supports tenures expressed in whole months', () => {
    const halfYear = calculateLoan(makeInputs({ principal: 100_000, annualInterestRate: 12, tenureYears: 0.5 }))
    const singleMonth = calculateLoan(
      makeInputs({ principal: 100_000, annualInterestRate: 12, tenureYears: 1 / 12 }),
    )

    expect(halfYear.tenureMonths).toBe(6)
    expect(halfYear.schedule).toHaveLength(6)
    expect(halfYear.schedule.at(-1)?.closingBalance).toBe(0)

    expect(singleMonth.tenureMonths).toBe(1)
    expect(singleMonth.schedule).toHaveLength(1)
    // One month of interest on 1,00,000 at 12% p.a. = 1,000; the single EMI clears it.
    expectRelativeClose(singleMonth.monthlyEmi, 101_000)
    expectRelativeClose(singleMonth.totalInterest, 1_000)
    expect(singleMonth.schedule[0]?.closingBalance).toBe(0)
  })

  it('keeps full precision internally instead of rounding EMI to whole rupees', () => {
    const result = calculateLoan(makeInputs({ principal: 1_706_000, annualInterestRate: 9.5, tenureYears: 10 }))

    expect(Number.isInteger(result.monthlyEmi)).toBe(false)
    expect(result.totalRepayment).toBe(result.monthlyEmi * 120)
    expect(result.totalInterest).toBe(result.totalRepayment - result.principal)
  })

  it('stays finite and accurate for a tiny positive interest rate', () => {
    const result = calculateLoan(
      makeInputs({ principal: 1_000_000, annualInterestRate: 1e-9, tenureYears: 10 }),
    )

    expect(Number.isFinite(result.monthlyEmi)).toBe(true)
    expect(result.monthlyEmi).toBeCloseTo(1_000_000 / 120, 6)
    expect(result.totalInterest).toBeGreaterThan(0)
    expect(result.totalInterest).toBeLessThan(1)
    expect(result.schedule.at(-1)?.closingBalance).toBe(0)
  })

  it('handles the supported maximum inputs without non-finite results', () => {
    const result = calculateLoan(
      makeInputs({
        principal: 1_000_000_000_000,
        annualInterestRate: 30,
        tenureYears: 50,
        moratoriumMonths: 120,
        moratoriumTreatment: 'simple-interest-estimate',
      }),
    )

    expect(result.schedule).toHaveLength(600)
    expect(Number.isFinite(result.monthlyEmi)).toBe(true)
    expect(Number.isFinite(result.totalRepayment)).toBe(true)
    expect(Number.isFinite(result.totalInterest)).toBe(true)
    // 10,00,000,000,000 × 30% × (120 / 12) = 30,00,000,000,000.
    expect(result.moratoriumInterest).toBe(3_000_000_000_000)
    expect(result.repaymentPrincipal).toBe(4_000_000_000_000)
    expect(result.schedule.at(-1)?.closingBalance).toBe(0)
    expect(result.schedule.every((row) => Number.isFinite(row.closingBalance))).toBe(true)
    expect(result.schedule.every((row) => row.closingBalance >= 0)).toBe(true)
  })
})

describe('calculateLoan — moratorium treatments', () => {
  it('treats "none" as no moratorium interest regardless of moratorium months', () => {
    const noMoratorium = calculateLoan(makeInputs({ principal: 600_000, annualInterestRate: 9, tenureYears: 5 }))
    const noneWithSixMonths = calculateLoan(
      makeInputs({
        principal: 600_000,
        annualInterestRate: 9,
        tenureYears: 5,
        moratoriumMonths: 6,
        moratoriumTreatment: 'none',
      }),
    )

    expect(noneWithSixMonths.moratoriumInterest).toBe(0)
    expect(noneWithSixMonths.repaymentPrincipal).toBe(600_000)
    expect(noneWithSixMonths.monthlyEmi).toBe(noMoratorium.monthlyEmi)
    expect(noneWithSixMonths.totalInterest).toBe(noMoratorium.totalInterest)
    expect(noneWithSixMonths.moratoriumDisclosure).toBeNull()
    expect(noneWithSixMonths.moratoriumMonths).toBe(6)
  })

  it('adds simple interest to the repayment principal for "simple-interest-estimate"', () => {
    // Moratorium interest = 6,00,000 × 9% × (6 / 12) = 27,000.
    const result = calculateLoan(
      makeInputs({
        principal: 600_000,
        annualInterestRate: 9,
        tenureYears: 5,
        moratoriumMonths: 6,
        moratoriumTreatment: 'simple-interest-estimate',
      }),
    )

    expect(result.moratoriumInterest).toBe(27_000)
    expect(result.repaymentPrincipal).toBe(627_000)
    expectRelativeClose(result.monthlyEmi, 13015.488726923964)
    expectRelativeClose(result.totalRepayment, 780929.323615)
    expectRelativeClose(result.totalInterest, 180929.323615)
    expectRelativeClose(result.scheduleInterest, 153929.323615)

    // Totals reconcile: total interest = moratorium interest + schedule interest,
    // and total repayment = original principal + total interest.
    expectRelativeClose(result.totalInterest, result.moratoriumInterest + result.scheduleInterest)
    expectRelativeClose(result.totalRepayment, result.principal + result.totalInterest)
    expect(result.schedule).toHaveLength(60)
    expect(result.schedule[0]?.openingBalance).toBe(627_000)
    expect(result.schedule[0]?.interest).toBeCloseTo(627_000 * (0.09 / 12), 9)
    expect(result.moratoriumDisclosure).toBe(MORATORIUM_SIMPLE_INTEREST_DISCLOSURE)
    expect(result.moratoriumDisclosure).toBe(
      'Simplified estimate. Actual moratorium interest, compounding, disbursement timing and capitalization depend on lender terms.',
    )
  })

  it('changes the estimate consistently when switching moratorium options', () => {
    const none = calculateLoan(
      makeInputs({
        principal: 600_000,
        annualInterestRate: 9,
        tenureYears: 5,
        moratoriumMonths: 6,
        moratoriumTreatment: 'none',
      }),
    )
    const simple = calculateLoan(
      makeInputs({
        principal: 600_000,
        annualInterestRate: 9,
        tenureYears: 5,
        moratoriumMonths: 6,
        moratoriumTreatment: 'simple-interest-estimate',
      }),
    )

    expectRelativeClose(none.monthlyEmi, 12455.0131358)
    expect(simple.monthlyEmi).toBeGreaterThan(none.monthlyEmi)
    expect(simple.repaymentPrincipal).toBe(none.repaymentPrincipal + 27_000)
    expect(simple.totalInterest).toBeGreaterThan(none.totalInterest + 27_000)
    expect(none.moratoriumDisclosure).toBeNull()
    expect(simple.moratoriumDisclosure).toBe(MORATORIUM_SIMPLE_INTEREST_DISCLOSURE)
  })

  it('adds zero moratorium interest for zero moratorium months but keeps the disclosure', () => {
    const none = calculateLoan(makeInputs({ principal: 1_000_000, annualInterestRate: 10, tenureYears: 10 }))
    const simpleZeroMonths = calculateLoan(
      makeInputs({
        principal: 1_000_000,
        annualInterestRate: 10,
        tenureYears: 10,
        moratoriumMonths: 0,
        moratoriumTreatment: 'simple-interest-estimate',
      }),
    )

    expect(simpleZeroMonths.moratoriumInterest).toBe(0)
    expect(simpleZeroMonths.repaymentPrincipal).toBe(none.repaymentPrincipal)
    expect(simpleZeroMonths.monthlyEmi).toBe(none.monthlyEmi)
    expect(simpleZeroMonths.totalInterest).toBe(none.totalInterest)
    expect(simpleZeroMonths.moratoriumDisclosure).toBe(MORATORIUM_SIMPLE_INTEREST_DISCLOSURE)
  })

  it('scales simple moratorium interest with the moratorium length', () => {
    const result = calculateLoan(
      makeInputs({
        principal: 1_000_000,
        annualInterestRate: 10,
        tenureYears: 10,
        moratoriumMonths: 12,
        moratoriumTreatment: 'simple-interest-estimate',
      }),
    )

    // 10,00,000 × 10% × (12 / 12) = 1,00,000.
    expect(result.moratoriumInterest).toBe(100_000)
    expect(result.repaymentPrincipal).toBe(1_100_000)
    expectRelativeClose(result.monthlyEmi, 14536.581056993782)
    expectRelativeClose(result.totalRepayment, 1744389.726839254)
    expectRelativeClose(result.totalInterest, 744389.726839254)
    expectRelativeClose(result.scheduleInterest, 644389.726839254)
  })
})

describe('calculateLoan — amortization schedule reconciliation', () => {
  const cases: Array<[string, LoanCalculationInputs]> = [
    ['standard 10% / 10y', STANDARD_CASE],
    ['short 1-year loan', makeInputs({ principal: 100_000, annualInterestRate: 12, tenureYears: 1 })],
    ['zero interest', makeInputs({ principal: 1_706_000, annualInterestRate: 0, tenureYears: 10 })],
    [
      'simple moratorium',
      makeInputs({
        principal: 600_000,
        annualInterestRate: 9,
        tenureYears: 5,
        moratoriumMonths: 6,
        moratoriumTreatment: 'simple-interest-estimate',
      }),
    ],
    ['half-year tenure', makeInputs({ principal: 100_000, annualInterestRate: 12, tenureYears: 0.5 })],
    [
      'maximum supported inputs',
      makeInputs({
        principal: 1_000_000_000_000,
        annualInterestRate: 30,
        tenureYears: 50,
        moratoriumMonths: 120,
        moratoriumTreatment: 'simple-interest-estimate',
      }),
    ],
  ]

  it.each(cases)('reconciles every row and total for %s', (_label, inputs) => {
    const result = calculateLoan(inputs)
    const rows = result.schedule
    const sums = sumSchedule(rows)
    const monthlyRate = inputs.annualInterestRate / 100 / 12

    expect(rows).toHaveLength(result.tenureMonths)
    expect(rows[0]?.month).toBe(1)
    expect(rows[0]?.openingBalance).toBe(result.repaymentPrincipal)
    expect(rows.at(-1)?.month).toBe(result.tenureMonths)

    rows.forEach((row, index) => {
      expect(row.month).toBe(index + 1)
      expect(row.closingBalance).toBeGreaterThanOrEqual(0)
      expectRelativeClose(row.interest, row.openingBalance * monthlyRate, 1e-9)

      if (index === rows.length - 1) {
        // Final payment clears the balance exactly; no negative residual.
        expect(row.closingBalance).toBe(0)
        expect(row.principal).toBe(row.openingBalance)
        expectRelativeClose(row.payment, row.openingBalance + row.interest, 1e-12)
      } else {
        expect(row.payment).toBe(result.monthlyEmi)
        expectRelativeClose(
          row.closingBalance,
          Math.max(0, row.openingBalance - (row.payment - row.interest)),
          1e-12,
        )
        expect(rows[index + 1]?.openingBalance).toBe(row.closingBalance)
      }

      expectRelativeClose(row.payment - row.interest, row.principal, 1e-9)
    })

    expectRelativeClose(sums.interest, result.scheduleInterest, 1e-9)
    expectRelativeClose(sums.principal, result.repaymentPrincipal, 1e-9)
    expectRelativeClose(sums.payment, result.totalRepayment, 1e-9)
    expectRelativeClose(result.totalInterest, result.moratoriumInterest + result.scheduleInterest, 1e-9)
    expectRelativeClose(result.totalRepayment, result.principal + result.totalInterest, 1e-9)
  })

  it('adjusts only the final payment to clear the remaining balance', () => {
    const result = calculateLoan(STANDARD_CASE)
    const rows = result.schedule

    expect(rows.slice(0, -1).every((row) => row.payment === result.monthlyEmi)).toBe(true)

    const finalRow = rows[rows.length - 1]
    expect(finalRow).toBeDefined()
    if (!finalRow) return

    expect(finalRow.closingBalance).toBe(0)
    expect(finalRow.payment).toBe(finalRow.openingBalance + finalRow.interest)
    // The adjustment is a tiny floating-point correction, not a different EMI.
    expect(Math.abs(finalRow.payment - result.monthlyEmi)).toBeLessThan(1e-6)
  })
})

describe('calculateLoan — invalid inputs', () => {
  it.each([
    ['negative principal', { principal: -1 }],
    ['NaN principal', { principal: Number.NaN }],
    ['infinite principal', { principal: Number.POSITIVE_INFINITY }],
    ['principal above the supported maximum', { principal: 1_000_000_000_001 }],
    ['negative interest rate', { annualInterestRate: -0.5 }],
    ['NaN interest rate', { annualInterestRate: Number.NaN }],
    ['infinite interest rate', { annualInterestRate: Number.POSITIVE_INFINITY }],
    ['interest rate above 30%', { annualInterestRate: 30.01 }],
    ['zero tenure', { tenureYears: 0 }],
    ['negative tenure', { tenureYears: -3 }],
    ['NaN tenure', { tenureYears: Number.NaN }],
    ['tenure above 50 years', { tenureYears: 50.5 }],
    ['tenure not in whole months', { tenureYears: 1.01 }],
    ['negative moratorium months', { moratoriumMonths: -1 }],
    ['fractional moratorium months', { moratoriumMonths: 1.5 }],
    ['moratorium months above 120', { moratoriumMonths: 121 }],
    ['NaN moratorium months', { moratoriumMonths: Number.NaN }],
    ['unsupported moratorium treatment', { moratoriumTreatment: 'compound' as MoratoriumTreatment }],
  ] satisfies Array<[string, Partial<LoanCalculationInputs>]>)(
    'throws RangeError for %s',
    (_label, overrides) => {
      expect(() => calculateLoan(makeInputs(overrides))).toThrow(RangeError)
    },
  )

  it('still rejects invalid terms when the principal is zero', () => {
    expect(() => calculateLoan(makeInputs({ principal: 0, annualInterestRate: -1 }))).toThrow(
      RangeError,
    )
    expect(() => calculateLoan(makeInputs({ principal: 0, tenureYears: 0 }))).toThrow(RangeError)
  })
})

describe('summarizeScheduleByYear', () => {
  it('groups the monthly schedule into twelve-month repayment years', () => {
    const result = calculateLoan(makeInputs())
    const years = summarizeScheduleByYear(result.schedule)

    expect(years).toHaveLength(10)
    expect(years.map((year) => year.year)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(years.every((year) => year.months === 12)).toBe(true)

    const firstYear = years[0]
    expect(firstYear).toBeDefined()
    if (!firstYear) return

    const firstTwelve = result.schedule.slice(0, 12)
    const firstTwelveSums = sumSchedule(firstTwelve)
    expect(firstYear.openingBalance).toBe(1_000_000)
    expect(firstYear.payment).toBeCloseTo(firstTwelveSums.payment, 8)
    expect(firstYear.interest).toBeCloseTo(firstTwelveSums.interest, 8)
    expect(firstYear.principal).toBeCloseTo(firstTwelveSums.principal, 8)
    expect(firstYear.closingBalance).toBe(firstTwelve[11]?.closingBalance)
    expectRelativeClose(firstYear.interest, 97239.04341720682, 1e-9)

    expect(years.at(-1)?.closingBalance).toBe(0)

    const yearTotals = years.reduce(
      (totals, year) => ({
        payment: totals.payment + year.payment,
        interest: totals.interest + year.interest,
        principal: totals.principal + year.principal,
        months: totals.months + year.months,
      }),
      { payment: 0, interest: 0, principal: 0, months: 0 },
    )
    expect(yearTotals.months).toBe(120)
    expectRelativeClose(yearTotals.payment, result.totalRepayment, 1e-9)
    expectRelativeClose(yearTotals.interest, result.scheduleInterest, 1e-9)
    expectRelativeClose(yearTotals.principal, result.repaymentPrincipal, 1e-9)
  })

  it('keeps a partial final year when the tenure is not a whole number of years', () => {
    const result = calculateLoan(
      makeInputs({ principal: 1_706_000, annualInterestRate: 9.5, tenureYears: 1.5 }),
    )
    const years = summarizeScheduleByYear(result.schedule)

    expect(years).toHaveLength(2)
    expect(years[0]?.months).toBe(12)
    expect(years[1]?.months).toBe(6)
    expect(years[1]?.closingBalance).toBe(0)
    expectRelativeClose(
      (years[0]?.payment ?? 0) + (years[1]?.payment ?? 0),
      result.totalRepayment,
      1e-9,
    )
  })

  it('returns an empty summary for an empty schedule', () => {
    expect(summarizeScheduleByYear([])).toEqual([])
  })
})

describe('calculateRequiredLoanPrincipal', () => {
  it('returns total education cost minus student contribution', () => {
    expect(calculateRequiredLoanPrincipal(2_006_000, 300_000)).toBe(1_706_000)
    expect(calculateRequiredLoanPrincipal(500_000, 0)).toBe(500_000)
  })

  it('never returns a negative requirement', () => {
    expect(calculateRequiredLoanPrincipal(500_000, 500_000)).toBe(0)
    expect(calculateRequiredLoanPrincipal(500_000, 800_000)).toBe(0)
    expect(calculateRequiredLoanPrincipal(0, 0)).toBe(0)
    expect(calculateRequiredLoanPrincipal(0, 100)).toBe(0)
  })

  it('rejects negative or non-finite inputs', () => {
    expect(() => calculateRequiredLoanPrincipal(-1, 0)).toThrow(RangeError)
    expect(() => calculateRequiredLoanPrincipal(0, -1)).toThrow(RangeError)
    expect(() => calculateRequiredLoanPrincipal(Number.NaN, 0)).toThrow(RangeError)
    expect(() => calculateRequiredLoanPrincipal(100, Number.POSITIVE_INFINITY)).toThrow(RangeError)
  })
})

describe('resolveLoanPrincipal and evaluateScenarioLoan', () => {
  it('derives the linked principal from the sample education cost and contribution', () => {
    const scenario = createSampleScenario()
    const resolved = resolveLoanPrincipal(scenario)

    expect(resolved.mode).toBe('linked')
    expect(resolved.isManualOverride).toBe(false)
    expect(resolved.educationCostValid).toBe(true)
    expect(resolved.totalEducationCost).toBe(2_006_000)
    expect(resolved.contributionError).toBeNull()
    expect(resolved.requiredLoanPrincipal).toBe(1_706_000)
    expect(resolved.effectivePrincipal).toBe(1_706_000)
    expect(resolved.linkedError).toBeNull()
    expect(resolved.manualPrincipalError).toBeNull()

    const evaluation = evaluateScenarioLoan(scenario)
    expect(evaluation.canCalculate).toBe(true)
    expect(evaluation.errors).toEqual({
      principal: null,
      annualInterestRate: null,
      tenureYears: null,
      moratoriumMonths: null,
      moratoriumTreatment: null,
    })
    expect(evaluation.summary?.principal).toBe(1_706_000)
    expectRelativeClose(evaluation.summary?.monthlyEmi ?? 0, 22075.2233199)
    expectRelativeClose(evaluation.summary?.totalRepayment ?? 0, 2649026.79838)
    expectRelativeClose(evaluation.summary?.totalInterest ?? 0, 943026.7983842274)
  })

  it('updates the linked requirement and EMI when education cost or contribution changes', () => {
    const sample = createSampleScenario()
    const base = evaluateScenarioLoan(sample)

    const higherTuition = evaluateScenarioLoan(
      makeScenario({ expenses: { ...sample.expenses, tuitionPerYear: 300_000 } }),
    )
    // Tuition +50,000/year × 4 years = +2,00,000 requirement.
    expect(higherTuition.principal.requiredLoanPrincipal).toBe(1_906_000)
    expect(higherTuition.summary?.principal).toBe(1_906_000)
    expect(higherTuition.summary?.monthlyEmi ?? 0).toBeGreaterThan(
      base.summary?.monthlyEmi ?? 0,
    )

    const higherContribution = evaluateScenarioLoan(
      makeScenario({ studentContribution: 500_000 }),
    )
    expect(higherContribution.principal.requiredLoanPrincipal).toBe(1_506_000)
    expect(higherContribution.summary?.principal).toBe(1_506_000)
    expect(higherContribution.summary?.monthlyEmi ?? 0).toBeLessThan(
      base.summary?.monthlyEmi ?? 0,
    )
  })

  it('clamps the linked principal to zero when the contribution covers the full cost', () => {
    const evaluation = evaluateScenarioLoan(makeScenario({ studentContribution: 2_500_000 }))

    expect(evaluation.principal.requiredLoanPrincipal).toBe(0)
    expect(evaluation.principal.effectivePrincipal).toBe(0)
    expect(evaluation.principal.linkedError).toBeNull()
    expect(evaluation.canCalculate).toBe(true)
    expect(evaluation.summary?.monthlyEmi).toBe(0)
    expect(evaluation.summary?.totalRepayment).toBe(0)
    expect(evaluation.summary?.totalInterest).toBe(0)
    expect(evaluation.summary?.schedule).toEqual([])
  })

  it('ignores the stored principal placeholder while in linked mode', () => {
    const scenario = makeScenario({ loan: { ...createSampleScenario().loan, principal: 999 } })
    const evaluation = evaluateScenarioLoan(scenario)

    expect(evaluation.principal.mode).toBe('linked')
    expect(evaluation.principal.effectivePrincipal).toBe(1_706_000)
    expect(evaluation.errors.principal).toBeNull()
    expect(evaluation.summary?.principal).toBe(1_706_000)
  })

  it('uses the explicit manual override without forcing it to equal the cost requirement', () => {
    const sample = createSampleScenario()
    const scenario = makeScenario({
      loan: { ...sample.loan, principalMode: 'manual', principal: 800_000 },
    })

    const resolved = resolveLoanPrincipal(scenario)
    expect(resolved.mode).toBe('manual')
    expect(resolved.isManualOverride).toBe(true)
    expect(resolved.totalEducationCost).toBe(2_006_000)
    expect(resolved.requiredLoanPrincipal).toBe(1_706_000)
    expect(resolved.effectivePrincipal).toBe(800_000)
    expect(resolved.manualPrincipalError).toBeNull()
    expect(resolved.linkedError).toBeNull()

    const evaluation = evaluateScenarioLoan(scenario)
    expect(evaluation.canCalculate).toBe(true)
    expect(evaluation.summary?.principal).toBe(800_000)
    expect(evaluation.summary?.principal).not.toBe(resolved.requiredLoanPrincipal)
    expectRelativeClose(
      evaluation.summary?.monthlyEmi ?? 0,
      calculateLoan({
        principal: 800_000,
        annualInterestRate: 9.5,
        tenureYears: 10,
        moratoriumMonths: 0,
        moratoriumTreatment: 'none',
      }).monthlyEmi,
    )
  })

  it('keeps a manual override unchanged when education cost inputs change', () => {
    const sample = createSampleScenario()
    const manual = makeScenario({
      loan: { ...sample.loan, principalMode: 'manual', principal: 800_000 },
    })
    const before = evaluateScenarioLoan(manual)

    const changedCost = evaluateScenarioLoan({
      ...manual,
      expenses: { ...manual.expenses, tuitionPerYear: 400_000 },
    })

    expect(changedCost.principal.requiredLoanPrincipal).toBe(2_306_000)
    expect(changedCost.principal.effectivePrincipal).toBe(800_000)
    expect(changedCost.summary?.principal).toBe(800_000)
    expect(changedCost.summary?.monthlyEmi).toBe(before.summary?.monthlyEmi)
  })

  it('reports an invalid manual principal and pauses the estimate', () => {
    const sample = createSampleScenario()
    const scenario = makeScenario({
      loan: { ...sample.loan, principalMode: 'manual', principal: -500 },
    })
    const evaluation = evaluateScenarioLoan(scenario)

    expect(evaluation.principal.manualPrincipalError).toBe('Loan principal cannot be negative.')
    expect(evaluation.principal.effectivePrincipal).toBeNull()
    expect(evaluation.errors.principal).toBe('Loan principal cannot be negative.')
    expect(evaluation.canCalculate).toBe(false)
    expect(evaluation.summary).toBeNull()
  })

  it('pauses the linked calculation with an explicit reason when education cost inputs are invalid', () => {
    const scenario = makeScenario({ durationYears: 0 })
    const evaluation = evaluateScenarioLoan(scenario)

    expect(evaluation.principal.educationCostValid).toBe(false)
    expect(evaluation.principal.totalEducationCost).toBeNull()
    expect(evaluation.principal.requiredLoanPrincipal).toBeNull()
    expect(evaluation.principal.effectivePrincipal).toBeNull()
    expect(evaluation.principal.linkedError).toBe(
      'Education cost inputs need attention before the linked principal can be calculated.',
    )
    expect(evaluation.errors.principal).toBeNull()
    expect(evaluation.canCalculate).toBe(false)
    expect(evaluation.summary).toBeNull()
  })

  it('pauses the linked calculation when the student contribution is invalid', () => {
    const evaluation = evaluateScenarioLoan(makeScenario({ studentContribution: -100 }))

    expect(evaluation.principal.contributionError).toBe('Amount cannot be negative.')
    expect(evaluation.principal.requiredLoanPrincipal).toBeNull()
    expect(evaluation.principal.effectivePrincipal).toBeNull()
    expect(evaluation.principal.linkedError).toBe(
      'Enter a valid student contribution to calculate the linked principal.',
    )
    expect(evaluation.summary).toBeNull()
  })

  it('reports both problems when education cost and contribution are invalid in linked mode', () => {
    const evaluation = evaluateScenarioLoan(
      makeScenario({ durationYears: 0, studentContribution: -100 }),
    )

    expect(evaluation.principal.linkedError).toBe(
      'Education cost inputs and student contribution need attention before the linked principal can be calculated.',
    )
  })

  it('supports an unsupported linked requirement with a clear reason', () => {
    // Education cost can legitimately exceed the loan principal cap.
    const sample = createSampleScenario()
    const hugeCost = makeScenario({
      durationYears: 15,
      studentContribution: 0,
      expenses: { ...sample.expenses, tuitionPerYear: 100_000_000_000 },
    })
    const evaluation = evaluateScenarioLoan(hugeCost)

    expect(evaluation.principal.totalEducationCost).toBeGreaterThan(1_000_000_000_000)
    expect(evaluation.principal.requiredLoanPrincipal).toBeGreaterThan(1_000_000_000_000)
    expect(evaluation.principal.effectivePrincipal).toBeNull()
    expect(evaluation.principal.linkedError).toBe(
      'The estimated loan requirement is larger than this calculator supports. Lower education costs or increase student contribution.',
    )
    expect(evaluation.canCalculate).toBe(false)
    expect(evaluation.summary).toBeNull()
  })

  it('still calculates a valid manual override when education cost or contribution inputs are invalid', () => {
    const sample = createSampleScenario()
    const evaluation = evaluateScenarioLoan(
      makeScenario({
        durationYears: 0,
        studentContribution: -100,
        loan: { ...sample.loan, principalMode: 'manual', principal: 500_000 },
      }),
    )

    expect(evaluation.principal.educationCostValid).toBe(false)
    expect(evaluation.principal.contributionError).not.toBeNull()
    expect(evaluation.principal.requiredLoanPrincipal).toBeNull()
    expect(evaluation.principal.effectivePrincipal).toBe(500_000)
    expect(evaluation.errors.principal).toBeNull()
    expect(evaluation.canCalculate).toBe(true)
    expect(evaluation.summary?.principal).toBe(500_000)
  })

  it('pauses when a loan term is invalid even if the principal resolves', () => {
    const scenario = makeScenario({
      loan: { ...createSampleScenario().loan, annualInterestRate: 45 },
    })
    const evaluation = evaluateScenarioLoan(scenario)

    expect(evaluation.principal.effectivePrincipal).toBe(1_706_000)
    expect(evaluation.errors.annualInterestRate).toBe('Interest rate must be 30% or less.')
    expect(evaluation.canCalculate).toBe(false)
    expect(evaluation.summary).toBeNull()
  })

  it('pauses on an unsupported moratorium treatment', () => {
    const scenario = makeScenario({
      loan: {
        ...createSampleScenario().loan,
        moratoriumTreatment: 'compound' as MoratoriumTreatment,
      },
    })
    const evaluation = evaluateScenarioLoan(scenario)

    expect(evaluation.errors.moratoriumTreatment).toBe('Choose a supported moratorium treatment.')
    expect(evaluation.canCalculate).toBe(false)
    expect(evaluation.summary).toBeNull()
  })

  it('evaluates the clean default scenario as a zero-principal linked loan', () => {
    const evaluation = evaluateScenarioLoan(createDefaultScenario())

    expect(evaluation.principal.mode).toBe('linked')
    expect(evaluation.principal.requiredLoanPrincipal).toBe(0)
    expect(evaluation.principal.effectivePrincipal).toBe(0)
    expect(evaluation.canCalculate).toBe(true)
    expect(evaluation.summary?.monthlyEmi).toBe(0)
    expect(evaluation.summary?.totalRepayment).toBe(0)
    expect(evaluation.summary?.schedule).toEqual([])
  })

  it('applies moratorium settings through the shared evaluation', () => {
    const sample = createSampleScenario()
    const scenario = makeScenario({
      studentContribution: 1_406_000, // linked principal = 6,00,000
      loan: {
        ...sample.loan,
        annualInterestRate: 9,
        tenureYears: 5,
        moratoriumMonths: 6,
        moratoriumTreatment: 'simple-interest-estimate',
      },
    })
    const evaluation = evaluateScenarioLoan(scenario)

    expect(evaluation.summary?.principal).toBe(600_000)
    expect(evaluation.summary?.moratoriumInterest).toBe(27_000)
    expect(evaluation.summary?.repaymentPrincipal).toBe(627_000)
    expectRelativeClose(evaluation.summary?.monthlyEmi ?? 0, 13015.488726923964)
    expect(evaluation.summary?.moratoriumDisclosure).toBe(MORATORIUM_SIMPLE_INTEREST_DISCLOSURE)
  })
})
