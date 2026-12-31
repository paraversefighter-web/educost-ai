import { describe, expect, it } from 'vitest'
import { createSampleScenario } from '../data/sampleScenario'
import type { LoanCalculationInputs, LoanInputs, StudentScenario } from '../types/finance'
import {
  MAX_INTEREST_RATE_PERCENT,
  MAX_LOAN_TENURE_YEARS,
  MAX_MONEY_AMOUNT,
  MAX_MORATORIUM_MONTHS,
  hasLoanValidationErrors,
  isLoanPrincipalMode,
  isValidLoanInputs,
  isValidStudentScenario,
  validateAnnualInterestRate,
  validateLoanInputs,
  validateLoanPrincipal,
  validateLoanTenureYears,
  validateMoratoriumMonths,
} from './validation'

const VALID_LOAN: LoanCalculationInputs = {
  principal: 500_000,
  annualInterestRate: 9.5,
  tenureYears: 10,
  moratoriumMonths: 0,
  moratoriumTreatment: 'none',
}

describe('loan validation', () => {
  it('accepts zero and positive loan principals within the supported range', () => {
    expect(validateLoanPrincipal(0)).toBeNull()
    expect(validateLoanPrincipal(1)).toBeNull()
    expect(validateLoanPrincipal(MAX_MONEY_AMOUNT)).toBeNull()
  })

  it('rejects negative, oversized and non-finite loan principals', () => {
    expect(validateLoanPrincipal(-1)).toBe('Loan principal cannot be negative.')
    expect(validateLoanPrincipal(MAX_MONEY_AMOUNT + 1)).toBe(
      'Loan principal is larger than this calculator supports.',
    )
    expect(validateLoanPrincipal(Number.NaN)).toBe('Enter a valid loan principal.')
    expect(validateLoanPrincipal(Number.POSITIVE_INFINITY)).toBe('Enter a valid loan principal.')
  })

  it('accepts interest rates from 0% to the supported maximum', () => {
    expect(validateAnnualInterestRate(0)).toBeNull()
    expect(validateAnnualInterestRate(9.5)).toBeNull()
    expect(validateAnnualInterestRate(MAX_INTEREST_RATE_PERCENT)).toBeNull()
  })

  it('rejects negative, oversized and non-finite interest rates', () => {
    expect(validateAnnualInterestRate(-0.01)).toBe('Interest rate cannot be negative.')
    expect(validateAnnualInterestRate(MAX_INTEREST_RATE_PERCENT + 0.01)).toBe(
      'Interest rate must be 30% or less.',
    )
    expect(validateAnnualInterestRate(Number.NaN)).toBe('Enter a valid interest rate.')
    expect(validateAnnualInterestRate(Number.NEGATIVE_INFINITY)).toBe(
      'Enter a valid interest rate.',
    )
  })

  it('accepts tenures from one month up to the supported maximum', () => {
    expect(validateLoanTenureYears(1 / 12)).toBeNull()
    expect(validateLoanTenureYears(0.5)).toBeNull()
    expect(validateLoanTenureYears(1)).toBeNull()
    expect(validateLoanTenureYears(1.25)).toBeNull()
    expect(validateLoanTenureYears(2.5)).toBeNull()
    expect(validateLoanTenureYears(MAX_LOAN_TENURE_YEARS)).toBeNull()
  })

  it('rejects zero, negative, oversized, non-finite or partial-month tenures', () => {
    expect(validateLoanTenureYears(0)).toBe('Repayment tenure must be greater than 0 years.')
    expect(validateLoanTenureYears(-5)).toBe('Repayment tenure must be greater than 0 years.')
    expect(validateLoanTenureYears(MAX_LOAN_TENURE_YEARS + 0.5)).toBe(
      'Repayment tenure must be 50 years or less.',
    )
    expect(validateLoanTenureYears(1.01)).toBe('Repayment tenure must be a whole number of months.')
    expect(validateLoanTenureYears(0.1)).toBe('Repayment tenure must be a whole number of months.')
    expect(validateLoanTenureYears(Number.NaN)).toBe('Enter a valid repayment tenure.')
    expect(validateLoanTenureYears(Number.POSITIVE_INFINITY)).toBe(
      'Enter a valid repayment tenure.',
    )
  })

  it('allows floating-point year values that are exact whole months', () => {
    // 1.1 × 12 is 13.200000000000001, but 0.1 × 3-style cases must not false-fail.
    expect(validateLoanTenureYears(1.1)).toBe('Repayment tenure must be a whole number of months.')
    expect(validateLoanTenureYears(3 / 12)).toBeNull()
    expect(validateLoanTenureYears(7 / 12)).toBeNull()
    expect(validateLoanTenureYears(2 + 1 / 12)).toBeNull()
  })

  it('accepts whole moratorium months from 0 to the supported maximum', () => {
    expect(validateMoratoriumMonths(0)).toBeNull()
    expect(validateMoratoriumMonths(6)).toBeNull()
    expect(validateMoratoriumMonths(MAX_MORATORIUM_MONTHS)).toBeNull()
  })

  it('rejects negative, fractional, oversized and non-finite moratorium months', () => {
    expect(validateMoratoriumMonths(-1)).toBe('Moratorium months cannot be negative.')
    expect(validateMoratoriumMonths(1.5)).toBe('Moratorium months must be a whole number.')
    expect(validateMoratoriumMonths(MAX_MORATORIUM_MONTHS + 1)).toBe(
      'Moratorium months must be 120 or less.',
    )
    expect(validateMoratoriumMonths(Number.NaN)).toBe('Enter a valid number of moratorium months.')
    expect(validateMoratoriumMonths(Number.POSITIVE_INFINITY)).toBe(
      'Enter a valid number of moratorium months.',
    )
  })

  it('validates a complete set of loan inputs', () => {
    const valid = validateLoanInputs(VALID_LOAN)

    expect(valid).toEqual({
      principal: null,
      annualInterestRate: null,
      tenureYears: null,
      moratoriumMonths: null,
      moratoriumTreatment: null,
    })
    expect(hasLoanValidationErrors(valid)).toBe(false)
  })

  it('flags each invalid loan field independently', () => {
    const invalid: LoanCalculationInputs = {
      principal: -1,
      annualInterestRate: 45,
      tenureYears: 0,
      moratoriumMonths: 12.5,
      moratoriumTreatment: 'unknown' as LoanCalculationInputs['moratoriumTreatment'],
    }
    const errors = validateLoanInputs(invalid)

    expect(errors.principal).toBe('Loan principal cannot be negative.')
    expect(errors.annualInterestRate).toBe('Interest rate must be 30% or less.')
    expect(errors.tenureYears).toBe('Repayment tenure must be greater than 0 years.')
    expect(errors.moratoriumMonths).toBe('Moratorium months must be a whole number.')
    expect(errors.moratoriumTreatment).toBe('Choose a supported moratorium treatment.')
    expect(hasLoanValidationErrors(errors)).toBe(true)
  })

  it('recognises only the documented principal modes', () => {
    expect(isLoanPrincipalMode('linked')).toBe(true)
    expect(isLoanPrincipalMode('manual')).toBe(true)
    expect(isLoanPrincipalMode('auto')).toBe(false)
    expect(isLoanPrincipalMode(undefined)).toBe(false)
    expect(isLoanPrincipalMode(null)).toBe(false)
  })
})

