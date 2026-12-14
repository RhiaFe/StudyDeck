import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { cloud, useCloud, type Activity, type Group, type PublicDeck, type PublicProfile } from '../lib/cloud'
import { useStore } from '../lib/store'
import { colorFor } from '../lib/id'
import Avatar, { GEM } from '../components/Avatar'
import SignInPrompt from '../components/SignInPrompt'
import { DeckStripeCard, FriendStreaks, GroupsPromo, LeagueBanner, Leaderboard, PeopleShelf, useOpenPublicDeck } from '../components/social'
import { Card, SectionTitle, Shelf } from '../components/ui'

function describe(a: Activity) {
  switch (a.kind) {
    case 'deck_published': return <>published <b>{a.data.title}</b> ({a.data.cards} cards)</>
    case 'level_up': return <>reached <b>level {a.data.level}</b> ⭐</>
    case 'streak': return <>is on a <b>{a.data.days}-day streak</b> 🔥</>
    case 'group_created': return <>created the study group <b>{a.data.name}</b></>
    default: return <>joined StudyDeck 👋</>
  }
}
const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000)
  return m < 60 ? `${Math.max(1, m)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`
}

export default function Social() {
  const { session } = useCloud()
  const profile = useStore((s) => s.profile)
  const [params] = useSearchParams()
  const nav = useNavigate()
  const openDeck = useOpenPublicDeck()
  const [people, setPeople] = useState<PublicProfile[]>([])
  const [friends, setFriends] = useState<PublicProfile[] | null>(null)
  const [school, setSchool] = useState<PublicProfile[] | null>(null)
  const [popular, setPopular] = useState<PublicDeck[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [feed, setFeed] = useState<Activity[] | null>(null)
  const [board, setBoard] = useState<'school' | 'friends'>(profile.school ? 'school' : 'friends')
  const [q, setQ] = useState('')
  const [results, setResults] = useState<PublicProfile[] | null>(null)
  const findRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!session) return
    cloud.suggestions(12).then(setPeople).catch(() => {})
    cloud.friendsLeaderboard().then(setFriends).catch(() => setFriends([]))
    cloud.myGroups().then(setGroups).catch(() => {})
    cloud.feed().then(setFeed).catch(() => setFeed([]))
    cloud.publicDecks().then((all) => {
      const mine = all.filter((d) => profile.school && d.profiles?.school?.toLowerCase() === profile.school.toLowerCase())
      setPopular((mine.length ? mine : all).sort((a, b) => b.copies - a.copies).slice(0, 10))
    }).catch(() => {})
    if (profile.school) cloud.schoolLeaderboard(profile.school).then(setSchool).catch(() => setSchool([]))
  }, [session, profile.school])
  useEffect(() => {
    if (!session || q.trim().length < 2) { setResults(null); return }
    const t = setTimeout(() => cloud.searchPeople(q).then(setResults).catch(() => setResults([])), 300)
    return () => clearTimeout(t)
  }, [q, session])
  useEffect(() => { if (params.get('find')) findFriends() }, [params, session]) // eslint-disable-line react-hooks/exhaustive-deps

  function findFriends() {
    findRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => findRef.current?.focus(), 300)
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 pt-1">
      <h1 className="text-3xl sm:text-4xl">Social</h1>
      <LiveCard opponents={people} />

      {!session ? <SignInPrompt what="follow classmates, join your school leaderboard and see what friends are studying" /> : (
        <>
          <section>
            <SectionTitle>People you may know</SectionTitle>
            <label className="mb-3 flex items-center gap-2 rounded-full border-2 border-slate-100 bg-white px-4 focus-within:border-brand-500">
              <span>🔍</span>
              <input ref={findRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find friends by name or username"
                className="min-w-0 flex-1 bg-transparent py-3 font-bold outline-none" />
            </label>
            {results ? (results.length ? <PeopleShelf people={results.filter((r) => r.id !== session.user.id)} /> : <p className="text-slate-500">No one found.</p>)
              : <PeopleShelf people={people} />}
          </section>

          {popular.length > 0 && (
            <section>
              <SectionTitle action={<Link to="/public">View all</Link>}>{profile.school ? `Decks popular at ${profile.school}` : 'Popular decks'}</SectionTitle>
              <Shelf>{popular.map((d) => <DeckStripeCard key={d.id} deck={d} onOpen={() => openDeck(d.id)} />)}</Shelf>
            </section>
          )}

          <section id="leaderboard" className="scroll-mt-20">
            <SectionTitle>{board === 'school' && profile.school ? `${profile.school} leaderboard` : 'Friends leaderboard'}</SectionTitle>
            <Leaderboard rows={board === 'school' ? school : friends} meId={session.user.id} header={
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-100 to-indigo-200 text-3xl">{board === 'school' ? '🏫' : '💖'}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-slate-600">{board === 'school' ? profile.school : 'You and the people you follow'}</span>
                    <span className="block text-xl font-black sm:text-2xl">{board === 'school' ? `${school?.length ?? '…'} classmates on StudyDeck` : `${friends?.length ?? '…'} in your circle`}</span>
                  </span>
                </div>
                <div className="mt-4 flex gap-2">
                  {profile.school && <Chip on={board === 'school'} onClick={() => setBoard('school')}>School ({school?.length ?? 0})</Chip>}
                  <Chip on={board === 'friends'} onClick={() => setBoard('friends')}>Friends ({friends?.length ?? 0})</Chip>
                  {!profile.school && <Link to="/profile?edit=1" className="self-center px-2 text-sm font-bold text-brand-700">+ Add your school</Link>}
                </div>
              </div>
            } />
          </section>

          <button onClick={findFriends} className="flex w-full items-center justify-center gap-2 rounded-full bg-ink py-4 text-lg font-extrabold text-white hover:bg-black">👤＋ Find friends</button>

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
            ) : <GroupsPromo onCreate={() => nav('/groups?new=1')} />}
          </section>

          <section>
            <SectionTitle>Friend streaks</SectionTitle>
            <FriendStreaks friends={(friends ?? []).filter((f) => f.id !== session.user.id)} />
          </section>
        </>
      )}

      <LeagueBanner />

      {session && (
        <section>
          <SectionTitle>Activity</SectionTitle>
          {!feed ? <p className="text-slate-500">Loading…</p> : !feed.length ? <Card className="text-slate-500">Nothing yet. Follow classmates to see their activity here.</Card> : (
            <div className="divide-y-2 divide-slate-100 rounded-3xl border-2 border-slate-100 bg-white">
              {feed.map((a) => (
                <div key={a.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <Avatar value={a.profiles?.avatar} photo={a.profiles?.avatar_url} size={44} />
                  <p className="min-w-0 flex-1"><Link to={`/u/${a.profiles?.username}`} className="font-black hover:underline">{a.profiles?.display_name || a.profiles?.username}</Link> {describe(a)}</p>
                  <span className="text-sm text-slate-500">{ago(a.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={`rounded-full border-2 px-4 py-2 font-extrabold ${on ? 'border-ink bg-ink text-white' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>{children}</button>
}

/** "You VS a classmate" card that starts a StudyDeck Live game. */
function LiveCard({ opponents }: { opponents: PublicProfile[] }) {
  const profile = useStore((s) => s.profile)
  const nav = useNavigate()
  const [i, setI] = useState(0)
  const opp = opponents.length ? opponents[i % opponents.length] : null
  const oppName = opp ? (opp.display_name || opp.username).split(' ')[0] : 'a friend'
  return (
    <Card className="!p-4 sm:!p-5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xl font-black">🎮 StudyDeck <span className="text-brand-600">Live</span></span>
        <span className="rounded-full border-2 border-slate-100 px-3 py-1 text-sm font-black">✨ {profile.xp.toLocaleString()} XP</span>
      </div>
      <div className="flex items-center justify-center gap-5 py-7 sm:gap-10">
        <span className="flex flex-col items-center gap-2"><Avatar value={profile.avatar} photo={profile.avatarUrl} size={88} shape="gem" /><span className="rounded-full bg-white px-3 font-black shadow-sm">You</span></span>
        <span className="text-3xl font-black text-slate-700">VS</span>
        <span className="relative flex flex-col items-center gap-2">
          <Avatar value={opp?.avatar ?? '🦄#2'} photo={opp?.avatar_url} size={88} shape="gem" />
          {opponents.length > 1 && (
            <button onClick={() => setI(i + 1)} aria-label="Pick someone else" className="absolute -right-3 -top-3 flex h-10 w-10 items-center justify-center rounded-full border-2 border-slate-100 bg-white text-lg shadow">🔄</button>
          )}
          <span className="max-w-28 truncate rounded-full bg-white px-3 font-black shadow-sm">{opp ? oppName : '?'}</span>
        </span>
      </div>
      <p className="mb-3 text-center text-sm font-bold text-slate-500">Host a quiz, share the code, and see who answers fastest.</p>
      <button onClick={() => nav('/live')} className="w-full rounded-full bg-ink py-4 text-lg font-extrabold text-white hover:bg-black">🎮 Challenge {oppName}</button>
    </Card>
  )
}
