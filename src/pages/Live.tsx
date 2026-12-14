import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { actions, useStore } from '../lib/store'
import { makeRoomCode, openRoom, scoreFor, type LiveMsg, type LivePlayer, type Transport } from '../lib/live'
import { quizFromCards } from '../lib/generate'
import { plural, shuffle, uid } from '../lib/id'
import { appUrl, hasSupabase } from '../lib/config'
import type { QuizQuestion } from '../lib/types'
import { Button, Card, Pill } from '../components/ui'

const QUESTION_MS = 20_000
const COLORS = ['bg-rose-500', 'bg-sky-500', 'bg-amber-500', 'bg-emerald-500']
const SHAPES = ['▲', '◆', '●', '■']
type StateMsg = Extract<LiveMsg, { t: 'state' }>

export default function Live() {
  const [params] = useSearchParams()
  const [role, setRole] = useState<'pick' | 'host' | 'player'>(params.get('deck') ? 'host' : 'pick')
  if (role === 'host') return <Host initialDeck={params.get('deck') ?? ''} onExit={() => setRole('pick')} />
  if (role === 'player') return <Player onExit={() => setRole('pick')} />
  return (
    <div className="mx-auto max-w-3xl space-y-6 pt-2">
      <div>
        <h1 className="text-3xl">StudyDeck Live 🎮</h1>
        <p className="text-slate-500">A real-time quiz game for classes and study groups. The host shows the questions; everyone answers on their own device.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <button onClick={() => setRole('player')} className="rounded-2xl bg-brand-600 p-8 text-left text-white shadow-sm hover:bg-brand-700">
          <p className="text-3xl">🙋</p><p className="mt-2 text-xl font-bold">Join a game</p><p className="text-brand-100">Enter the code on the host's screen.</p>
        </button>
        <button onClick={() => setRole('host')} className="rounded-2xl bg-amber-500 p-8 text-left text-white shadow-sm hover:bg-amber-600">
          <p className="text-3xl">📣</p><p className="mt-2 text-xl font-bold">Host a game</p><p className="text-amber-50">Pick one of your decks and share the code.</p>
        </button>
      </div>
      {!hasSupabase && (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
          Demo mode: without Supabase configured, Live works between tabs of this browser. Open a second tab to join. Add Supabase keys to play across devices.
        </p>
      )}
    </div>
  )
}

