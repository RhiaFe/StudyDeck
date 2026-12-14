import type { Deck } from './types'

type SharedDeck = Pick<Deck, 'title' | 'description' | 'subject' | 'cards' | 'quiz'>

const toB64Url = (bytes: Uint8Array) => {
  let s = ''
  bytes.forEach((b) => (s += String.fromCharCode(b)))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64Url = (str: string) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await res.arrayBuffer())
}

/** Encodes a deck into a compact, URL-safe string (gzip + base64url). */
export async function encodeDeck(deck: SharedDeck): Promise<string> {
  const json = JSON.stringify({
    v: 1, t: deck.title, d: deck.description, s: deck.subject,
    c: deck.cards.map((c) => [c.front, c.back]),
    q: deck.quiz.map((q) => [q.prompt, q.choices, q.answer, q.explanation ?? '']),
  })
  return toB64Url(await pipe(new TextEncoder().encode(json), new CompressionStream('gzip')))
}

export async function decodeDeck(code: string): Promise<SharedDeck> {
  const json = new TextDecoder().decode(await pipe(fromB64Url(code), new DecompressionStream('gzip')))
  const o = JSON.parse(json)
  if (o.v !== 1 || !Array.isArray(o.c)) throw new Error('Not a StudyDeck share link')
  let n = 0
  const id = () => `s${n++}`
  return {
    title: String(o.t ?? 'Shared deck'), description: String(o.d ?? ''), subject: String(o.s ?? ''),
    cards: o.c.map(([front, back]: [string, string]) => ({ id: id(), front: String(front), back: String(back) })),
    quiz: (o.q ?? []).map(([prompt, choices, answer, explanation]: [string, string[], number, string]) => ({
      id: id(), prompt, choices, answer, explanation: explanation || undefined,
    })),
  }
}
