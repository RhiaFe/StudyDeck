/**
 * Offline flashcard + quiz generator. Used when no AI endpoint is configured,
 * or as a fallback when the AI call fails. It is rule-based: it finds
 * definitions ("X is Y", "X: Y", "X - Y"), then makes cloze cards from the
 * remaining informative sentences.
 */
import type { Card, QuizQuestion } from './types'
import { shuffle, uid } from './id'

const STOP = new Set(
  'the a an and or but if of to in on at by for with from as is are was were be been being this that these those it its into than then there their they them he she his her we our you your i not no can will would should could may might must also such which who whom what when where why how all any each more most other some very about over under between during after before both only same so too just'.split(' '),
)

const DEF_PATTERNS: RegExp[] = [
  /^(?<term>[A-Z][\w\s'()\-/]{1,60}?)\s+(?:is|are|was|were|refers to|means|is called|is defined as|is known as)\s+(?<def>.{8,})$/,
  /^(?<term>[^:]{2,60}):\s+(?<def>.{4,})$/,
  /^(?<term>[^–—-]{2,60})\s[–—-]\s(?<def>.{4,})$/,
]

export function splitSentences(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .split(/\n+/)
    .flatMap((line) => {
      const clean = line.replace(/^\s*(?:[-*•▪◦]|\d+[.)])\s*/, '').trim()
      if (!clean) return []
      // keep "Term: definition" lines whole; otherwise split into sentences
      if (/^[^:]{2,60}:\s/.test(clean)) return [clean]
      return clean.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/)
    })
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 400)
}

const strip = (s: string) => s.replace(/[.;,\s]+$/, '').trim()
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function definitionCard(sentence: string): Card | null {
  for (const re of DEF_PATTERNS) {
    const m = sentence.match(re)
    if (!m?.groups) continue
    const term = strip(m.groups.term)
    const def = strip(m.groups.def)
    if (term.split(/\s+/).length > 8 || def.length < 4) continue
    if (/^(it|this|that|there|they|he|she)$/i.test(term)) continue
    return { id: uid(), front: `What is ${term.replace(/^(the|a|an)\s+/i, '')}?`, back: cap(def) }
  }
  return null
}

function keyword(sentence: string): string | null {
  const words = sentence.match(/[A-Za-z][A-Za-z'-]+|\d{3,4}/g) ?? []
  let best: string | null = null
  let score = 0
  words.forEach((w, i) => {
    if (STOP.has(w.toLowerCase()) || w.length < 4) return
    const s = w.length + (/^[A-Z]/.test(w) && i > 0 ? 4 : 0) + (/^\d+$/.test(w) ? 6 : 0)
    if (s > score) { score = s; best = w }
  })
  return best
}

function clozeCard(sentence: string): Card | null {
  // headings and fragments make poor cloze cards: require a real sentence
  if (sentence.split(/\s+/).length < 6) return null
  const kw = keyword(sentence)
  if (!kw) return null
  const blanked = sentence.replace(new RegExp(`\\b${kw.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`), '_____')
  if (blanked === sentence) return null
  return { id: uid(), front: `Fill in the blank: ${blanked}`, back: kw }
}

export function generateCardsLocally(text: string, max = 30): Card[] {
  const sentences = splitSentences(text)
  const defs: Card[] = []
  const rest: string[] = []
  for (const s of sentences) {
    const c = definitionCard(s)
    if (c) defs.push(c)
    else rest.push(s)
  }
  const ranked = rest
    .map((s) => ({ s, w: (s.match(/\b(\d{2,}|[A-Z][a-z]+)\b/g)?.length ?? 0) + Math.min(s.length, 200) / 50 }))
    .sort((a, b) => b.w - a.w)
    .map((x) => x.s)
  const clozes: Card[] = []
  for (const s of ranked) {
    if (defs.length + clozes.length >= max) break
    const c = clozeCard(s)
    if (c) clozes.push(c)
  }
  const seen = new Set<string>()
  return [...defs, ...clozes].filter((c) => {
    const k = c.front.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  }).slice(0, max)
}

/** Multiple-choice questions from cards, using other cards' answers as distractors. */
export function quizFromCards(cards: Card[], rand: () => number = Math.random): QuizQuestion[] {
  const backs = [...new Set(cards.map((c) => c.back.trim()))]
  if (backs.length < 2) return []
  return cards.map((c) => {
    const distractors = shuffle(backs.filter((b) => b !== c.back.trim()), rand).slice(0, 3)
    const choices = shuffle([c.back.trim(), ...distractors], rand)
    return { id: uid(), prompt: c.front, choices, answer: choices.indexOf(c.back.trim()), cardId: c.id }
  })
}

export function guessTitle(text: string, fallback = 'New deck'): string {
  const first = text.split('\n').map((l) => l.trim()).find((l) => l.length > 3 && l.length < 70 && !/[.:]$/.test(l))
  return first ?? fallback
}