function Host({ initialDeck, onExit }: { initialDeck: string; onExit: () => void }) {
  const decks = useStore((s) => s.decks)
  const [deckId, setDeckId] = useState(initialDeck || decks[0]?.id || '')
  const [code, setCode] = useState<string | null>(null)
  const [view, setView] = useState<StateMsg | null>(null)
  const tr = useRef<Transport | null>(null)
  const st = useRef<StateMsg | null>(null)
  const questions = useRef<QuizQuestion[]>([])
  const answers = useRef<Map<string, number>>(new Map())

  const publish = (next: StateMsg) => { st.current = next; setView(next); tr.current?.send(next) }

  useEffect(() => () => tr.current?.close(), [])
  useEffect(() => {
    if (view?.phase !== 'question') return
    const t = setTimeout(reveal, Math.max(0, view.endsAt - Date.now()))
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.phase, view?.q])

  function openLobby() {
    const deck = decks.find((d) => d.id === deckId)
    if (!deck) return
    const qs = deck.quiz.length ? deck.quiz : quizFromCards(deck.cards)
    questions.current = shuffle(qs).slice(0, 10)
    const c = makeRoomCode()
    const t = openRoom(c)
    tr.current = t
    t.onMessage((m) => {
      const s = st.current
      if (!s) return
      if (m.t === 'join') {
        const exists = s.players.some((p) => p.pid === m.pid)
        publish({ ...s, players: exists ? s.players : [...s.players, { pid: m.pid, name: m.name.slice(0, 20), score: 0, lastGain: 0, answered: false }] })
      } else if (m.t === 'leave') {
        publish({ ...s, players: s.players.filter((p) => p.pid !== m.pid) })
      } else if (m.t === 'answer' && s.phase === 'question' && m.q === s.q && !answers.current.has(m.pid)) {
        const msLeft = s.endsAt - Date.now()
        if (msLeft < 0) return
        answers.current.set(m.pid, m.choice)
        const gain = scoreFor(m.choice === questions.current[s.q].answer, msLeft, QUESTION_MS)
        const players = s.players.map((p) => (p.pid === m.pid ? { ...p, answered: true, lastGain: gain } : p))
        publish({ ...s, players })
        if (players.length && players.every((p) => p.answered)) reveal()
      }
    })
    setCode(c)
    publish({ t: 'state', phase: 'lobby', deckTitle: deck.title, q: -1, total: questions.current.length, question: null, endsAt: 0, correct: null, players: [] })
  }

  function ask(q: number) {
    const s = st.current!
    answers.current = new Map()
    const qq = questions.current[q]
    publish({ ...s, phase: 'question', q, question: { prompt: qq.prompt, choices: qq.choices }, endsAt: Date.now() + QUESTION_MS, correct: null,
      players: s.players.map((p) => ({ ...p, answered: false, lastGain: 0 })) })
  }

  function reveal() {
    const s = st.current!
    if (s.phase !== 'question') return
    publish({ ...s, phase: 'reveal', correct: questions.current[s.q].answer, players: s.players.map((p) => ({ ...p, score: p.score + p.lastGain })) })
  }

  function next() {
    const s = st.current!
    if (s.q + 1 >= s.total) { publish({ ...s, phase: 'end' }); actions.gainXp(25) }
    else ask(s.q + 1)
  }

  if (!code || !view) {
    return (
      <Card className="mx-auto max-w-lg space-y-4">
        <h1 className="text-xl font-bold">Host a Live game</h1>
        {decks.length === 0 ? <p className="text-slate-500">Create a deck first.</p> : (
          <select value={deckId} onChange={(e) => setDeckId(e.target.value)} className="w-full rounded-2xl border-2 border-slate-200 px-3 py-2.5">
            {decks.map((d) => <option key={d.id} value={d.id}>{d.title} ({d.cards.length} cards)</option>)}
          </select>
        )}
        <div className="flex gap-2"><Button variant="ghost" onClick={onExit}>Back</Button><Button className="flex-1" disabled={!deckId} onClick={openLobby}>Open lobby</Button></div>
      </Card>
    )
  }

  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-5 text-white">
        <div><p className="text-sm text-slate-400">Join at <b>{appUrl('/live').replace(/^https?:\/\//, '')}</b> with code</p><p className="font-mono text-4xl font-bold tracking-widest text-amber-400">{code}</p></div>
        <div className="text-right"><p className="font-semibold">{view.deckTitle}</p><p className="text-sm text-slate-400">{plural(view.players.length, 'player')} · {tr.current?.kind === 'realtime' ? 'online' : 'this browser only'}</p></div>
      </div>

      {view.phase === 'lobby' && (
        <Card className="text-center">
          <p className="text-slate-500">Waiting for players…</p>
          <div className="my-6 flex flex-wrap justify-center gap-2">{view.players.map((p) => <Pill key={p.pid} tone="brand">{p.name}</Pill>)}</div>
          <Button disabled={!view.players.length} onClick={() => ask(0)}>Start game ({view.total} questions)</Button>
        </Card>
      )}

      {(view.phase === 'question' || view.phase === 'reveal') && view.question && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>Question {view.q + 1} / {view.total}</span>
            {view.phase === 'question' ? <Countdown endsAt={view.endsAt} /> : <span>{view.players.filter((p) => p.lastGain > 0).length} correct</span>}
            <span>{view.players.filter((p) => p.answered).length} answered</span>
          </div>
          <Card><h2 className="text-center text-2xl font-bold">{view.question.prompt}</h2></Card>
          <div className="grid gap-3 sm:grid-cols-2">
            {view.question.choices.map((c, k) => (
              <div key={k} className={`rounded-2xl p-5 text-lg font-semibold text-white ${COLORS[k]} ${view.phase === 'reveal' && k !== view.correct ? 'opacity-30' : ''}`}>
                {SHAPES[k]} {c}
              </div>
            ))}
          </div>
          {view.phase === 'reveal' ? <div className="flex justify-end"><Button onClick={next}>{view.q + 1 >= view.total ? 'Final results' : 'Next question →'}</Button></div>
            : <div className="flex justify-end"><Button variant="secondary" onClick={reveal}>Skip timer</Button></div>}
        </div>
      )}

      {(view.phase === 'reveal' || view.phase === 'end') && <Leaderboard players={ranked} final={view.phase === 'end'} />}
      {view.phase === 'end' && <div className="flex justify-center gap-2"><Button variant="secondary" onClick={() => { tr.current?.close(); setCode(null); setView(null) }}>New game</Button></div>}
    </div>
  )
}

