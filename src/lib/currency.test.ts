import { describe, expect, it } from 'vitest'
import { formatINR } from './currency'
import { formatDuration } from './format'

describe('formatINR', () => {
  it('formats values as INR with Indian digit grouping', () => {
    expect(formatINR(0)).toBe('₹0')
    expect(formatINR(300000)).toBe('₹3,00,000')
    expect(formatINR(1250000)).toBe('₹12,50,000')
    expect(formatINR(2006000)).toBe('₹20,06,000')
  })

  it('rounds only at display time', () => {
    expect(formatINR(1234.6)).toBe('₹1,235')
  })

  it('never renders negative zero as signed money', () => {
    expect(formatINR(-0)).toBe('₹0')
  })

  it('never renders non-finite values as money', () => {
    expect(formatINR(Number.NaN)).toBe('—')
    expect(formatINR(Number.POSITIVE_INFINITY)).toBe('—')
  })
})

describe('formatDuration', () => {
  it('formats singular and plural durations', () => {
    expect(formatDuration(1)).toBe('1 year')
    expect(formatDuration(4)).toBe('4 years')
    expect(formatDuration(2.5)).toBe('2.5 years')
    expect(formatDuration(Number.NaN)).toBe('—')
  })
})
