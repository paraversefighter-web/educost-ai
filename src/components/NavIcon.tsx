import type { ReactNode } from 'react'
import type { NavIconName } from '../app/navigation'

interface NavIconProps {
  name: NavIconName
  className?: string
}

const ICON_CONTENT: Record<NavIconName, ReactNode> = {
  overview: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </>
  ),
  cost: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2.2" />
      <path d="M8.5 7.5h7" />
      <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01" />
      <path d="M8.5 19h7" />
    </>
  ),
  loan: (
    <>
      <path d="M19 5 5 19" />
      <circle cx="7.5" cy="7.5" r="2.5" />
      <circle cx="16.5" cy="16.5" r="2.5" />
    </>
  ),
  comparison: (
    <>
      <rect x="3.5" y="4" width="5" height="16" rx="1.4" />
      <rect x="9.5" y="8" width="5" height="12" rx="1.4" />
      <rect x="15.5" y="11" width="5" height="9" rx="1.4" />
    </>
  ),
  planner: (
    <>
      <path d="M9 3.5 15 8.5l-6 5V3.5Z" />
      <rect x="3.5" y="13.5" width="6" height="7" rx="1.2" />
      <rect x="14.5" y="13.5" width="6" height="7" rx="1.2" />
      <path d="M6.5 15.5h3M17.5 15.5h3" />
    </>
  ),
  report: (
    <>
      <path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5a1.5 1.5 0 0 1 1-1.5Z" />
      <path d="M14 3.5V8h4M9 12h6M9 15.5h6" />
    </>
  ),
}

export function NavIcon({ name, className = 'h-5 w-5' }: NavIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {ICON_CONTENT[name]}
    </svg>
  )
}
