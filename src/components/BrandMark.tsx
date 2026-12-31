interface BrandMarkProps {
  className?: string
}

export function BrandMark({ className = 'h-9 w-9' }: BrandMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-sm ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-[62%] w-[62%]" fill="none" aria-hidden="true">
        <path
          d="M6 18.5V13.5M12 18.5V10M18 18.5V6.5"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M5.5 8.5 10.25 5.75 13.5 7.25 18.5 4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.65"
        />
      </svg>
    </span>
  )
}
