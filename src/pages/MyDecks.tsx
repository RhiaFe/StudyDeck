import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import { colorFor, plural } from '../lib/id'
import { deckStats } from '../components/DeckCard'
import { dialogs } from '../components/dialogs'
import { Button } from '../components/ui'

export default function MyDecks() {
  const { decks, progress } = useStore((s) => s)
  const [q, setQ] = useState('')
  const list = decks.filter((d) => `${d.title} ${d.subject}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="mx-auto max-w-4xl space-y-6 pt-1">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl">My decks</h1>
        <Button onClick={() => dialogs.study()} className="!px-6 !py-3 !text-base">🎮 Study</Button>
      </div>
      {decks.length > 6 && (
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Filter my decks"
          className="w-full rounded-full border-2 border-slate-100 bg-white px-5 py-3 font-bold outline-none focus:border-brand-500" />
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        <button onClick={() => dialogs.add()} aria-label="New deck"
          className="flex min-h-36 items-center justify-center rounded-3xl border-2 border-slate-100 bg-white text-5xl font-light text-slate-700 transition hover:border-slate-300 sm:min-h-40">+</button>
        {list.map((d) => {
          const st = deckStats(d, progress)
          return (
            <Link key={d.id} to={`/deck/${d.id}`} className="group flex min-h-36 flex-col overflow-hidden rounded-3xl border-2 border-slate-100 bg-white transition hover:-translate-y-0.5 hover:border-slate-300 sm:min-h-40">
              <span className="h-12 shrink-0 sm:h-16" style={{ background: colorFor(d.id) }} />
              <span className="flex flex-1 flex-col p-3 sm:p-4">
                <span className="line-clamp-2 font-black sm:text-lg">{d.title}</span>
                <span className="mt-auto flex items-center justify-between pt-1 text-sm text-slate-500">
                  {plural(d.cards.length, 'card')}
                  <span title={`${st.mastery}% mastered${st.due ? ` · ${st.due} due` : ''}`} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100">
                    {st.mastery >= 80 ? '🌳' : st.mastery >= 30 ? '🌿' : '🌱'}
                  </span>
                </span>
              </span>
            </Link>
          )
        })}
      </div>
      {q && !list.length && <p className="text-center text-slate-500">No decks match “{q}”.</p>}
    </div>
  )
}
