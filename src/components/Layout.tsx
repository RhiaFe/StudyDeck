import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Dialogs, dialogs } from './dialogs'
import { IconButton } from './ui'
import Logo from './Logo'
import Avatar from './Avatar'
import { useStore } from '../lib/store'
import { useCloud, cloud } from '../lib/cloud'
import { isDue } from '../lib/srs'
import { colorFor, dayKey } from '../lib/id'
import { liveStreak } from '../lib/gamify'

const NAV = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/social', label: 'Social', icon: '🎲' },
  { to: '/decks', label: 'My decks', icon: '🗂️' },
  { to: '/public', label: 'Public decks', icon: '🌍' },
  { to: '/groups', label: 'Study groups', icon: '💬' },
]

export default function Layout() {
  const { profile, decks } = useStore((s) => s)
  const loc = useLocation()
  const [search, setSearch] = useState(false)
  useEffect(() => setSearch(false), [loc.pathname])
  useEffect(() => dialogs.close(), [loc.pathname])
  const streak = liveStreak(profile)

  return (
    <div className="min-h-screen bg-[#f8f9fb]">
      {/* ───── sidebar (desktop) ───── */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r-2 border-slate-100 bg-white px-4 py-5 lg:flex">
        <Link to="/" className="mb-6 flex items-center gap-2 px-2 text-2xl font-black tracking-tight">
          <Logo size={34} /> StudyDeck
        </Link>
        <nav className="space-y-1">
          {NAV.map((n) => <SideLink key={n.to} to={n.to} icon={<span className="text-2xl">{n.icon}</span>} label={n.label} />)}
          <SideLink to="/profile" icon={<Avatar value={profile.avatar} photo={profile.avatarUrl} size={30} />} label="Profile" />
        </nav>
        <div className="mt-5 space-y-2.5">
          <button onClick={() => dialogs.study()} className="flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3 font-extrabold text-white hover:bg-black">
            🎮 Study
          </button>
          <button onClick={() => dialogs.add()} className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-slate-200 py-2.5 font-extrabold hover:bg-slate-50">
            ＋ Add
          </button>
        </div>
        <div className="mt-5 flex min-h-0 flex-1 flex-col border-t-2 border-slate-100 pt-4">
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-lg font-black">My decks</span>
            <button onClick={() => dialogs.add()} aria-label="New deck" className="text-2xl leading-none text-slate-500 hover:text-ink">+</button>
          </div>
          <div className="space-y-0.5 overflow-y-auto">
            {decks.map((d) => (
              <NavLink key={d.id} to={`/deck/${d.id}`}
                className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-[15px] font-bold ${isActive ? 'bg-slate-100 text-ink' : 'text-slate-600 hover:bg-slate-50'}`}>
                <span className="h-4 w-4 shrink-0 rounded" style={{ background: colorFor(d.id) }} />
                <span className="truncate">{d.title}</span>
              </NavLink>
            ))}
            {!decks.length && <p className="px-3 text-sm text-slate-500">No decks yet</p>}
          </div>
        </div>
      </aside>

      {/* ───── top bar ───── */}
      <header className="sticky top-0 z-20 bg-[#f8f9fb]/90 backdrop-blur lg:ml-72">
        <div className="flex items-center gap-2 px-4 py-3 lg:justify-end lg:px-8">
          <Link to="/" className="flex items-center gap-2 text-xl font-black lg:hidden"><Logo size={30} /><span className="hidden md:inline">StudyDeck</span></Link>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <IconButton label="Search" onClick={() => setSearch(true)} className="max-sm:hidden">🔍</IconButton>
            <Link to="/profile?tab=stats" title="Day streak" className={`${pill} ${streak ? '' : 'grayscale'}`}>🔥 <span>{streak}</span></Link>
            <Link to="/live" className={`${pill} max-md:hidden`}>🎮 StudyDeck Live</Link>
            <Link to="/profile?tab=stats" title="Coins" className={pill}>
              <span className="coin inline-block" /> {profile.coins.toLocaleString()}
            </Link>
            <Notifications />
            <AccountMenu />
          </div>
        </div>
      </header>

      <main className="px-4 pb-28 pt-2 lg:ml-72 lg:px-8 lg:pb-12">
        <div className="mx-auto max-w-5xl"><Outlet /></div>
      </main>

      {/* ───── bottom tabs (phones and tablets) ───── */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-end border-t-2 border-slate-100 bg-white px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden">
        <MobileTab {...NAV[0]} />
        <MobileTab {...NAV[2]} />
        <button onClick={() => dialogs.study()} className="mx-auto -mt-7 flex flex-col items-center gap-0.5 text-[11px] font-extrabold text-ink">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-2xl text-white shadow-lg ring-4 ring-white">🎮</span>Study
        </button>
        <MobileTab {...NAV[1]} />
        <NavLink to="/profile" className={({ isActive }) => `flex flex-col items-center gap-0.5 text-[11px] font-extrabold ${isActive ? 'text-ink' : 'text-slate-500'}`}>
          <Avatar value={profile.avatar} photo={profile.avatarUrl} size={28} />Profile
        </NavLink>
      </nav>

      {search && <SearchDialog onClose={() => setSearch(false)} />}
      <Dialogs />
    </div>
  )
}

const pill = 'flex h-10 items-center gap-1.5 rounded-full border-2 border-slate-100 bg-white px-3 font-extrabold hover:bg-slate-50 sm:h-11 sm:px-4'

function SideLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <NavLink to={to} end={to === '/'}
      className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[17px] font-extrabold transition ${isActive ? 'bg-slate-100 text-ink' : 'text-slate-600 hover:bg-slate-50'}`}>
      <span className="flex w-8 justify-center">{icon}</span>{label}
    </NavLink>
  )
}

function MobileTab({ to, label, icon }: { to: string; label: string; icon: string }) {
  return (
    <NavLink to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 text-[11px] font-extrabold ${isActive ? 'text-ink' : 'text-slate-500'}`}>
      <span className="text-2xl leading-7">{icon}</span>{label}
    </NavLink>
  )
}

function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close() }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open, close])
  return ref
}

function Notifications() {
  const { profile, decks, progress } = useStore((s) => s)
  const [open, setOpen] = useState(false)
  const ref = useClickAway(open, () => setOpen(false))
  const due = decks.reduce((n, d) => n + d.cards.filter((c) => isDue(progress[c.id])).length, 0)
  const today = profile.history[dayKey()] ?? 0
  const items: { icon: string; text: string; to: string }[] = []
  if (due) items.push({ icon: '🧠', text: `${due} cards are due for review`, to: '/study' })
  if (liveStreak(profile) > 0 && !profile.history[dayKey()]) items.push({ icon: '🔥', text: `Study today to keep your ${profile.streak}-day streak`, to: '/study' })
  if (today >= profile.dailyGoal) items.push({ icon: '🎯', text: 'Daily goal reached. Nice work!', to: '/profile?tab=stats' })
  if (!profile.school) items.push({ icon: '🏫', text: 'Add your school to join its leaderboard', to: '/profile?edit=1' })
  return (
    <div className="relative" ref={ref}>
      <IconButton label="Notifications" onClick={() => setOpen(!open)} className="relative">
        🔔{items.length > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500" />}
      </IconButton>
      {open && (
        <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-3xl border-2 border-slate-100 bg-white p-2 shadow-xl">
          <p className="px-3 py-2 font-black">Notifications</p>
          {items.length === 0 && <p className="px-3 pb-3 text-sm text-slate-500">You're all caught up.</p>}
          {items.map((it) => (
            <Link key={it.text} to={it.to} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm hover:bg-slate-50">
              <span className="text-xl">{it.icon}</span>{it.text}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function AccountMenu() {
  const profile = useStore((s) => s.profile)
  const { session } = useCloud()
  const [open, setOpen] = useState(false)
  const ref = useClickAway(open, () => setOpen(false))
  const nav = useNavigate()
  const go = (to: string) => { setOpen(false); nav(to) }
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1 rounded-full pr-1 hover:bg-slate-100" aria-label="Account menu" aria-expanded={open}>
        <Avatar value={profile.avatar} photo={profile.avatarUrl} size={40} /> <span className="text-slate-500">▾</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-3xl border-2 border-slate-100 bg-white shadow-xl">
          <div className="border-b-2 border-slate-100 px-4 py-3">
            <p className="font-black">{profile.name || 'Student'}</p>
            <p className="text-xs text-slate-500">{session ? `@${profile.username}` : 'Not signed in · saved on this device'}</p>
          </div>
          <MenuItem icon="👤" onClick={() => go('/profile')}>Profile</MenuItem>
          <MenuItem icon="🖼️" onClick={() => { setOpen(false); dialogs.picture() }}>Profile picture</MenuItem>
          <div className="lg:hidden">
            <MenuItem icon="🌍" onClick={() => go('/public')}>Public decks</MenuItem>
            <MenuItem icon="💬" onClick={() => go('/groups')}>Study groups</MenuItem>
            <MenuItem icon="🎮" onClick={() => go('/live')}>StudyDeck Live</MenuItem>
          </div>
          <MenuItem icon="⚙️" onClick={() => go('/settings')}>Settings</MenuItem>
          <MenuItem icon="❓" onClick={() => { setOpen(false); window.open('https://github.com/DaceraJerick/studydeck#readme', '_blank', 'noopener') }}>Help</MenuItem>
          {cloud.enabled && (session
            ? <MenuItem icon="🚪" onClick={() => { setOpen(false); void cloud.signOut() }}>Sign out</MenuItem>
            : <MenuItem icon="🔑" dark onClick={() => go('/auth')}>Sign in / Sign up</MenuItem>)}
        </div>
      )}
    </div>
  )
}

function MenuItem({ children, onClick, icon, dark }: { children: React.ReactNode; onClick: () => void; icon: string; dark?: boolean }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center justify-between border-b border-slate-100 px-4 py-3 text-left font-bold last:border-0 ${dark ? 'bg-ink text-white hover:bg-black' : 'hover:bg-slate-50'}`}>
      {children}<span className="text-lg">{icon}</span>
    </button>
  )
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const decks = useStore((s) => s.decks)
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const term = q.toLowerCase().trim()
  const hits = term ? decks.filter((d) => `${d.title} ${d.subject} ${d.cards.map((c) => c.front).join(' ')}`.toLowerCase().includes(term)).slice(0, 8) : []
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4 pt-24" onMouseDown={onClose}>
      <div className="w-full max-w-lg rounded-3xl bg-white p-3 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <form onSubmit={(e) => { e.preventDefault(); nav(`/public?q=${encodeURIComponent(q)}`) }}>
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && onClose()}
            placeholder="Search your decks, or press Enter to search public decks"
            className="w-full rounded-2xl bg-slate-50 px-4 py-3 font-bold outline-none" />
        </form>
        <div className="mt-2">
          {hits.map((d) => (
            <Link key={d.id} to={`/deck/${d.id}`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-slate-50">
              <span className="h-4 w-4 rounded" style={{ background: colorFor(d.id) }} />
              <span className="flex-1 font-bold">{d.title}</span><span className="text-sm text-slate-400">{d.cards.length} cards</span>
            </Link>
          ))}
          {term && !hits.length && <p className="px-3 py-2 text-sm text-slate-500">No matching decks. Press Enter to search public decks.</p>}
        </div>
      </div>
    </div>
  )
}