function Countdown({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t) }, [])
  const s = Math.max(0, Math.ceil((endsAt - now) / 1000))
  return <span className={`text-2xl font-bold tabular-nums ${s <= 5 ? 'text-rose-600' : 'text-slate-800'}`}>{s}s</span>
}

function Leaderboard({ players, final }: { players: LivePlayer[]; final: boolean }) {
  return (
    <Card>
      <h3 className="mb-3 font-bold">{final ? '🏆 Final standings' : 'Leaderboard'}</h3>
      <ol className="space-y-2">
        {players.slice(0, 10).map((p, i) => (
          <li key={p.pid} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${i === 0 && final ? 'bg-amber-50' : 'bg-slate-50'}`}>
            <span className="w-6 font-bold text-slate-400">{final ? ['🥇', '🥈', '🥉'][i] ?? i + 1 : i + 1}</span>
            <span className="flex-1 font-medium">{p.name}</span>
            {!final && p.lastGain > 0 && <span className="text-sm font-semibold text-brand-600">+{p.lastGain}</span>}
            <span className="font-mono font-bold">{p.score}</span>
          </li>
        ))}
      </ol>
    </Card>
  )
}

/** XP (and the same in coins) a player earns when a Live game ends: 1 per 100 points, plus a podium bonus. */
function liveReward(score: number, rank: number) {
  return Math.round(score / 100) + (rank === 1 ? 30 : rank === 2 ? 20 : rank === 3 ? 10 : 0)
}

function Player({ onExit }: { onExit: () => void }) {
  const profileName = useStore((s) => s.profile.name)
  const [code, setCode] = useState('')
  const [name, setName] = useState(profileName)
  const [joined, setJoined] = useState(false)
  const [view, setView] = useState<StateMsg | null>(null)
  const [mine, setMine] = useState<{ q: number; choice: number } | null>(null)
  const pid = useRef(uid())
  const tr = useRef<Transport | null>(null)
  // Game code whose end-of-game reward was already given, so a repeated 'end' state can't pay twice.
  const rewardedFor = useRef<string | null>(null)
  const [earned, setEarned] = useState<number | null>(null)

  useEffect(() => () => { tr.current?.send({ t: 'leave', pid: pid.current }); tr.current?.close() }, [])
  useEffect(() => {
    if (!joined || view) return
    const t = setInterval(() => tr.current?.send({ t: 'join', pid: pid.current, name }), 1500)
    return () => clearInterval(t)
  }, [joined, view, name])

  function join(e: React.FormEvent) {
    e.preventDefault()
    if (code.trim().length < 4 || !name.trim()) return
    const room = code.trim()
    const t = openRoom(room)
    tr.current = t
    t.onMessage((m) => {
      if (m.t !== 'state') return
      setView(m)
      if (m.phase === 'end' && rewardedFor.current !== room) {
        const ranked = [...m.players].sort((a, b) => b.score - a.score)
        const rank = ranked.findIndex((p) => p.pid === pid.current) + 1
        if (rank === 0) return // not on the scoreboard: nothing to award
        rewardedFor.current = room
        const amount = liveReward(ranked[rank - 1].score, rank)
        if (amount > 0) actions.gainXp(amount)
        setEarned(amount)
      }
    })
    t.send({ t: 'join', pid: pid.current, name: name.trim() })
    setJoined(true)
  }

  if (!joined) {
    return (
      <Card className="mx-auto max-w-sm space-y-4">
        <h1 className="text-xl font-bold">Join a Live game</h1>
        <form onSubmit={join} className="space-y-3">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="GAME CODE" maxLength={5}
            className="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-center font-mono text-2xl tracking-widest outline-none focus:border-brand-500" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your nickname" maxLength={20}
            className="w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 outline-none focus:border-brand-500" />
          <div className="flex gap-2"><Button variant="ghost" type="button" onClick={onExit}>Back</Button><Button className="flex-1" type="submit">Join</Button></div>
        </form>
      </Card>
    )
  }
  if (!view) return <Card className="mx-auto max-w-sm text-center"><p className="text-slate-500">Connecting to {code}…</p><p className="mt-2 text-xs text-slate-400">Make sure the host's lobby is open.</p></Card>

  const me = view.players.find((p) => p.pid === pid.current)
  const rank = [...view.players].sort((a, b) => b.score - a.score).findIndex((p) => p.pid === pid.current) + 1
  const answered = mine?.q === view.q

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white">
        <span className="font-semibold">{me?.name ?? name}</span><span className="font-mono">{me?.score ?? 0} pts</span>
      </div>
      {view.phase === 'lobby' && <Card className="text-center"><p className="text-4xl">✅</p><p className="mt-2 font-semibold">You're in!</p><p className="text-slate-500">Waiting for the host to start…</p></Card>}
      {view.phase === 'question' && view.question && (
        answered ? <Card className="text-center"><p className="text-4xl">⏳</p><p className="mt-2 font-semibold">Answer locked in</p><Countdown endsAt={view.endsAt} /></Card> : (
          <>
            <p className="text-center font-semibold">{view.question.prompt}</p>
            <div className="grid grid-cols-2 gap-3">
              {view.question.choices.map((c, k) => (
                <button key={k} onClick={() => { setMine({ q: view.q, choice: k }); tr.current?.send({ t: 'answer', pid: pid.current, q: view.q, choice: k }) }}
                  className={`min-h-28 rounded-2xl p-3 text-sm font-semibold text-white shadow ${COLORS[k]} active:scale-95`}>
                  <span className="block text-2xl">{SHAPES[k]}</span>{c}
                </button>
              ))}
            </div>
          </>
        )
      )}
      {view.phase === 'reveal' && (
        <Card className="animate-pop text-center">
          {mine?.q === view.q && mine.choice === view.correct
            ? <><p className="text-5xl">🎯</p><p className="mt-2 text-xl font-bold text-brand-700">Correct! +{me?.lastGain}</p></>
            : <><p className="text-5xl">😅</p><p className="mt-2 text-xl font-bold text-rose-600">{mine?.q === view.q ? 'Incorrect' : 'Time\'s up'}</p><p className="text-slate-500">Answer: {view.question?.choices[view.correct ?? 0]}</p></>}
          <p className="mt-3 text-sm text-slate-500">You're #{rank} of {view.players.length}</p>
        </Card>
      )}
      {view.phase === 'end' && <Card className="text-center"><p className="text-5xl">{rank === 1 ? '🏆' : '🎉'}</p><p className="mt-2 text-xl font-bold">You finished #{rank}</p><p className="text-slate-500">{me?.score ?? 0} points</p>
        {earned !== null && <p className="mt-2 font-bold text-brand-700">+{earned} XP · +{earned} coins</p>}</Card>}
    </div>
  )
}
