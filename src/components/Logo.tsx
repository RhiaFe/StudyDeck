export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect x="10" y="14" width="40" height="30" rx="7" fill="#f59e0b" transform="rotate(-10 30 29)" />
      <rect x="14" y="20" width="40" height="30" rx="7" fill="#7c3aed" />
      <path d="M24 35h20M24 41h12" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}
