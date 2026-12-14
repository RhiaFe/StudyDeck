import type { CardProgress } from './types'

export type Grade = 'again' | 'hard' | 'good' | 'easy'
const QUALITY: Record<Grade, number> = { again: 1, hard: 3, good: 4, easy: 5 }
const DAY = 86_400_000

export function newProgress(cardId: string, deckId: string, now = Date.now()): CardProgress {
  return { cardId, deckId, ease: 2.5, interval: 0, reps: 0, lapses: 0, due: now }
}

/** SuperMemo-2 with a 10-minute relearn step for failed cards. */
export function review(p: CardProgress, grade: Grade, now = Date.now()): CardProgress {
  const q = QUALITY[grade]
  const ease = Math.max(1.3, p.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
  if (q < 3) {
    return { ...p, ease, reps: 0, interval: 0, lapses: p.lapses + 1, due: now + 10 * 60_000 }
  }
  const reps = p.reps + 1
  let interval: number
  if (reps === 1) interval = grade === 'easy' ? 3 : 1
  else if (reps === 2) interval = grade === 'easy' ? 8 : 6
  else interval = Math.round(p.interval * ease * (grade === 'hard' ? 0.8 : grade === 'easy' ? 1.3 : 1))
  return { ...p, ease, reps, interval, due: now + interval * DAY }
}

export const isDue = (p: CardProgress | undefined, now = Date.now()) => !p || p.due <= now

export function masteryOf(p: CardProgress | undefined): 'new' | 'learning' | 'known' {
  if (!p || (p.reps === 0 && p.lapses === 0)) return 'new'
  return p.interval >= 21 ? 'known' : 'learning'
}
