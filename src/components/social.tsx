import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cloud, type PublicDeck, type PublicProfile } from '../lib/cloud'
import { useStore } from '../lib/store'
import { colorFor, plural } from '../lib/id'
import { compact, weeklyLeague } from '../lib/gamify'
import Avatar from './Avatar'
import { Card, Shelf } from './ui'

const DISMISSED = 'studydeck:dismissed'
const loadDismissed = () => { try { return new Set<string>(JSON.parse(localStorage.getItem(DISMISSED) ?? '[]')) } catch { return new Set<string>() } }

/** "People you may know": horizontal cards with Follow and a dismiss ✕. */
export function PeopleShelf({ people, layout = 'shelf' }: { people: PublicProfile[]; layout?: 'shelf' | 'list' }) {
  const [followed, setFollowed] = useState<Set<string>>(new Set())
  const [hidden, setHidden] = useState(loadDismissed)
  const list = people.filter((p) => !hidden.has(p.id))
  const hide = (id: string) => {
    const next = new Set(hidden).add(id); setHidden(next)
    try { localStorage.setItem(DISMISSED, JSON.stringify([...next])) } catch { /* ignore */ }
  }
  const follow = async (id: string) => { await cloud.follow(id); setFollowed(new Set(followed).add(id)) }
  if (!list.length) return <p className="text-slate-500">No suggestions right now. Invite your classmates!</p>

  if (layout === 'list') return (
    <div className="space-y-1">
      {list.map((p) => (
        <div key={p.id} className="flex items-center gap-3 py-2">
          <Link to={`/u/${p.username}`}><Avatar value={p.avatar} photo={p.avatar_url} size={44} /></Link>
          <Link to={`/u/${p.username}`} className="min-w-0 flex-1">
            <span className="block truncate font-black">{p.display_name || p.username}</span>
            <span className="block truncate text-sm text-slate-500">{[p.year_level, p.school].filter(Boolean).join(' · ') || `@${p.username}`}</span>
          </Link>
          <FollowButton done={followed.has(p.id)} onClick={() => follow(p.id)} small />
        </div>
      ))}
    </div>
  )
  return (
    <Shelf>
      {list.map((p) => (
        <div key={p.id} className="relative w-56 shrink-0 snap-start rounded-3xl border-2 border-slate-100 bg-white p-4">
          <button onClick={() => hide(p.id)} aria-label={`Hide ${p.display_name || p.username}`} className="absolute right-3 top-3 text-lg text-slate-500 hover:text-ink">✕</button>
          <Link to={`/u/${p.username}`} className="flex items-center gap-2.5 pr-5">
            <Avatar value={p.avatar} photo={p.avatar_url} size={42} />
            <span className="min-w-0">
              <span className="block truncate font-black">{p.display_name || p.username}</span>
              <span className="block truncate text-sm text-slate-500">{p.year_level || p.school || `@${p.username}`}</span>
            </span>
          </Link>
          <FollowButton done={followed.has(p.id)} onClick={() => follow(p.id)} />
        </div>
      ))}
    </Shelf>
  )
}

function FollowButton({ done, onClick, small }: { done: boolean; onClick: () => void; small?: boolean }) {
  return (
    <button disabled={done} onClick={onClick}
      className={`${small ? 'px-5 py-2' : 'mt-4 w-full py-2.5'} rounded-full border-2 border-slate-200 font-extrabold transition hover:bg-slate-50 disabled:border-transparent disabled:bg-slate-100 disabled:text-slate-500`}>
      {done ? 'Following' : 'Follow'}
    </button>
  )
}

