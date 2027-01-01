export type RouteId =
  | 'overview'
  | 'education-cost'
  | 'loan-calculator'
  | 'university-comparison'
  | 'loan-planner'
  | 'financial-report'

export type NavIconName =
  | 'overview'
  | 'cost'
  | 'loan'
  | 'comparison'
  | 'planner'
  | 'report'

export type NavigationStatus = 'available' | 'planned'

export interface NavigationItem {
  readonly id: RouteId
  readonly label: string
  readonly hash: `#/${RouteId}`
  readonly icon: NavIconName
  readonly summary: string
  readonly moduleNumber: number | null
  readonly phaseLabel: string | null
  readonly status: NavigationStatus
}

export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    hash: '#/overview',
    icon: 'overview',
    summary: 'Your education finance workspace at a glance.',
    moduleNumber: null,
    phaseLabel: null,
    status: 'available',
  },
  {
    id: 'education-cost',
    label: 'Education Cost',
    hash: '#/education-cost',
    icon: 'cost',
    summary:
      'Estimate tuition, living costs and one-time expenses over your full course.',
    moduleNumber: 1,
    phaseLabel: 'Phase 1',
    status: 'available',
  },
  {
    id: 'loan-calculator',
    label: 'Loan Calculator',
    hash: '#/loan-calculator',
    icon: 'loan',
    summary:
      'Understand monthly EMI, total interest and total repayment before you borrow.',
    moduleNumber: 2,
    phaseLabel: 'Phase 2',
    status: 'available',
  },
  {
    id: 'university-comparison',
    label: 'University Comparison',
    hash: '#/university-comparison',
    icon: 'comparison',
    summary:
      'Compare the estimated total cost of up to three university and course options.',
    moduleNumber: 3,
    phaseLabel: 'Phase 3',
    status: 'available',
  },
  {
    id: 'loan-planner',
    label: 'Loan Planner',
    hash: '#/loan-planner',
    icon: 'planner',
    summary:
      'Compare repayment strategies and simulate what-if scenarios for your education loan.',
    moduleNumber: 4,
    phaseLabel: 'Phase 4',
    status: 'available',
  },
  {
    id: 'financial-report',
    label: 'Financial Report',
    hash: '#/financial-report',
    icon: 'report',
    summary:
      'Review a transparent, printable summary of costs, borrowing and assumptions.',
    moduleNumber: 5,
    phaseLabel: 'Phase 5',
    status: 'available',
  },
]

export const MODULE_ITEMS: readonly NavigationItem[] = NAVIGATION_ITEMS.filter(
  (item) => item.id !== 'overview',
)

export function getNavigationItem(routeId: RouteId): NavigationItem {
  const item = NAVIGATION_ITEMS.find((candidate) => candidate.id === routeId)

  if (!item) {
    throw new Error(`Unknown navigation route: ${routeId}`)
  }

  return item
}

/** Unknown or empty hashes resolve to Overview. */
export function getRouteIdFromHash(hash: string): RouteId {
  const path = hash.replace(/^#\/?/, '').split(/[?#]/)[0] ?? ''
  const match = NAVIGATION_ITEMS.find((item) => item.id === path)

  return match ? match.id : 'overview'
}