describe('stored-data guards for Phase 2 fields', () => {
  it('accepts valid linked and manual loan inputs', () => {
    const linked: LoanInputs = { ...VALID_LOAN, principal: 0, principalMode: 'linked' }
    const manual: LoanInputs = { ...VALID_LOAN, principal: 750_000, principalMode: 'manual' }

    expect(isValidLoanInputs(linked)).toBe(true)
    expect(isValidLoanInputs(manual)).toBe(true)
  })

  it('rejects loan inputs without a valid principal mode', () => {
    const linked: LoanInputs = { ...VALID_LOAN, principal: 0, principalMode: 'linked' }

    expect(isValidLoanInputs({ ...linked, principalMode: 'auto' })).toBe(false)
    expect(isValidLoanInputs({ ...linked, principalMode: undefined })).toBe(false)
    expect(isValidLoanInputs({ ...linked, principalMode: null })).toBe(false)
  })

  it('rejects loan inputs with invalid terms or principal values', () => {
    const linked: LoanInputs = { ...VALID_LOAN, principal: 0, principalMode: 'linked' }

    expect(isValidLoanInputs({ ...linked, principal: -1 })).toBe(false)
    expect(isValidLoanInputs({ ...linked, principal: Number.NaN })).toBe(false)
    expect(isValidLoanInputs({ ...linked, annualInterestRate: 31 })).toBe(false)
    expect(isValidLoanInputs({ ...linked, tenureYears: 0 })).toBe(false)
    expect(isValidLoanInputs({ ...linked, tenureYears: 1.01 })).toBe(false)
    expect(isValidLoanInputs({ ...linked, moratoriumMonths: 2.5 })).toBe(false)
    expect(isValidLoanInputs({ ...linked, moratoriumTreatment: 'compound' })).toBe(false)
    expect(isValidLoanInputs(null)).toBe(false)
    expect(isValidLoanInputs([])).toBe(false)
  })

  it('validates a full scenario including principalMode and student contribution', () => {
    const sample = createSampleScenario()
    expect(isValidStudentScenario(sample)).toBe(true)

    const manual: StudentScenario = {
      ...sample,
      loan: { ...sample.loan, principalMode: 'manual', principal: 900_000 },
    }
    expect(isValidStudentScenario(manual)).toBe(true)
  })

  it('rejects scenarios with invalid contribution, income or loan fields', () => {
    const sample = createSampleScenario()
    const withoutMode = {
      ...sample,
      loan: { ...sample.loan, principalMode: undefined },
    }

    expect(isValidStudentScenario(withoutMode)).toBe(false)
    expect(isValidStudentScenario({ ...sample, studentContribution: -1 })).toBe(false)
    expect(isValidStudentScenario({ ...sample, expectedMonthlyIncome: -1 })).toBe(false)
    expect(isValidStudentScenario({ ...sample, expectedMonthlyIncome: '50000' })).toBe(false)
    expect(isValidStudentScenario({ ...sample, expectedMonthlyIncome: null })).toBe(true)
    expect(isValidStudentScenario({ ...sample, expectedMonthlyIncome: 50000 })).toBe(true)
    expect(
      isValidStudentScenario({ ...sample, dataSource: 'imported' as StudentScenario['dataSource'] }),
    ).toBe(false)
  })
})
