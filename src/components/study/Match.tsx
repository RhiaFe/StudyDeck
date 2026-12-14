import { useEffect, useMemo, useState } from 'react'
import type { Deck } from '../../lib/types'
import { actions } from '../../lib/store'
import { shuffle } from '../../lib/id'
import { XP } from '../../lib/gamify'
import Done from './Done'
import { Empty } from '../ui'

interface Tile { key: string; pair: string; text: string }

export default function Match({ deck }: { deck: Deck }) {
  const [round, setRound] = useState(0)
  const tiles = useMemo<Tile[]>(() => {
    const pick = shuffle(deck.cards).slice(0, 6)
    return shuffle(pick.flatMap((c) => [
      { key: c.id + 'f', pair: c.id, text: c.front.replace(/^What (is|are) |\?$/g, '') },
      { key: c.id + 'b', pair: c.id, text: c.back },
    ]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, round])
  const [sel, setSel] = useState<Tile | null>(null)
  const [done, setDone] = useState<Set<string>>(new Set())
  const [wrong, setWrong] = useState<string | null>(null)
  const [start, setStart] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())
  const finished = tiles.length > 0 && done.size * 2 === tiles.length

  useEffect(() => {
    if (finished) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [finished])

  if (deck.cards.length < 2) return <Empty title="Speed match needs at least 2 cards." />
  const secs = ((now - start) / 1000).toFixed(1)
  if (finished) {
    return <Done deckId={deck.id} title={`Matched in ${secs}s`} lines={[`+${done.size * XP.correct} XP`]}
      onAgain={() => { setRound((r) => r + 1); setDone(new Set()); setSel(null); setStart(Date.now()); setNow(Date.now()) }} />
  }

  function tap(t: Tile) {
    if (done.has(t.pair)) return
    if (!sel || sel.key === t.key) return setSel(sel?.key === t.key ? null : t)
    if (sel.pair === t.pair) {
      const next = new Set(done).add(t.pair)
      setDone(next); setSel(null); actions.gainXp(XP.correct)
      if (next.size * 2 === tiles.length) setNow(Date.now())
    } else {
      setWrong(t.key); setSel(null); setStart((s) => s - 1000) // 1s penalty
      setTimeout(() => setWrong(null), 400)
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-center text-2xl font-bold tabular-nums text-slate-800">⏱ {secs}s</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((t) => {
          const isDone = done.has(t.pair)
          return (
            <button key={t.key} onClick={() => tap(t)} disabled={isDone}
              className={`min-h-24 rounded-2xl border-2 p-3 text-sm font-medium transition ${
                isDone ? 'invisible' : wrong === t.key ? 'border-rose-400 bg-rose-50' : sel?.key === t.key ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-500'}`}>
              {t.text}
            </button>
          )
        })}
      </div>
    </div>
  )
}
