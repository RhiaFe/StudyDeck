/** StudyDeck's mascot: a friendly stack of flashcards (original artwork, drawn in SVG). */
export default function Mascot({ size = 180 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden className="drop-shadow-xl">
      <ellipse cx="100" cy="186" rx="52" ry="7" fill="#e2e8f0" />
      <g className="origin-center motion-safe:animate-[float_4s_ease-in-out_infinite]">
        <rect x="38" y="44" width="112" height="84" rx="18" fill="#f59e0b" transform="rotate(-12 94 86)" />
        <rect x="52" y="54" width="112" height="84" rx="18" fill="#ec4899" transform="rotate(-4 108 96)" />
        <rect x="48" y="64" width="112" height="86" rx="18" fill="#7c3aed" />
        <rect x="48" y="64" width="112" height="22" rx="11" fill="#8b5cf6" />
        {/* face */}
        <circle cx="86" cy="104" r="11" fill="#fff" /><circle cx="124" cy="104" r="11" fill="#fff" />
        <circle cx="88" cy="106" r="5.5" fill="#111827" /><circle cx="126" cy="106" r="5.5" fill="#111827" />
        <circle cx="90" cy="103" r="1.8" fill="#fff" /><circle cx="128" cy="103" r="1.8" fill="#fff" />
        <path d="M94 124q11 10 22 0" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="72" cy="122" r="6" fill="#f472b6" opacity=".7" /><circle cx="138" cy="122" r="6" fill="#f472b6" opacity=".7" />
        {/* graduation cap */}
        <path d="M104 26l44 16-44 16-44-16z" fill="#111827" />
        <path d="M80 50v14q24 12 48 0V50l-24 9z" fill="#1f2937" />
        <path d="M144 43v22" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" /><circle cx="144" cy="68" r="5" fill="#f59e0b" />
      </g>
    </svg>
  )
}
