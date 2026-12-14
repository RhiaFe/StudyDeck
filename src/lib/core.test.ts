import { makeAvatar, parseAvatar } from '../components/Avatar'
import { compact, rankTitle, weeklyLeague } from './gamify'
import { dayKey } from './id'
import { describe, expect, it } from 'vitest'
import { newProgress, review } from './srs'
import { awardXp, levelOf } from './gamify'
import { generateCardsLocally, quizFromCards, splitSentences } from './generate'
import { parseTermList } from './importers'
import { captionsToText, youtubeId } from './extract'
import { encodeDeck, decodeDeck } from './share'
import { scoreFor } from './live'
import type { Profile } from './types'

const DAY = 86_400_000

describe('spaced repetition', () => {
  it('grows intervals on success and resets on failure', () => {
    const t = 1_000_000
    let p = newProgress('c', 'd', t)
    p = review(p, 'good', t); expect(p.interval).toBe(1)
    p = review(p, 'good', t); expect(p.interval).toBe(6)
    p = review(p, 'good', t); expect(p.interval).toBeGreaterThanOrEqual(14)
    expect(p.due).toBe(t + p.interval * DAY)
    p = review(p, 'again', t)
    expect(p.reps).toBe(0); expect(p.lapses).toBe(1); expect(p.due).toBe(t + 600_000)
    expect(p.ease).toBeGreaterThanOrEqual(1.3)
  })
})

describe('gamification', () => {
  const base: Profile = { name: 'a', username: '', avatar: '', avatarUrl: '', school: '', program: '', yearLevel: '', coins: 0, xp: 0, streak: 0, bestStreak: 0, lastStudyDay: null, dailyGoal: 50, history: {} }
  it('counts consecutive days and resets after a gap', () => {
    const d0 = new Date(2026, 0, 10, 12).getTime()
    let p = awardXp(base, 10, d0)
    expect(p.streak).toBe(1)
    p = awardXp(p, 10, d0 + 1000); expect(p.streak).toBe(1)
    p = awardXp(p, 10, d0 + DAY); expect(p.streak).toBe(2)
    p = awardXp(p, 10, d0 + 3 * DAY); expect(p.streak).toBe(1)
    expect(p.bestStreak).toBe(2); expect(p.xp).toBe(40); expect(p.coins).toBe(40)
  })
  it('levels up on a square-root curve', () => {
    expect(levelOf(0)).toBe(1); expect(levelOf(50)).toBe(2); expect(levelOf(200)).toBe(3)
  })
})

describe('offline generator', () => {
  const notes = `Photosynthesis
Photosynthesis is the process plants use to turn light energy into chemical energy.
Chlorophyll: the green pigment that absorbs light.
The Calvin cycle takes place in the stroma of the chloroplast and fixes carbon dioxide into sugar.
- Stomata - small pores on leaves that let gases in and out`
  it('finds definitions and makes cloze cards', () => {
    const cards = generateCardsLocally(notes, 10)
    const fronts = cards.map((c) => c.front)
    expect(fronts).toContain('What is Photosynthesis?')
    expect(fronts).toContain('What is Chlorophyll?')
    expect(fronts).toContain('What is Stomata?')
    expect(fronts.some((f) => f.startsWith('Fill in the blank:'))).toBe(true)
    expect(fronts.some((f) => f.includes('Fill in the blank: _____') || f === 'Fill in the blank: Photosynthesis')).toBe(false)
  })
  it('builds quizzes whose answer index points at the card back', () => {
    const cards = generateCardsLocally(notes, 10)
    for (const q of quizFromCards(cards)) {
      const card = cards.find((c) => c.id === q.cardId)!
      expect(q.choices[q.answer]).toBe(card.back.trim())
      expect(new Set(q.choices).size).toBe(q.choices.length)
    }
  })
  it('does not turn a bare heading into a cloze card', () => {
    expect(generateCardsLocally('Cell Division', 5)).toEqual([])
  })
  it('splits sentences without breaking term lines', () => {
    expect(splitSentences('Term A: one. two.\nFirst sentence here. Second sentence here.')).toEqual(
      ['Term A: one. two.', 'First sentence here.', 'Second sentence here.'])
  })
})

describe('importers and captions', () => {
  it('parses tab, dash and colon separated lists', () => {
    const cards = parseTermList('atom\tsmallest unit\nion - charged atom\nmolecule: bonded atoms\nnot a pair')
    expect(cards.map((c) => [c.front, c.back])).toEqual([['atom', 'smallest unit'], ['ion', 'charged atom'], ['molecule', 'bonded atoms']])
  })
  it('cleans WebVTT captions', () => {
    const vtt = 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nHello <b>class</b>.\n\n2\n00:00:02.000 --> 00:00:03.000\nToday we study cells.'
    expect(captionsToText(vtt)).toBe('Hello class.\nToday we study cells.')
  })
  it('reads YouTube ids', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('nope')).toBeNull()
  })
})

describe('share links', () => {
  it('round-trips a deck', async () => {
    const deck = { title: 'Tést ✓', description: 'd', subject: 's', cards: [{ id: 'x', front: 'f', back: 'b' }], quiz: [{ id: 'q', prompt: 'p', choices: ['a', 'b'], answer: 1 }] }
    const back = await decodeDeck(await encodeDeck(deck))
    expect(back.title).toBe('Tést ✓')
    expect(back.cards[0]).toMatchObject({ front: 'f', back: 'b' })
    expect(back.quiz[0]).toMatchObject({ prompt: 'p', choices: ['a', 'b'], answer: 1 })
  })
})

describe('live scoring', () => {
  it('rewards speed only for correct answers', () => {
    expect(scoreFor(false, 10_000, 20_000)).toBe(0)
    expect(scoreFor(true, 20_000, 20_000)).toBe(1000)
    expect(scoreFor(true, 0, 20_000)).toBe(500)
  })
})

describe('avatars and leagues', () => {
  it('parses avatar values with and without a color', () => {
    expect(parseAvatar(makeAvatar('🐼', 3))).toEqual({ emoji: '🐼', color: 3 })
    const legacy = parseAvatar('🦊')
    expect(legacy.emoji).toBe('🦊'); expect(legacy.color).toBeGreaterThan(0)
    expect(parseAvatar('🦊#99').color).toBe(legacy.color) // out of range → derived color
    expect([...makeAvatar('🐻‍❄️', 8)].length).toBeLessThanOrEqual(8) // fits profiles.avatar (≤ 8 code points)
  })
  it('formats XP and ranks', () => {
    expect(compact(950)).toBe('950'); expect(compact(1250)).toBe('1.3k'); expect(compact(88_000)).toBe('88k')
    expect(rankTitle(1)).toBe('Rookie'); expect(rankTitle(100)).toBe('Legend')
  })
  it('sums XP since Monday for the weekly league', () => {
    const wed = new Date(2026, 11, 16, 12).getTime() // a Wednesday
    const day = (n: number) => dayKey(new Date(2026, 11, n, 12).getTime())
    const history = { [day(14)]: 100, [day(16)]: 60, [day(13)]: 999 } // Sunday the 13th doesn't count
    const lg = weeklyLeague({ history } as never, wed)
    expect(lg.xp).toBe(160); expect(lg.name).toBe('Silver League')
  })
})
