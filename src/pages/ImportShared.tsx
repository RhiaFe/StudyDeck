import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { decodeDeck } from '../lib/share'
import { actions } from '../lib/store'
import { uid } from '../lib/id'
import { Button, Card, Empty } from '../components/ui'

type Shared = Awaited<ReturnType<typeof decodeDeck>>

export default function ImportShared() {
  const nav = useNavigate()
  const [deck, setDeck] = useState<Shared | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const code = location.hash.slice(1)
    if (!code) { setError('This link has no deck in it.'); return }
    decodeDeck(code).then(setDeck).catch(() => setError('This share link is damaged or incomplete.'))
  }, [])

  if (error) return <Empty title={error} />
  if (!deck) return <p className="text-slate-500">Opening shared deck…</p>

  function save() {
    const id = uid()
    const cards = deck!.cards.map((c) => ({ ...c, id: uid() }))
    actions.saveDeck({ ...deck!, id, cards, quiz: deck!.quiz.map((q) => ({ ...q, id: uid() })), source: { kind: 'shared' }, createdAt: Date.now(), updatedAt: Date.now() })
    nav(`/deck/${id}`)
  }

  return (
    <Card className="mx-auto max-w-2xl space-y-4">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Shared with you</p>
      <h1 className="text-3xl">{deck.title}</h1>
      {deck.description && <p className="text-slate-500">{deck.description}</p>}
      <ul className="max-h-80 divide-y divide-slate-100 overflow-auto rounded-2xl border-2 border-slate-200">
        {deck.cards.map((c) => <li key={c.id} className="grid grid-cols-2 gap-3 p-3 text-sm"><b>{c.front}</b><span>{c.back}</span></li>)}
      </ul>
      <Button className="w-full" onClick={save}>Add {deck.cards.length} cards to my decks</Button>
    </Card>
  )
}
