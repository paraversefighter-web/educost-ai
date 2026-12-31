import { describe, expect, it } from 'vitest'
import { formatDuration, formatMonths } from './format'

describe('formatDuration', () => {
  it('formats singular, plural and fractional year values', () => {
    expect(formatDuration(1)).toBe('1 year')
    expect(formatDuration(4)).toBe('4 years')
    expect(formatDuration(2.5)).toBe('2.5 years')
    expect(formatDuration(0.25)).toBe('0.25 years')
  })

  it('returns a dash for non-finite values', () => {
    expect(formatDuration(Number.NaN)).toBe('—')
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe('—')
  })
})

describe('formatMonths', () => {
  it('formats singular, plural and zero month values', () => {
    expect(formatMonths(0)).toBe('0 months')
    expect(formatMonths(1)).toBe('1 month')
    expect(formatMonths(6)).toBe('6 months')
    expect(formatMonths(120)).toBe('120 months')
  })

  it('returns a dash for non-finite values', () => {
    expect(formatMonths(Number.NaN)).toBe('—')
    expect(formatMonths(Number.NEGATIVE_INFINITY)).toBe('—')
  })
})
