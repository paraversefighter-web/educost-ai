const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

/**
 * Formats a value as Indian rupees for display only. Calculations always keep
 * full precision internally; non-finite values are never formatted as money.
 */
export function formatINR(value: number): string {
  if (!Number.isFinite(value)) {
    return '—'
  }

  // `Intl` renders negative zero as "-₹0"; zero has no sign.
  return inrFormatter.format(value === 0 ? 0 : value)
}
