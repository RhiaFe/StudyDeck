import { useMemo, useState } from 'react'
import type { Deck } from '../../lib/types'
import { actions, getState } from '../../lib/store'
import { isDue, type Grade } from '../../lib/srs'
import { XP } from '../../lib/gamify'
import { Button, Progress } from '../ui'
import FlipCard from './FlipCard'
import Done from './Done'

const GRADES: { g: Grade; label: string; cls: string; key: string }[] = [
  { g: 'again', label: 'Again', cls: 'bg-rose-500 hover:bg-rose-600', key: '1' },
  { g: 'hard', label: 'Hard', cls: 'bg-orange-500 hover:bg-orange-600', key: '2' },
  { g: 'good', label: 'Good', cls: 'bg-brand-600 hover:bg-brand-700', key: '3' },
  { g: 'easy', label: 'Easy', cls: 'bg-sky-500 hover:bg-sky-600', key: '4' },
]

export default function Review({ deck }: { deck: Deck }) {
  const [round, setRound] = useState(0)
  const queue = useMemo(() => {
    const p = getState().progress
    const due = deck.cards.filter((c) => isDue(p[c.id]))
    return (due.length ? due : deck.cards).slice(0, 20)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, round])
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [again, setAgain] = useState<string[]>([])
  const [xp, setXp] = useState(0)

  const order = [...queue.map((c) => c.id), ...again]
  const card = deck.cards.find((c) => c.id === order[i])

  function grade(g: Grade) {
    if (!card) return
    const gain = g === 'again' ? XP.wrong : XP.review
    actions.grade(deck.id, card.id, g, gain)
    setXp((x) => x + gain)
    if (g === 'again' && again.filter((id) => id === card.id).length < 2) setAgain((a) => [...a, card.id])
    setFlipped(false)
    setI((n) => n + 1)
  }

  if (!card) {
    return <Done deckId={deck.id} title="Review complete" lines={[`${queue.length} cards reviewed`, `+${xp} XP`]}
      onAgain={() => { setI(0); setAgain([]); setXp(0); setRound((r) => r + 1) }} />
  }
  return (
    <div className="space-y-4" onKeyDown={(e) => {
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f) }
      const gr = GRADES.find((x) => x.key === e.key); if (gr && flipped) grade(gr.g)
    }} tabIndex={0}>
      <div className="flex items-center gap-3 text-sm text-slate-500">
        <Progress value={(i / order.length) * 100} />
        <span className="whitespace-nowrap">{i + 1} / {order.length}</span>
      </div>
      <FlipCard front={card.front} back={card.back} flipped={flipped} onFlip={() => setFlipped(!flipped)} />
      {flipped ? (
        <div className="grid grid-cols-4 gap-2">
          {GRADES.map((x) => (
            <button key={x.g} onClick={() => grade(x.g)} className={`rounded-xl py-3 text-sm font-semibold text-white ${x.cls}`}>
              {x.label}<span className="block text-xs opacity-70">{x.key}</span>
            </button>
          ))}
        </div>
      ) : (
        <Button className="w-full py-3" onClick={() => setFlipped(true)}>Show answer (space)</Button>
      )}
    </div>
  )
}
