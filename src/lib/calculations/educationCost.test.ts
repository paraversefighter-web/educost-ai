import { describe, expect, it } from 'vitest'
import type { ExpenseInputs } from '../../types/finance'
import {
  EXPENSE_FIELDS,
  hasEducationCostErrors,
  validateEducationCostInputs,
} from '../validation'
import { calculateEducationCost } from './educationCost'

function makeExpenses(overrides: Partial<ExpenseInputs> = {}): ExpenseInputs {
  return {
    tuitionPerYear: 0,
    accommodationPerYear: 0,
    foodPerYear: 0,
    transportPerYear: 0,
    booksAndEquipmentPerYear: 0,
    otherPerYear: 0,
    oneTimeCosts: 0,
    ...overrides,
  }
}

describe('calculateEducationCost', () => {
  it('returns zero totals when every expense input is zero', () => {
    const breakdown = calculateEducationCost(4, makeExpenses())

    expect(breakdown).toEqual({
      annualRecurringCost: 0,
      tuitionTotal: 0,
      accommodationTotal: 0,
      foodTotal: 0,
      transportTotal: 0,
      booksAndEquipmentTotal: 0,
      otherTotal: 0,
      recurringTotal: 0,
      oneTimeCosts: 0,
      totalEducationCost: 0,
    })
  })

  it('calculates every category and the grand total for a four-year course', () => {
    const expenses = makeExpenses({
      tuitionPerYear: 200000,
      accommodationPerYear: 50000,
      foodPerYear: 30000,
      transportPerYear: 10000,
      booksAndEquipmentPerYear: 5000,
      otherPerYear: 5000,
      oneTimeCosts: 50000,
    })

    const breakdown = calculateEducationCost(4, expenses)

    expect(breakdown.annualRecurringCost).toBe(300000)
    expect(breakdown.tuitionTotal).toBe(800000)
    expect(breakdown.accommodationTotal).toBe(200000)
    expect(breakdown.foodTotal).toBe(120000)
    expect(breakdown.transportTotal).toBe(40000)
    expect(breakdown.booksAndEquipmentTotal).toBe(20000)
    expect(breakdown.otherTotal).toBe(20000)
    expect(breakdown.recurringTotal).toBe(1200000)
    expect(breakdown.oneTimeCosts).toBe(50000)
    expect(breakdown.totalEducationCost).toBe(1250000)
    expect(breakdown.recurringTotal + breakdown.oneTimeCosts).toBe(
      breakdown.totalEducationCost,
    )
  })

  it('counts one-time expenses exactly once regardless of course duration', () => {
    const oneTimeOnly = makeExpenses({ oneTimeCosts: 50000 })

    expect(calculateEducationCost(1, oneTimeOnly).totalEducationCost).toBe(50000)
    expect(calculateEducationCost(4, oneTimeOnly).totalEducationCost).toBe(50000)
    expect(calculateEducationCost(6, oneTimeOnly).totalEducationCost).toBe(50000)

    const withRecurring = makeExpenses({ tuitionPerYear: 100000, oneTimeCosts: 50000 })
    const fourYears = calculateEducationCost(4, withRecurring)

    expect(fourYears.recurringTotal).toBe(400000)
    expect(fourYears.oneTimeCosts).toBe(50000)
    // Correct: 4 × 1,00,000 + 50,000 = 4,50,000 — not 4 × (1,00,000 + 50,000).
    expect(fourYears.totalEducationCost).toBe(450000)
  })

  it('changes recurring totals when duration changes while one-time costs stay fixed', () => {
    const expenses = makeExpenses({
      tuitionPerYear: 100000,
      accommodationPerYear: 50000,
      oneTimeCosts: 25000,
    })

    const twoYears = calculateEducationCost(2, expenses)
    const fourYears = calculateEducationCost(4, expenses)

    expect(twoYears.annualRecurringCost).toBe(150000)
    expect(twoYears.recurringTotal).toBe(300000)
    expect(twoYears.totalEducationCost).toBe(325000)

    expect(fourYears.annualRecurringCost).toBe(150000)
    expect(fourYears.recurringTotal).toBe(600000)
    expect(fourYears.totalEducationCost).toBe(625000)

    expect(fourYears.totalEducationCost - twoYears.totalEducationCost).toBe(300000)
    expect(fourYears.oneTimeCosts).toBe(twoYears.oneTimeCosts)
  })

  it('keeps full precision for fractional durations', () => {
    const breakdown = calculateEducationCost(1.5, makeExpenses({ tuitionPerYear: 99999 }))

    expect(breakdown.recurringTotal).toBeCloseTo(149998.5, 10)
    expect(breakdown.totalEducationCost).toBeCloseTo(149998.5, 10)
  })
})

describe('education cost validation', () => {
  it('flags every negative expense and blocks calculation', () => {
    for (const field of EXPENSE_FIELDS) {
      const expenses = makeExpenses()
      expenses[field] = -1

      const errors = validateEducationCostInputs(4, expenses)

      expect(hasEducationCostErrors(errors)).toBe(true)
      expect(errors.durationYears).toBeNull()
      expect(errors.expenses[field]).toBe('Amount cannot be negative.')
      expect(() => calculateEducationCost(4, expenses)).toThrow(RangeError)
    }
  })

  it('flags non-finite expense amounts and blocks calculation', () => {
    const notANumber = makeExpenses({ tuitionPerYear: Number.NaN })
    const infinite = makeExpenses({ foodPerYear: Number.POSITIVE_INFINITY })

    expect(validateEducationCostInputs(4, notANumber).expenses.tuitionPerYear).toBe(
      'Enter a valid amount.',
    )
    expect(validateEducationCostInputs(4, infinite).expenses.foodPerYear).toBe(
      'Enter a valid amount.',
    )
    expect(() => calculateEducationCost(4, notANumber)).toThrow(RangeError)
    expect(() => calculateEducationCost(4, infinite)).toThrow(RangeError)
  })

  it.each([0, -1, -4, 15.5, 100, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid course duration %s and blocks calculation',
    (durationYears) => {
      const errors = validateEducationCostInputs(durationYears, makeExpenses())

      expect(hasEducationCostErrors(errors)).toBe(true)
      expect(errors.durationYears).not.toBeNull()
      expect(() => calculateEducationCost(durationYears, makeExpenses())).toThrow(RangeError)
    },
  )

  it('accepts positive durations up to the supported maximum', () => {
    expect(validateEducationCostInputs(0.5, makeExpenses()).durationYears).toBeNull()
    expect(validateEducationCostInputs(1, makeExpenses()).durationYears).toBeNull()
    expect(validateEducationCostInputs(15, makeExpenses()).durationYears).toBeNull()
    expect(hasEducationCostErrors(validateEducationCostInputs(4, makeExpenses()))).toBe(false)
  })

  it('reports the specific duration errors', () => {
    expect(validateEducationCostInputs(0, makeExpenses()).durationYears).toBe(
      'Course duration must be greater than 0 years.',
    )
    expect(validateEducationCostInputs(-2, makeExpenses()).durationYears).toBe(
      'Course duration must be greater than 0 years.',
    )
    expect(validateEducationCostInputs(16, makeExpenses()).durationYears).toBe(
      'Course duration must be 15 years or less.',
    )
    expect(validateEducationCostInputs(Number.NaN, makeExpenses()).durationYears).toBe(
      'Enter a valid course duration.',
    )
  })
})
