import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { actions, useStore } from '../lib/store'
import { cloud, useCloud, type Group, type PublicDeck, type PublicProfile } from '../lib/cloud'
import { levelProgress, liveStreak, rankTitle } from '../lib/gamify'
import { colorFor, dayKey, plural } from '../lib/id'
import { masteryOf } from '../lib/srs'
import { appUrl } from '../lib/config'
import Avatar, { GEM } from '../components/Avatar'
import SignInPrompt from '../components/SignInPrompt'
import { dialogs } from '../components/dialogs'
import { DeckStripeCard, GroupsPromo, LeagueBanner, Leaderboard, PeopleShelf, useOpenPublicDeck } from '../components/social'
import { Button, Card, IconButton, SectionTitle, Shelf } from '../components/ui'

type Tab = 'feed' | 'stats' | 'decks' | 'school'

export default function Profile() {
  const { username } = useParams()
  const [params, setParams] = useSearchParams()
  const { session, me } = useCloud()
  const local = useStore((s) => s.profile)
  const [other, setOther] = useState<PublicProfile | null | undefined>(username ? undefined : null)
  const [counts, setCounts] = useState({ followers: 0, following: 0 })
  const [following, setFollowing] = useState(false)
  const [copied, setCopied] = useState(false)
  const tab = (params.get('tab') as Tab) || 'feed'
  const isMe = !username || username === me?.username

  useEffect(() => {
    if (!username || !cloud.enabled) return
    cloud.profileByUsername(username).then(setOther).catch(() => setOther(null))
  }, [username])
  const viewId = isMe ? me?.id : other?.id
  useEffect(() => {
    if (!viewId || !cloud.enabled) return
    cloud.followCounts(viewId).then(setCounts).catch(() => {})
    if (!isMe && session) cloud.followingIds().then((ids) => setFollowing(ids.includes(viewId))).catch(() => {})
  }, [viewId, isMe, session])

  if (username && !isMe && other === undefined) return <p className="py-10 text-slate-500">Loading profile…</p>
  if (username && !isMe && !other) return <p className="py-10 text-slate-500">No one with that username.</p>
  if (isMe && params.get('edit')) return <EditProfile onDone={() => setParams({})} />

  const p = isMe
    ? { name: local.name || 'Student', avatar: local.avatar, photo: local.avatarUrl, school: local.school, program: local.program, year: local.yearLevel, xp: local.xp, coins: local.coins, streak: liveStreak(local), best: local.bestStreak }
    : { name: other!.display_name || other!.username, avatar: other!.avatar, photo: other!.avatar_url, school: other!.school, program: other!.program, year: other!.year_level, xp: other!.xp, coins: other!.coins, streak: other!.streak, best: other!.best_streak }
  const line = [p.school, p.program, p.year].filter(Boolean).join(' · ')

  async function share() {
    const url = appUrl(me ? `/u/${isMe ? me.username : username}` : '/')
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard blocked */ }
  }
  async function toggleFollow() {
    if (!other) return
    if (following) { await cloud.unfollow(other.id); setCounts((c) => ({ ...c, followers: c.followers - 1 })) }
    else { await cloud.follow(other.id); setCounts((c) => ({ ...c, followers: c.followers + 1 })) }
    setFollowing(!following)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pt-1">
      <h1 className="text-3xl sm:text-4xl">{p.name}</h1>
      <div className="flex items-center gap-4 sm:gap-6">
        {isMe ? (
          <button onClick={() => dialogs.picture()} aria-label="Edit profile picture" className="group relative shrink-0">
            <Avatar value={p.avatar} photo={p.photo} size={112} shape="gem" className="max-sm:!h-24 max-sm:!w-24" />
            <span className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-slate-100 bg-white text-sm shadow group-hover:bg-slate-50">✏️</span>
          </button>
        ) : <Avatar value={p.avatar} photo={p.photo} size={112} shape="gem" className="max-sm:!h-24 max-sm:!w-24" />}
        <div className="min-w-0 space-y-1.5">
          {line ? <p className="font-bold text-slate-700">{line}</p>
            : isMe && <Link to="/profile?edit=1" className="font-bold text-brand-700 hover:underline">+ Add your school, program and year</Link>}
          <p className="font-black">{plural(counts.followers, 'follower')} · {counts.following} following</p>
          {isMe && !session && cloud.enabled && <Link to="/auth" className="text-sm font-bold text-brand-700 hover:underline">Sign in to sync your profile and follow classmates</Link>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {isMe ? (
          <Link to="/social?find=1"><Button>👤＋ Find friends</Button></Link>
        ) : session ? (
          <Button variant={following ? 'secondary' : 'primary'} onClick={toggleFollow}>{following ? 'Following ✓' : 'Follow'}</Button>
        ) : <Link to="/auth"><Button>Sign in to follow</Button></Link>}
        {isMe && <Link to="/profile?edit=1" aria-label="Edit profile" className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-slate-100 bg-white hover:bg-slate-50">✏️</Link>}
        <IconButton label="Share profile" onClick={share}>📤</IconButton>
        {copied && <span className="text-sm font-bold text-brand-700">Profile link copied</span>}
      </div>

      <div className="no-scrollbar flex gap-6 overflow-x-auto border-b-2 border-slate-100 sm:gap-8">
        {(['feed', 'stats', 'decks', 'school'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setParams(t === 'feed' ? {} : { tab: t })}
            className={`-mb-0.5 shrink-0 border-b-2 pb-3 text-lg font-black capitalize ${tab === t ? 'border-ink text-ink' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'feed' && <FeedTab isMe={isMe} />}
      {tab === 'stats' && <StatsTab p={p} isMe={isMe} />}
      {tab === 'decks' && <DecksTab isMe={isMe} ownerId={other?.id} />}
      {tab === 'school' && <SchoolTab school={p.school} isMe={isMe} />}
    </div>
  )
}

function InviteBanner() {
  const { me } = useCloud()
  const [msg, setMsg] = useState<string | null>(null)
  async function invite() {
    const url = appUrl(`/auth${me ? `?ref=${me.username}` : ''}`)
    const text = 'Study with me on StudyDeck! Turn notes into flashcards and quizzes.'
    if (navigator.share) { try { await navigator.share({ title: 'StudyDeck', text, url }); return } catch { /* cancelled */ } }
    try { await navigator.clipboard.writeText(url); setMsg('Invite link copied') } catch { setMsg(url) }
  }
  return (
    <div className="bg-hero relative overflow-hidden rounded-3xl p-6 text-center text-white">
      <span className="coin absolute -left-6 top-4 text-5xl opacity-90 sm:-left-3 sm:top-6 sm:text-7xl" />
      <span className="coin absolute left-28 top-2 hidden text-3xl sm:inline-block" />
      <span className="coin absolute right-20 top-3 hidden text-4xl sm:inline-block" />
      <span className="coin absolute -right-8 -top-4 text-6xl opacity-90 sm:-right-4 sm:top-10 sm:text-8xl" />
      <p className="relative text-lg font-black">Earn 100 free</p>
      <p className="relative text-5xl font-black tracking-tight">Coins</p>
      <p className="relative mt-1 font-bold text-white/90">Every time a friend joins with your invite!</p>
      <button onClick={invite} className="relative mt-5 w-full rounded-full bg-white py-3.5 text-lg font-black text-ink hover:bg-slate-50">👤＋ Invite friends</button>
      {msg && <p className="relative mt-2 break-all text-sm text-white/90">{msg}</p>}
    </div>
  )
}

function FeedTab({ isMe }: { isMe: boolean }) {
  const { session } = useCloud()
  const school = useStore((s) => s.profile.school)
  const nav = useNavigate()
  const openDeck = useOpenPublicDeck()
  const [friendsRank, setFriendsRank] = useState<number | null>(null)
  const [people, setPeople] = useState<PublicProfile[]>([])
  const [decks, setDecks] = useState<PublicDeck[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  useEffect(() => {
    if (!session || !isMe) return
    cloud.friendsLeaderboard().then((rows) => setFriendsRank(rows.findIndex((r) => r.id === session.user.id) + 1)).catch(() => {})
    cloud.suggestions(8).then(setPeople).catch(() => {})
    cloud.myGroups().then(setGroups).catch(() => {})
    cloud.publicDecks().then((all) => {
      const ours = all.filter((d) => school && d.profiles?.school?.toLowerCase() === school.toLowerCase())
      setDecks((ours.length ? ours : all).slice(0, 10))
    }).catch(() => {})
  }, [session, isMe, school])
  if (!isMe) return <p className="text-slate-500">See their decks and stats in the other tabs.</p>
  return (
    <div className="space-y-8">
      <section>
        <SectionTitle>Leaderboards</SectionTitle>
        <div className="divide-y-2 divide-slate-100 rounded-3xl border-2 border-slate-100 bg-white px-5">
          <Link to="/social#leaderboard" className="flex items-center gap-4 py-4">
            <span className="text-4xl">💖</span>
            <span className="flex-1"><span className="block text-lg font-black">My friends</span>
              <span className="text-slate-500">{session ? `#${friendsRank || 1} position` : 'Sign in to compete with friends'}</span></span>
            <span className="text-2xl text-slate-400">›</span>
          </Link>
          <Link to={school ? '/profile?tab=school' : '/profile?edit=1'} className="flex items-center gap-4 py-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-sky-100 to-indigo-200 text-2xl">🏫</span>
            <span className="flex-1 text-lg font-black">{school || 'Add your school'}</span>
            <span className="text-2xl text-slate-400">›</span>
          </Link>
        </div>
      </section>
      <section>
        <SectionTitle action={<Link to="/social?find=1">View all</Link>}>People you may know</SectionTitle>
        {!session ? <SignInPrompt what="find classmates" /> : <PeopleShelf people={people} />}
      </section>
      {decks.length > 0 && (
        <section>
          <SectionTitle action={<Link to="/public">View all</Link>}>{school ? 'Decks in your school' : 'Popular decks'}</SectionTitle>
          <Shelf>{decks.map((d) => <DeckStripeCard key={d.id} deck={d} onOpen={() => openDeck(d.id)} />)}</Shelf>
        </section>
      )}
      <section>
        <SectionTitle action={<Link to="/groups?new=1" aria-label="New study group" className="text-2xl">+</Link>}>Your study groups</SectionTitle>
        {groups.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.slice(0, 4).map((g) => (
              <Link key={g.id} to={`/groups/${g.id}`} className="flex items-center gap-3 rounded-3xl border-2 border-slate-100 bg-white p-3 hover:border-slate-300">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center text-xl" style={{ background: colorFor(g.id), clipPath: GEM }}>💬</span>
                <span className="min-w-0 flex-1 truncate font-black">{g.name}</span><span className="text-xl text-slate-400">›</span>
              </Link>
            ))}
          </div>
        ) : <GroupsPromo onCreate={() => nav(session ? '/groups?new=1' : '/auth')} />}
      </section>
      <InviteBanner />
    </div>
  )
}

function StatsTab({ p, isMe }: { p: { xp: number; coins: number; streak: number; best: number }; isMe: boolean }) {
  const { profile, decks, progress } = useStore((s) => s)
  const lp = levelProgress(p.xp)
  const known = Object.values(progress).filter((x) => masteryOf(x) === 'known').length
  const cardCount = decks.reduce((n, d) => n + d.cards.length, 0)
  const week = Array.from({ length: 7 }, (_, i) => {
    const t = Date.now() - (6 - i) * 86_400_000
    return { label: new Date(t).toLocaleDateString(undefined, { weekday: 'short' }), xp: profile.history[dayKey(t)] ?? 0 }
  })
  const max = Math.max(profile.dailyGoal, ...week.map((w) => w.xp))
  const badges = [
    { icon: '🔥', title: 'Best streak', value: plural(p.best, 'day') },
    { icon: '⚡', title: 'Current streak', value: plural(p.streak, 'day') },
    ...(isMe ? [
      { icon: '🎓', title: 'Cards', value: plural(cardCount, 'card') },
      { icon: '🧠', title: 'Mastered', value: plural(known, 'card') },
      { icon: '🗂️', title: 'Decks', value: plural(decks.length, 'deck') },
      { icon: '🎯', title: 'Daily goal', value: `${profile.dailyGoal} XP` },
    ] : []),
  ]
  return (
    <div className="space-y-6">
      <Card className="grid gap-4 !p-4 sm:grid-cols-2 sm:divide-x-2 sm:divide-slate-100">
        <div className="space-y-3 sm:pr-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-11 items-center justify-center bg-gradient-to-b from-sky-400 to-blue-600 text-lg font-black text-white" style={{ clipPath: 'polygon(0 0,100% 0,100% 72%,50% 100%,0 72%)' }}>{lp.level}</span>
            <span><span className="block text-lg font-black">{rankTitle(lp.level)}</span><span className="text-sm text-slate-500">Level {lp.level}</span></span>
          </div>
          <div className="relative h-11 overflow-hidden rounded-full bg-slate-100">
            <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-sky-300 to-blue-500 transition-all" style={{ width: `${lp.pct}%` }} />
            <span className="relative flex h-full items-center justify-center font-black">{p.xp.toLocaleString()} XP</span>
          </div>
          <p className="text-center text-xs text-slate-500">{lp.toNext} XP to level {lp.level + 1}</p>
        </div>
        {isMe ? (
          <div className="space-y-3 sm:pl-4">
            <div className="flex items-center gap-3">
              <span className="coin inline-block text-4xl" />
              <span><span className="block text-lg font-black">{p.coins.toLocaleString()}</span><span className="text-sm text-slate-500">Coins</span></span>
            </div>
            <button onClick={() => dialogs.picture()} className="h-11 w-full rounded-full border-2 border-slate-200 font-extrabold hover:bg-slate-50">🖼️ Change avatar</button>
            <p className="text-center text-xs text-slate-500">Earn coins with every XP and each friend you invite.</p>
          </div>
        ) : <div className="flex items-center gap-3 sm:pl-4"><span className="text-4xl">🔥</span><span><span className="block text-lg font-black">{plural(p.streak, 'day')}</span><span className="text-sm text-slate-500">Current streak</span></span></div>}
      </Card>
      {isMe && <LeagueBanner />}
      <section>
        <SectionTitle>Badges</SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {badges.map((b) => (
            <Card key={b.title} className="text-center"><p className="text-4xl">{b.icon}</p><p className="mt-2 font-black">{b.title}</p><p className="text-sm text-slate-500">{b.value}</p></Card>
          ))}
        </div>
      </section>
      {isMe && (
        <section>
          <SectionTitle>XP this week</SectionTitle>
          <Card>
            <div className="flex h-32 items-end gap-2 sm:gap-3">
              {week.map((w, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                  <div className="w-full rounded-t-lg bg-brand-500" style={{ height: `${(w.xp / max) * 100}px`, minHeight: w.xp ? 4 : 0 }} title={`${w.xp} XP`} />
                  <span className="text-xs text-slate-500">{w.label}</span>
                </div>
              ))}
            </div>
          </Card>
        </section>
      )}
    </div>
  )
}

function DecksTab({ isMe, ownerId }: { isMe: boolean; ownerId?: string }) {
  const decks = useStore((s) => s.decks)
  const [theirs, setTheirs] = useState<PublicDeck[]>([])
  const nav = useNavigate()
  const openDeck = useOpenPublicDeck()
  useEffect(() => { if (!isMe && ownerId) cloud.decksOf(ownerId).then(setTheirs).catch(() => {}) }, [isMe, ownerId])
  const list = isMe ? decks.map((d) => ({ id: d.id, title: d.title, count: d.cards.length, pub: d.isPublic })) : theirs.map((d) => ({ id: d.id, title: d.title, count: d.card_count, pub: true }))
  if (!list.length) return <p className="text-slate-500">No decks yet.</p>
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {list.map((d) => (
        <button key={d.id} onClick={() => (isMe ? nav(`/deck/${d.id}`) : openDeck(d.id))}
          className="flex min-h-32 flex-col overflow-hidden rounded-3xl border-2 border-slate-100 bg-white text-left hover:border-slate-300">
          <span className="h-10 shrink-0" style={{ background: colorFor(d.id) }} />
          <span className="p-3"><span className="line-clamp-2 block font-black">{d.title}</span><span className="text-sm text-slate-500">{plural(d.count, 'card')}{d.pub ? ' · public' : ''}</span></span>
        </button>
      ))}
    </div>
  )
}

function SchoolTab({ school, isMe }: { school: string; isMe: boolean }) {
  const { session } = useCloud()
  const [rows, setRows] = useState<PublicProfile[] | null>(null)
  useEffect(() => { if (session && school) cloud.schoolLeaderboard(school).then(setRows).catch(() => setRows([])) }, [session, school])
  if (!school) return isMe ? <Link to="/profile?edit=1" className="font-bold text-brand-700">Add your school to see its leaderboard →</Link> : <p className="text-slate-500">No school listed.</p>
  if (!session) return <SignInPrompt what={`see the ${school} leaderboard`} />
  return (
    <Leaderboard rows={rows} meId={session.user.id} header={
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-sky-100 to-indigo-200 text-3xl">🏫</span>
        <span><span className="block font-bold text-slate-600">{school}</span><span className="text-xl font-black">{rows ? `${rows.length} classmates on StudyDeck` : 'Loading…'}</span></span>
      </div>
    } />
  )
}

function EditProfile({ onDone }: { onDone: () => void }) {
  const p = useStore((s) => s.profile)
  const [f, setF] = useState({ name: p.name, school: p.school, program: p.program, yearLevel: p.yearLevel })
  const input = 'w-full rounded-2xl border-2 border-slate-100 bg-slate-50 px-4 py-3 font-bold outline-none focus:border-brand-500 focus:bg-white'
  return (
    <div className="mx-auto max-w-xl space-y-5 pt-1">
      <div className="relative flex items-center justify-center">
        <IconButton label="Back" onClick={onDone} className="absolute left-0">‹</IconButton>
        <h1 className="text-xl">Edit profile</h1>
      </div>
      <div className="flex flex-col items-center gap-3">
        <button onClick={() => dialogs.picture()} aria-label="Edit profile picture"><Avatar value={p.avatar} photo={p.avatarUrl} size={120} shape="gem" /></button>
        <Button variant="secondary" onClick={() => dialogs.picture()}>Edit picture</Button>
      </div>
      <Card className="space-y-4">
        <label className="block"><span className="mb-1 block font-black">Name</span><input className={input} maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="block"><span className="mb-1 block font-black">School</span><input className={input} maxLength={80} placeholder="e.g. NEMSU" value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} /></label>
        <label className="block"><span className="mb-1 block font-black">Program</span><input className={input} maxLength={80} placeholder="e.g. Information Technology" value={f.program} onChange={(e) => setF({ ...f, program: e.target.value })} /></label>
        <label className="block"><span className="mb-1 block font-black">Year level</span>
          <select className={input} value={f.yearLevel} onChange={(e) => setF({ ...f, yearLevel: e.target.value })}>
            {['', 'First year', 'Second year', 'Third year', 'Fourth year', 'Fifth year', 'Graduate', 'Senior high', 'Teacher'].map((y) => <option key={y} value={y}>{y || 'Choose…'}</option>)}
          </select>
        </label>
      </Card>
      <Button className="w-full !py-4 !text-base" onClick={() => { actions.updateProfile({ ...f, name: f.name.trim(), school: f.school.trim(), program: f.program.trim() }); onDone() }}>Save profile</Button>
    </div>
  )
}
