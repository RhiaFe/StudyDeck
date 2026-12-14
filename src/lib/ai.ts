import { useEffect, useState } from 'react'
import type { Card, GeneratedSet, QuizQuestion } from './types'
import { config, hasSupabase } from './config'
import { generateCardsLocally, guessTitle, quizFromCards } from './generate'
import { uid } from './id'

export interface GenerateOptions {
  count: number
  difficulty: 'easy' | 'medium' | 'hard'
  language?: string
}

const MAX_CHARS = 120_000

type AiResult = {
  title: string
  cards: { front: string; back: string }[]
  quiz: { prompt: string; choices: string[]; answer: number; explanation?: string }[]
}

/** Thrown when an AI endpoint is not set up here, so the next option should be tried. */
class Unavailable extends Error {}

async function callAi(url: string, headers: Record<string, string>, body: unknown): Promise<AiResult> {
  let res: Response
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
  } catch {
    throw new Unavailable('unreachable')
  }
  // Static hosting answers /api/* with 404/405 or the HTML app shell; 501 means "no API key set".
  const isJson = res.headers.get('content-type')?.includes('application/json')
  if ([404, 405, 501].includes(res.status) || !isJson) throw new Unavailable(`status ${res.status}`)
  const data = (await res.json()) as AiResult & { error?: string }
  if (!res.ok) throw new Error(data.error ?? `AI service returned ${res.status}`)
  return data
}

let localAi: Promise<boolean> | null = null
/** Whether `npm run dev` / `npm run preview` has ANTHROPIC_API_KEY set (checked once). */
export function hasLocalAi(): Promise<boolean> {
  const check = localAi ?? fetch('/api/generate-cards')
    .then(async (r) => Boolean(r.ok && r.headers.get('content-type')?.includes('application/json') && (await r.json()).available))
    .catch(() => false)
  localAi = check
  return check
}

export type AiEngine = 'local' | 'supabase' | 'offline'
export const AI_LABEL: Record<AiEngine, string> = {
  local: 'AI: Claude', supabase: 'AI: Claude (Supabase)', offline: 'Offline generator',
}

/** Which generator will be tried first: the local key, the Supabase function, or offline. */
export function useAiEngine(): AiEngine {
  const [local, setLocal] = useState(false)
  useEffect(() => {
    let live = true
    void hasLocalAi().then((v) => { if (live) setLocal(v) })
    return () => { live = false }
  }, [])
  return local ? 'local' : hasSupabase ? 'supabase' : 'offline'
}

/**
 * Generates flashcards and a quiz. Tries, in order:
 * 1. the local dev server endpoint (ANTHROPIC_API_KEY in .env),
 * 2. the `generate-cards` Supabase Edge Function (for deployed sites),
 * 3. the offline rule-based generator.
 */
export async function generateStudySet(text: string, opts: GenerateOptions): Promise<GeneratedSet & { warning?: string }> {
  const input = text.trim()
  if (!input) throw new Error('Add some study material first.')
  const body = { text: input.slice(0, MAX_CHARS), ...opts }
  const endpoints: [string, Record<string, string>][] = []
  if (await hasLocalAi()) endpoints.push(['/api/generate-cards', {}])
  if (hasSupabase) {
    endpoints.push([`${config.supabaseUrl}/functions/v1/generate-cards`, { Authorization: `Bearer ${config.supabaseAnonKey}` }])
  }
  const topicOnly = input.length < 40 // only a topic: needs the AI, the offline generator has nothing to work from
  for (const [url, headers] of endpoints) {
    try {
      return toSet(await callAi(url, headers, body))
    } catch (e) {
      if (e instanceof Unavailable) continue
      if (topicOnly) throw new Error(`AI generation failed (${(e as Error).message}).`)
      return { ...localSet(input, opts), warning: `AI generation failed (${(e as Error).message}); used the offline generator instead.` }
    }
  }
  if (topicOnly) throw new Error('To make a deck from just a topic, add ANTHROPIC_API_KEY to .env (see README). Or paste a few sentences of notes.')
  return localSet(input, opts)
}

function toSet(data: AiResult): GeneratedSet {
  const cards: Card[] = data.cards.map((c) => ({ id: uid(), ...c }))
  const quiz: QuizQuestion[] = data.quiz
    .filter((q) => q.choices.length >= 2 && q.answer >= 0 && q.answer < q.choices.length)
    .map((q) => ({ id: uid(), ...q }))
  return { cards, quiz: quiz.length ? quiz : quizFromCards(cards), title: data.title, engine: 'ai' }
}

function localSet(text: string, opts: GenerateOptions): GeneratedSet {
  const cards = generateCardsLocally(text, opts.count)
  return { cards, quiz: quizFromCards(cards), title: guessTitle(text), engine: 'local' }
}
