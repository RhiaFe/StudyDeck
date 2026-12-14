import type { Profile } from './types'
import { dayKey } from './id'

export const XP = { correct: 10, review: 5, wrong: 1, deckCreated: 25 } as const

export const levelOf = (xp: number) => Math.floor(Math.sqrt(xp / 50)) + 1
export const xpForLevel = (level: number) => (level - 1) ** 2 * 50

export function levelProgress(xp: number) {
  const lvl = levelOf(xp)
  const lo = xpForLevel(lvl)
  const hi = xpForLevel(lvl + 1)
  return { level: lvl, pct: Math.round(((xp - lo) / (hi - lo)) * 100), toNext: hi - xp }
}

/** Adds XP and updates the daily streak (consecutive calendar days with any XP). */
export function awardXp(p: Profile, amount: number, now = Date.now()): Profile {
  const today = dayKey(now)
  const yesterday = dayKey(now - 86_400_000)
  let streak = p.streak
  if (p.lastStudyDay !== today) streak = p.lastStudyDay === yesterday ? p.streak + 1 : 1
  return {
    ...p,
    xp: p.xp + amount,
    coins: p.coins + amount,
    streak,
    bestStreak: Math.max(p.bestStreak, streak),
    lastStudyDay: today,
    history: { ...p.history, [today]: (p.history[today] ?? 0) + amount },
  }
}

/** The streak shown to the user: it lapses if neither today nor yesterday had study. */
export function liveStreak(p: Profile, now = Date.now()) {
  if (p.lastStudyDay === dayKey(now) || p.lastStudyDay === dayKey(now - 86_400_000)) return p.streak
  return 0
}

const RANKS = ['Rookie', 'Learner', 'Achiever', 'Scholar', 'Expert', 'Master', 'Sage', 'Legend']
/** A title for each level band, shown on the Stats tab. */
export const rankTitle = (level: number) => RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 3))]

/** XP earned since Monday, the league tier it puts you in, and the time left this week. */
export function weeklyLeague(p: Profile, now = Date.now()) {
  const d = new Date(now)
  const sinceMonday = (d.getDay() + 6) % 7
  let xp = 0
  for (let i = 0; i <= sinceMonday; i++) xp += p.history[dayKey(now - i * 86_400_000)] ?? 0
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (7 - sinceMonday)).getTime()
  const hours = Math.max(1, Math.ceil((end - now) / 3_600_000))
  const tiers = [
    { name: 'Bronze League', icon: '🥉', min: 0 },
    { name: 'Silver League', icon: '🥈', min: 150 },
    { name: 'Gold League', icon: '🥇', min: 400 },
    { name: 'Diamond League', icon: '💎', min: 1000 },
  ]
  const tier = [...tiers].reverse().find((t) => xp >= t.min)!
  const next = tiers[tiers.indexOf(tier) + 1]
  return { xp, ...tier, next, left: hours >= 48 ? `${Math.floor(hours / 24)} days` : `${hours} hours` }
}

/** 88000 → "88k", 1250 → "1.3k". */
export const compact = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n))
