/**
 * Profile pictures. An avatar is stored as "<emoji>#<color index>" (fits the 8-character
 * `profiles.avatar` column); a custom photo is a small JPEG data URL in `avatar_url`.
 */
export const ANIMALS = [
  '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁',
  '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦',
  '🐤', '🦉', '🦄', '🐴', '🐺', '🐗', '🐹',
  '🐭', '🐱', '🐶', '🦝', '🦒', '🦓', '🐙',
  '🐳', '🐬', '🦈', '🐢', '🦖', '🐲', '🦋',
]

/** Background gradients (light → dark), picked with the color dots in the picture editor. */
export const AVATAR_COLORS: [string, string][] = [
  ['#f8fafc', '#cbd5e1'], ['#fecdd3', '#f43f5e'], ['#fbcfe8', '#ec4899'],
  ['#fed7aa', '#f97316'], ['#fde68a', '#f59e0b'], ['#bbf7d0', '#22c55e'],
  ['#bae6fd', '#0ea5e9'], ['#c7d2fe', '#6366f1'], ['#e9d5ff', '#a855f7'],
]

export function parseAvatar(value: string | undefined | null): { emoji: string; color: number } {
  const [emoji, c] = (value || '🦊').split('#')
  const n = Number(c)
  if (c !== undefined && Number.isInteger(n) && n >= 0 && n < AVATAR_COLORS.length) return { emoji: emoji || '🦊', color: n }
  // No color saved (older profiles): derive a stable one from the emoji.
  const hash = [...(emoji || '🦊')].reduce((h, ch) => h + (ch.codePointAt(0) ?? 0), 0)
  return { emoji: emoji || '🦊', color: 1 + (hash % (AVATAR_COLORS.length - 1)) }
}
export const makeAvatar = (emoji: string, color: number) => `${emoji}#${color}`

/** Octagon outline used for big avatars and the picker tiles. */
export const GEM = 'polygon(29% 0, 71% 0, 100% 29%, 100% 71%, 71% 100%, 29% 100%, 0 71%, 0 29%)'

export default function Avatar({ value, photo, size = 40, shape = 'circle', className = '' }: {
  value?: string | null
  photo?: string | null
  size?: number
  shape?: 'circle' | 'gem'
  className?: string
}) {
  const { emoji, color } = parseAvatar(value)
  const [from, to] = AVATAR_COLORS[color]
  return (
    <span
      className={`inline-flex shrink-0 select-none items-center justify-center leading-none ${shape === 'circle' ? 'rounded-full' : ''} ${className}`}
      style={{
        width: size, height: size, fontSize: size * 0.58,
        background: photo ? `center / cover no-repeat url("${photo}")` : `linear-gradient(140deg, ${from}, ${to})`,
        clipPath: shape === 'gem' ? GEM : undefined,
      }}
      aria-hidden
    >
      {!photo && <span style={{ transform: 'translateY(5%)' }}>{emoji}</span>}
    </span>
  )
}
