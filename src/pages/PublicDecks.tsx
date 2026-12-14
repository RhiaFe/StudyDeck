import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { SAMPLE_DECKS } from '../data/samples'
import { actions, useStore } from '../lib/store'
import { cloud, type PublicDeck } from '../lib/cloud'
import { DeckStripeCard, useOpenPublicDeck } from '../components/social'
import { Button, Card } from '../components/ui'

type Item = Pick<PublicDeck, 'id' | 'title' | 'subject' | 'card_count'> & { description?: string; profiles?: PublicDeck['profiles'] }

export default function PublicDecks() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { decks, profile } = useStore((s) => s)
  const open = useOpenPublicDeck()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [subject, setSubject] = useState('')
  const [mySchool, setMySchool] = useState(false)
  const [link, setLink] = useState('')
  const [results, setResults] = useState<PublicDeck[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!cloud.enabled) return
    const t = setTimeout(() => cloud.publicDecks(q).then(setResults).catch((e) => setError((e as Error).message)), 250)
    return () => clearTimeout(t)
  }, [q])

  const samples = SAMPLE_DECKS.map((d) => ({ id: d.id, title: d.title, subject: d.subject, card_count: d.cards.length, description: d.description }))
  const all = useMemo<Item[]>(() => [
    ...(results ?? []),
    ...samples.filter((d) => `${d.title} ${d.subject} ${d.description}`.toLowerCase().includes(q.toLowerCase())),
  ], [results, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const subjects = [...new Set(all.map((d) => d.subject).filter(Boolean))].sort()
  const shown = all.filter((d) => (!subject || d.subject === subject)
    && (!mySchool || d.profiles?.school?.toLowerCase() === profile.school.toLowerCase()))

  const openDeck = (id: string) => {
    const sample = SAMPLE_DECKS.find((s) => s.id === id)
    if (!sample) return void open(id)
    if (!decks.some((x) => x.id === id)) actions.saveDeck({ ...sample, createdAt: Date.now() })
    nav(`/deck/${id}`)
  }
  const chip = (active: boolean) => `flex items-center gap-1.5 rounded-full border-2 px-4 py-2 font-extrabold ${active ? 'border-ink bg-ink text-white' : 'border-slate-100 bg-white hover:bg-slate-50'}`

  return (
    <div className="mx-auto max-w-4xl space-y-5 pt-1">
      <h1 className="text-3xl sm:text-4xl">Public decks</h1>
      <label className="flex items-center gap-3 rounded-full border-2 border-slate-100 bg-white px-5 focus-within:border-brand-500">
        <span className="text-xl">🔍</span>
        <input value={q} onChange={(e) => { setQ(e.target.value); setParams(e.target.value ? { q: e.target.value } : {}) }} placeholder="Search StudyDeck flashcards"
          className="min-w-0 flex-1 bg-transparent py-3.5 text-lg font-bold outline-none" />
      </label>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" className={`${chip(!!subject)} appearance-none pr-4`}>
          <option value="">Subject ▾</option>
          {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {profile.school && cloud.enabled && (
          <button onClick={() => setMySchool(!mySchool)} className={chip(mySchool)}>🔥 Popular at {profile.school}</button>
        )}
        {(subject || mySchool) && <button onClick={() => { setSubject(''); setMySchool(false) }} className="px-2 font-bold text-slate-500">Clear</button>}
      </div>

      {error && <p className="text-rose-600">{error}</p>}
      {cloud.enabled && !results && !error && <p className="text-slate-500">Loading…</p>}
      <div className="space-y-3">
        {shown.map((d) => (
          <DeckStripeCard key={d.id} wide deck={d} onOpen={() => openDeck(d.id)}
            tags={d.profiles ? [] : [decks.some((x) => x.id === d.id) ? 'In my decks' : 'Starter deck']} />
        ))}
        {!shown.length && <p className="py-6 text-center text-slate-500">No decks found{q && ` for “${q}”`}.</p>}
      </div>

      <Card className="space-y-2">
        <p className="font-black">Open a shared deck link</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const h = link.split('#')[1]; if (h) nav(`/import#${h}`) }}>
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a StudyDeck share link"
            className="min-w-0 flex-1 rounded-full border-2 border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500" />
          <Button type="submit">Open</Button>
        </form>
      </Card>
    </div>
  )
}
