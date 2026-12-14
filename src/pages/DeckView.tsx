import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { actions, useStore } from '../lib/store'
import { masteryOf } from '../lib/srs'
import { encodeDeck } from '../lib/share'
import { appUrl } from '../lib/config'
import { cardsToTsv } from '../lib/importers'
import { deckStats } from '../components/DeckCard'
import { Button, Card, Empty, Pill, Progress } from '../components/ui'
import { cloud, useCloud } from '../lib/cloud'
import { colorFor } from '../lib/id'

const MODES = [
  { mode: 'review', icon: '🧠', title: 'Smart review', text: 'Spaced repetition: cards come back right before you forget them.' },
  { mode: 'flashcards', icon: '🃏', title: 'Flashcards', text: 'Flip through every card at your own pace.' },
  { mode: 'quiz', icon: '❤️', title: 'Quiz challenge', text: 'Multiple choice with 3 lives. How far can you go?' },
  { mode: 'match', icon: '⚡', title: 'Speed match', text: 'Pair terms with definitions against the clock.' },
]

export default function DeckView() {
  const { id } = useParams()
  const nav = useNavigate()
  const deck = useStore((s) => s.decks.find((d) => d.id === id))
  const progress = useStore((s) => s.progress)
  const [shareMsg, setShareMsg] = useState<string | null>(null)
  const { session } = useCloud()

  if (!deck) return <Empty title="Deck not found"><Link to="/" className="text-brand-700">Go home</Link></Empty>
  const st = deckStats(deck, progress)

  async function share() {
    const url = appUrl(`/import#${await encodeDeck(deck!)}`)
    try { await navigator.clipboard.writeText(url); setShareMsg('Share link copied. Anyone who opens it gets a copy of this deck.') }
    catch { setShareMsg(url) }
  }

  function download() {
    const blob = new Blob([cardsToTsv(deck!.cards)], { type: 'text/tab-separated-values' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `${deck!.title}.tsv`; a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="space-y-6 pt-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            {deck.subject && <Pill tone="brand">{deck.subject}</Pill>}
            <Pill>{deck.source.kind}</Pill>
          </div>
          <h1 className="mt-2 flex items-center gap-3 text-3xl"><span className="h-6 w-6 rounded-lg" style={{ background: colorFor(deck.id) }} />{deck.title}</h1>
          {deck.description && <p className="text-slate-500">{deck.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {session && (deck.ownerId ?? session.user.id) === session.user.id && /^[0-9a-f-]{36}$/i.test(deck.id) && (
            <Button variant={deck.isPublic ? 'accent' : 'secondary'} onClick={() => void cloud.setPublic(deck, !deck.isPublic)}>
              {deck.isPublic ? '🌍 Public' : '🔒 Private'}
            </Button>
          )}
          <Button variant="secondary" onClick={share}>🔗 Share</Button>
          <Button variant="secondary" onClick={download}>⬇️ Export</Button>
          <Link to={`/deck/${deck.id}/edit`}><Button variant="secondary">✏️ Edit</Button></Link>
          <Button variant="danger" onClick={() => { if (confirm(`Delete "${deck.title}"?`)) { actions.deleteDeck(deck.id); nav('/') } }}>Delete</Button>
        </div>
      </div>
      {shareMsg && <p className="break-all rounded-lg bg-brand-50 p-3 text-sm text-brand-900">{shareMsg}</p>}

      <Card>
        <div className="flex flex-wrap gap-6 text-sm">
          <div><p className="text-slate-500">Mastery</p><p className="text-2xl font-bold">{st.mastery}%</p></div>
          <div><p className="text-slate-500">Known</p><p className="text-2xl font-bold text-brand-700">{st.known}</p></div>
          <div><p className="text-slate-500">Learning</p><p className="text-2xl font-bold text-amber-600">{st.learning}</p></div>
          <div><p className="text-slate-500">Due now</p><p className="text-2xl font-bold">{st.due}</p></div>
        </div>
        <Progress value={st.mastery} className="mt-4" />
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((m) => (
          <Link key={m.mode} to={`/study/${deck.id}/${m.mode}`} className="rounded-3xl border-2 border-slate-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-slate-300">
            <div className="text-3xl">{m.icon}</div>
            <h3 className="mt-2 font-semibold">{m.title}</h3>
            <p className="mt-1 text-sm text-slate-500">{m.text}</p>
          </Link>
        ))}
      </div>
      <Link to={`/live?deck=${deck.id}`} className="bg-hero block rounded-3xl p-5 text-white hover:opacity-95">
        <p className="text-lg font-bold">🎮 Host a Live session with this deck</p>
        <p className="text-sm text-white/90">Classmates join with a code and race to answer. Live leaderboard included.</p>
      </Link>

      <section>
        <h2 className="mb-3 text-lg font-bold">Cards ({deck.cards.length})</h2>
        <div className="divide-y-2 divide-slate-100 rounded-3xl border-2 border-slate-100 bg-white">
          {deck.cards.map((c) => {
            const m = masteryOf(progress[c.id])
            return (
              <div key={c.id} className="grid gap-2 p-4 sm:grid-cols-[1fr_1fr_auto]">
                <p className="font-medium text-slate-800">{c.front}</p>
                <p className="text-slate-600">{c.back}</p>
                <Pill tone={m === 'known' ? 'brand' : m === 'learning' ? 'amber' : 'slate'}>{m}</Pill>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
