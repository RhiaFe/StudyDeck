import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { actions, useStore } from '../lib/store'
import { cloud, useCloud } from '../lib/cloud'
import { levelProgress, liveStreak } from '../lib/gamify'
import { colorFor, dayKey, plural } from '../lib/id'
import { isDue } from '../lib/srs'
import { deckStats } from '../components/DeckCard'
import { dialogs } from '../components/dialogs'
import { GEM } from '../components/Avatar'
import Mascot from '../components/Mascot'
import { Card, Progress, SectionTitle } from '../components/ui'

export default function Home() {
  const { profile, decks, progress } = useStore((s) => s)
  const [name, setName] = useState('')
  const [topic, setTopic] = useState('')
  const [more, setMore] = useState(false)
  const nav = useNavigate()

  if (!profile.name) {
    return (
      <div className="flex flex-col items-center gap-6 py-6 text-center sm:py-12">
        <Mascot size={170} />
        <div>
          <h1 className="text-3xl sm:text-4xl">Welcome to StudyDeck 👋</h1>
          <p className="mx-auto mt-2 max-w-md text-slate-600">Turn notes, PDFs, slides and videos into flashcards and quizzes, then study solo or live with classmates.</p>
        </div>
        <form className="flex w-full max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) actions.setName(name.trim()) }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="What should we call you?"
            className="min-w-0 flex-1 rounded-full border-2 border-slate-200 bg-white px-5 py-3 font-bold outline-none focus:border-brand-500" />
          <button type="submit" className="rounded-full bg-ink px-6 font-black text-white">Start</button>
        </form>
      </div>
    )
  }

  const go = (to: string) => nav(to)
  const submit = () => { const t = topic.trim(); if (t) go(`/create?kind=notes&go=1&text=${encodeURIComponent(t)}`) }
  const recent = [...decks].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3)

  return (
    <div className="mx-auto max-w-4xl space-y-8 pt-1">
      <h1 className="text-3xl sm:text-4xl">Home</h1>

      <div className="flex items-center justify-center gap-3 sm:gap-6">
        <Mascot size={150} />
        <p className="leading-none">
          <span className="block text-lg font-black text-slate-700 sm:text-xl">What shall we</span>
          <span className="block text-5xl font-black tracking-tight text-slate-800 sm:text-6xl">Study?</span>
        </p>
      </div>

      <div className="space-y-3">
        <form className="flex gap-2 sm:gap-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <button type="button" onClick={() => dialogs.add()} aria-label="Add" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-slate-100 bg-white text-3xl hover:bg-slate-50">+</button>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="I want to study…"
            className="min-w-0 flex-1 rounded-full border-2 border-slate-100 bg-white px-6 text-lg font-bold outline-none focus:border-brand-500" />
        </form>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          <SourceButton icon="⬆️" label="File" onClick={() => go('/create?kind=pdf')} />
          <SourceButton icon="📋" label="Paste" onClick={() => go('/create?kind=notes')} />
          <SourceButton icon="▶️" label="YouTube" onClick={() => go('/create?kind=youtube')} />
          <div className="relative">
            <SourceButton icon={more ? '▴' : '▾'} label="More" onClick={() => setMore(!more)} />
            {more && (
              <div className="absolute right-0 z-10 mt-2 w-56 overflow-hidden rounded-3xl border-2 border-slate-100 bg-white shadow-xl">
                {[['📊', 'PowerPoint', '/create?kind=pptx'], ['📥', 'Import a list', '/create?kind=import'], ['✍️', 'Type cards', '/create?kind=manual'], ['🌍', 'Public decks', '/public']].map(([i, l, to]) => (
                  <button key={to} onClick={() => go(to)} className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left font-bold last:border-0 hover:bg-slate-50"><span>{i}</span>{l}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {recent.length > 0 && (
        <section>
          <SectionTitle>Jump back in</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((d) => {
              const st = deckStats(d, progress)
              const due = d.cards.filter((c) => isDue(progress[c.id])).length
              return (
                <button key={d.id} onClick={() => dialogs.study(d.id)} className="rounded-3xl border-2 border-slate-100 bg-white p-4 text-left transition hover:border-slate-300">
                  <span className="flex items-center gap-3">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center text-2xl text-white" style={{ background: colorFor(d.id), clipPath: GEM }}>{st.mastery >= 80 ? '🌳' : st.mastery >= 30 ? '🌿' : '🌱'}</span>
                    <span className="min-w-0"><span className="block truncate text-lg font-black">{d.title}</span><span className="text-sm text-slate-500">{st.mastery}% mastered</span></span>
                  </span>
                  <span className="mt-3 flex items-center gap-2 border-t-2 border-slate-100 pt-3 text-slate-600">
                    <span className="h-5 w-5 shrink-0 rounded-md" style={{ background: colorFor(d.id) }} />
                    {due ? `${plural(due, 'card')} due · Memorize` : 'Quiz challenge'}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      <SchoolCard />
      <ProgressStrip />
    </div>
  )
}

function SourceButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full border-2 border-slate-100 bg-white text-lg font-extrabold hover:bg-slate-50">
      <span className="text-xl">{icon}</span>{label}
    </button>
  )
}

function SchoolCard() {
  const school = useStore((s) => s.profile.school)
  const { session } = useCloud()
  const [info, setInfo] = useState<{ rank: number; total: number } | null>(null)
  const asked = useRef('')
  useEffect(() => {
    if (!session || !school || asked.current === school) return
    asked.current = school
    cloud.schoolLeaderboard(school).then((rows) => setInfo({ rank: rows.findIndex((r) => r.id === session.user.id) + 1, total: rows.length })).catch(() => {})
  }, [session, school])
  return (
    <section>
      <SectionTitle>{school ? `${school} leaderboard` : 'School leaderboard'}</SectionTitle>
      <Link to={school ? (session ? '/profile?tab=school' : '/auth') : '/profile?edit=1'} className="flex items-center gap-4 rounded-3xl border-2 border-slate-100 bg-white p-5 hover:border-slate-300">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-100 to-indigo-200 text-3xl">🏫</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-black">{school || 'Add your school'}</span>
          <span className="text-slate-500">{!school ? 'Compete with your classmates' : !session ? 'Sign in to see your rank' : info?.rank ? `#${info.rank} position` : 'Loading…'}</span>
        </span>
        {info && <span className="text-right"><span className="block text-2xl font-black">{info.total}</span><span className="text-xs text-slate-500">{info.total === 1 ? 'classmate' : 'classmates'}</span></span>}
        {!info && <span className="text-2xl text-slate-400">›</span>}
      </Link>
    </section>
  )
}

function ProgressStrip() {
  const profile = useStore((s) => s.profile)
  const lp = levelProgress(profile.xp)
  const today = profile.history[dayKey()] ?? 0
  return (
    <section>
      <SectionTitle action={<Link to="/profile?tab=stats">See stats</Link>}>Today</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card><p className="text-sm text-slate-500">Daily goal</p><p className="mt-1 text-2xl font-black">{today} <span className="text-base text-slate-400">/ {profile.dailyGoal} XP</span></p><Progress value={(today / profile.dailyGoal) * 100} color="bg-amber-500" className="mt-3" /></Card>
        <Card><p className="text-sm text-slate-500">Streak</p><p className="mt-1 text-2xl font-black">🔥 {plural(liveStreak(profile), 'day')}</p><p className="mt-2 text-xs text-slate-500">Best: {plural(profile.bestStreak, 'day')}</p></Card>
        <Card><p className="text-sm text-slate-500">Level {lp.level}</p><p className="mt-1 text-2xl font-black">{profile.xp} XP</p><Progress value={lp.pct} className="mt-3" /></Card>
      </div>
    </section>
  )
}