/** Ranked list with medals and XP pills; shows `initial` rows, then "N more". */
export function Leaderboard({ rows, meId, initial = 8, header }: { rows: PublicProfile[] | null; meId?: string; initial?: number; header?: React.ReactNode }) {
  const [all, setAll] = useState(false)
  const shown = rows ? (all ? rows : rows.slice(0, initial)) : []
  const meIndex = rows?.findIndex((r) => r.id === meId) ?? -1
  return (
    <Card className="!p-0 overflow-hidden">
      {header && <div className="p-5 pb-2">{header}</div>}
      {!rows ? <p className="p-5 text-slate-500">Loading…</p> : !rows.length ? <p className="p-5 text-slate-500">No one here yet.</p> : (
        <>
          <ol className="divide-y-2 divide-slate-100 px-5">
            {shown.map((r, i) => <Row key={r.id} r={r} i={i} me={r.id === meId} />)}
          </ol>
          {!all && meIndex >= initial && <ol className="bg-gradient-to-b from-emerald-50 to-white px-5"><Row r={rows[meIndex]} i={meIndex} me /></ol>}
          {rows.length > initial && (
            <div className="p-4 pt-2">
              <button onClick={() => setAll(!all)} className="w-full rounded-full border-2 border-slate-200 py-3 font-extrabold hover:bg-slate-50">
                {all ? 'Show less ▴' : `${rows.length - initial} more ▾`}
              </button>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function Row({ r, i, me }: { r: PublicProfile; i: number; me: boolean }) {
  return (
    <li className={`flex items-center gap-3 py-3 ${me ? 'font-black' : ''}`}>
      <span className="w-8 shrink-0 text-center text-xl font-black text-slate-500">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
      <Avatar value={r.avatar} photo={r.avatar_url} size={42} />
      <Link to={`/u/${r.username}`} className="min-w-0 flex-1 truncate text-[17px] font-extrabold hover:underline">{me ? 'You' : r.display_name || r.username}</Link>
      <span className="shrink-0 rounded-full bg-emerald-50 px-3.5 py-2 text-sm font-black text-emerald-700">{compact(r.xp)} XP</span>
    </li>
  )
}

/** Deck card with a colored stripe on the left (public decks, school decks). */
export function DeckStripeCard({ deck, onOpen, wide, tags }: {
  deck: Pick<PublicDeck, 'id' | 'title' | 'subject' | 'card_count' | 'profiles'>
  onOpen: () => void
  wide?: boolean
  tags?: string[]
}) {
  return (
    <button onClick={onOpen}
      className={`relative flex shrink-0 snap-start overflow-hidden rounded-3xl border-2 border-slate-100 bg-white text-left transition hover:border-slate-300 ${wide ? 'w-full' : 'w-72 sm:w-80'}`}>
      <span className="w-4 shrink-0" style={{ background: colorFor(deck.id) }} />
      <span className="min-w-0 flex-1 p-4 pl-5">
        <span className={`block font-black ${wide ? 'text-lg' : 'line-clamp-2 text-[17px]'}`}>{deck.title}</span>
        {deck.subject && <span className="block truncate text-slate-500">{deck.subject}</span>}
        <span className="block text-slate-500">{plural(deck.card_count, 'card')}</span>
        {!!tags?.length && <span className="mt-3 flex flex-wrap gap-2">{tags.map((t) => <span key={t} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-600">{t}</span>)}</span>}
        {deck.profiles && (
          <span className="mt-3 flex items-center gap-2 text-sm text-slate-600">
            <Avatar value={deck.profiles.avatar} photo={deck.profiles.avatar_url} size={26} />{deck.profiles.display_name || deck.profiles.username}
          </span>
        )}
      </span>
    </button>
  )
}

/** Opens a public deck: your own copy if you have it, otherwise copies it first. */
export function useOpenPublicDeck() {
  const nav = useNavigate()
  const decks = useStore((s) => s.decks)
  return async (id: string) => nav(`/deck/${decks.some((d) => d.id === id) ? id : await cloud.copyDeck(id)}`)
}

export function LeagueBanner() {
  const profile = useStore((s) => s.profile)
  const lg = weeklyLeague(profile)
  return (
    <Link to="/social#leaderboard" className="bg-hero flex items-center gap-4 rounded-3xl p-4 text-white transition hover:brightness-110 sm:p-5">
      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white/40 bg-white/15 text-4xl">{lg.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-xl font-black sm:text-2xl">{lg.name}</span>
        <span className="mt-1 inline-flex flex-wrap items-center gap-2 text-sm font-bold">
          <span className="rounded-full bg-white/20 px-2.5 py-1">⏱ {lg.left} left</span>
          <span className="text-white/85">{lg.xp} XP this week{lg.next ? ` · ${lg.next.min - lg.xp} to ${lg.next.name.split(' ')[0]}` : ''}</span>
        </span>
      </span>
      <span className="text-2xl">›</span>
    </Link>
  )
}

const FRIEND_FACES = ['🐨#0', '🦄#8', '🐵#4', '🐸#5', '🐼#0']
export function GroupsPromo({ onCreate }: { onCreate: () => void }) {
  return (
    <Card className="text-center">
      <div className="flex items-end justify-center -space-x-3 pt-2">
        {FRIEND_FACES.map((f, i) => (
          <Avatar key={f} value={f} size={i === 2 ? 76 : i % 2 ? 66 : 56} className={`ring-4 ring-white ${i === 0 || i === 4 ? 'opacity-60' : ''}`} />
        ))}
      </div>
      <p className="mt-3 text-lg font-black">Study with friends</p>
      <p className="text-slate-500">Learn and study together</p>
      <button onClick={onCreate} className="mt-4 w-full rounded-full bg-ink py-3.5 font-extrabold text-white hover:bg-black">Create group</button>
    </Card>
  )
}

/** Five slots: friends with an active streak, then "+" slots that lead to finding friends. */
export function FriendStreaks({ friends }: { friends: PublicProfile[] }) {
  const withStreak = friends.filter((f) => f.streak > 0).slice(0, 5)
  return (
    <Card className="grid grid-cols-5 gap-2 sm:gap-4">
      {Array.from({ length: 5 }, (_, i) => {
        const f = withStreak[i]
        return f ? (
          <Link key={f.id} to={`/u/${f.username}`} className="flex flex-col items-center gap-1 text-center">
            <Avatar value={f.avatar} photo={f.avatar_url} size={64} className="max-sm:!h-12 max-sm:!w-12" />
            <span className="text-sm font-black">🔥 {f.streak}</span>
          </Link>
        ) : (
          <Link key={i} to="/social?find=1" aria-label="Find friends" className="mx-auto flex aspect-square w-full max-w-[86px] items-center justify-center rounded-full bg-slate-100 text-3xl text-slate-500 hover:bg-slate-200">+</Link>
        )
      })}
    </Card>
  )
}
