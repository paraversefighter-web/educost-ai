/** Human-readable duration label, e.g. `4 years`, `1 year`, `2.5 years`. */
export function formatDuration(years: number): string {
  if (!Number.isFinite(years)) {
    return '—'
  }

  const rounded = Number.isInteger(years) ? String(years) : String(Number(years.toFixed(2)))
  return `${rounded} ${rounded === '1' ? 'year' : 'years'}`
}

/** Human-readable month count, e.g. `6 months`, `1 month`, `0 months`. */
export function formatMonths(months: number): string {
  if (!Number.isFinite(months)) {
    return '—'
  }

  return `${months} ${months === 1 ? 'month' : 'months'}`
}
