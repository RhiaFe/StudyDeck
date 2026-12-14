import type { Card } from './types'
import { uid } from './id'

/**
 * Parses term/definition lists exported from other flashcard tools.
 * Accepts tab, " - ", ",", ";" or ":" between term and definition, one card per line,
 * or a custom card separator (e.g. "\n\n" for multi-line cards).
 */
export function parseTermList(raw: string, termSep = 'auto', cardSep = '\n'): Card[] {
  const chunks = raw.split(cardSep === '\\n\\n' ? /\n\s*\n/ : cardSep === ';;' ? /;;/ : /\n/)
  const cards: Card[] = []
  for (const chunk of chunks) {
    const line = chunk.trim()
    if (!line) continue
    let parts: string[] | null = null
    const seps = termSep === 'auto' ? ['\t', ' - ', ' – ', ' — ', ': ', ';', ','] : [termSep === '\\t' ? '\t' : termSep]
    for (const sep of seps) {
      const i = line.indexOf(sep)
      if (i > 0 && i < line.length - sep.length) { parts = [line.slice(0, i), line.slice(i + sep.length)]; break }
    }
    if (!parts) continue
    const [front, back] = parts.map((p) => p.trim().replace(/^"|"$/g, ''))
    if (front && back) cards.push({ id: uid(), front, back })
  }
  return cards
}

export function cardsToTsv(cards: Card[]): string {
  return cards.map((c) => `${c.front.replace(/\s+/g, ' ')}\t${c.back.replace(/\s+/g, ' ')}`).join('\n')
}
