/**
 * StudyDeck Live: a host-authoritative multiplayer quiz.
 * Transport is Supabase Realtime broadcast when configured (works across devices),
 * otherwise BroadcastChannel (works across tabs of the same browser, for demos).
 */
import type { RealtimeChannel } from '@supabase/supabase-js'
import { hasSupabase } from './config'
import { getClient } from './supabase'

export interface LiveQuestion { prompt: string; choices: string[] }
export interface LivePlayer { pid: string; name: string; score: number; lastGain: number; answered: boolean }

export type LiveMsg =
  | { t: 'join'; pid: string; name: string }
  | { t: 'answer'; pid: string; q: number; choice: number }
  | { t: 'leave'; pid: string }
  | {
      t: 'state'
      phase: 'lobby' | 'question' | 'reveal' | 'end'
      deckTitle: string
      q: number
      total: number
      question: LiveQuestion | null
      endsAt: number
      correct: number | null
      players: LivePlayer[]
    }

export interface Transport {
  send(msg: LiveMsg): void
  onMessage(cb: (msg: LiveMsg) => void): void
  close(): void
  kind: 'realtime' | 'local'
}

export function openRoom(code: string): Transport {
  const name = `studydeck-live-${code.toUpperCase()}`
  const handlers: ((m: LiveMsg) => void)[] = []
  if (hasSupabase) {
    const client = getClient()!
    const queue: LiveMsg[] = []
    let ch: RealtimeChannel | null = null
    let ready = false
    let closed = false
    client.then((c) => {
      if (closed) return
      ch = c.channel(name, { config: { broadcast: { self: false } } })
      ch.on('broadcast', { event: 'msg' }, ({ payload }) => handlers.forEach((h) => h(payload as LiveMsg)))
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          ready = true
          queue.splice(0).forEach((m) => ch!.send({ type: 'broadcast', event: 'msg', payload: m }))
        }
      })
    })
    return {
      kind: 'realtime',
      send: (m) => { if (ready && ch) ch.send({ type: 'broadcast', event: 'msg', payload: m }); else queue.push(m) },
      onMessage: (cb) => handlers.push(cb),
      close: () => { closed = true; if (ch) client.then((c) => c.removeChannel(ch!)) },
    }
  }
  const bc = new BroadcastChannel(name)
  bc.onmessage = (e) => handlers.forEach((h) => h(e.data as LiveMsg))
  return { kind: 'local', send: (m) => bc.postMessage(m), onMessage: (cb) => handlers.push(cb), close: () => bc.close() }
}

export const makeRoomCode = () =>
  Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')

/** Points for a correct answer: 500 base + up to 500 for speed. */
export const scoreFor = (correct: boolean, msLeft: number, msTotal: number) =>
  correct ? 500 + Math.round(500 * Math.max(0, Math.min(1, msLeft / msTotal))) : 0
