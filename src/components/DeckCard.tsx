import { Link } from 'react-router-dom'
import type { CardProgress, Deck } from '../lib/types'
import { useStore } from '../lib/store'
import { isDue, masteryOf } from '../lib/srs'
import { Pill, Progress } from './ui'
import { colorFor } from '../lib/id'

export function deckStats(deck: Deck, progress: Record<string, CardProgress>) {
  let known = 0, learning = 0, due = 0
  for (const c of deck.cards) {
    const p = progress[c.id]
    const m = masteryOf(p)
    if (m === 'known') known++
    else if (m === 'learning') learning++
    if (isDue(p)) due++
  }
  const total = deck.cards.length || 1
  return { known, learning, due, mastery: Math.round(((known + learning * 0.5) / total) * 100) }
}

export default function DeckCard({ deck }: { deck: Deck }) {
  const progress = useStore((s) => s.progress)
  const st = deckStats(deck, progress)
  return (
    <Link to={`/deck/${deck.id}`} className="group block rounded-3xl border-2 border-slate-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-slate-300">
      <div className="flex items-start justify-between gap-2">
        <h3 className="flex items-center gap-2 font-black"><span className="h-4 w-4 shrink-0 rounded" style={{ background: colorFor(deck.id) }} />{deck.title}</h3>
        {st.due > 0 && <Pill tone="amber">{st.due} due</Pill>}
      </div>
      {deck.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{deck.description}</p>}
      <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
        {deck.subject && <Pill tone="brand">{deck.subject}</Pill>}
        <span>{deck.cards.length} cards</span>
        <span className="ml-auto font-semibold text-slate-700">{st.mastery}%</span>
      </div>
      <Progress value={st.mastery} className="mt-2" color="bg-brand-600" />
    </Link>
  )
}
