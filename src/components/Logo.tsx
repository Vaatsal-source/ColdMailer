export function Mark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M5 5l5.5 5.5M19 5l-5.5 5.5M5 19l5.5-5.5M19 19l-5.5-5.5" />
      <circle cx="4" cy="4" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="20" cy="4" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="4" cy="20" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="20" cy="20" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-xl tracking-tight">
      Cold <Mark /> start
    </span>
  );
}
