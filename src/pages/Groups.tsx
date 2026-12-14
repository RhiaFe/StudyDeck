import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { cloud, useCloud, type Group, type PublicDeck, type PublicProfile } from '../lib/cloud'
import { useStore } from '../lib/store'
import { colorFor } from '../lib/id'
import Avatar, { GEM } from '../components/Avatar'
import { PeopleShelf } from '../components/social'
import SignInPrompt from '../components/SignInPrompt'
import { Button, Card, Modal } from '../components/ui'

export default function Groups() {
  const { session } = useCloud()
  const nav = useNavigate()
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [people, setPeople] = useState<PublicProfile[]>([])
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)
  const [params] = useSearchParams()
  useEffect(() => {
    if (!session) return
    cloud.myGroups().then(setGroups).catch(() => setGroups([]))
    cloud.suggestions(10).then(setPeople).catch(() => {})
  }, [session])
  useEffect(() => { if (params.get('new')) setCreating(true) }, [params])

  const list = (groups ?? []).filter((g) => `${g.name} ${g.description}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-5 pt-1">
      <h1 className="text-3xl sm:text-4xl">Study groups</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="min-h-[28rem] !p-4 sm:!p-5">
          {!session ? <SignInPrompt what="create and join study groups" /> : (
            <>
              <div className="flex flex-wrap gap-2">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-slate-100 px-4 focus-within:border-brand-500">
                  <span>🔍</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="min-w-0 flex-1 bg-transparent py-2.5 font-bold outline-none" />
                </label>
                <Button variant="secondary" onClick={() => setJoining(true)}>🔑 Join</Button>
                <Button variant="secondary" onClick={() => setCreating(true)}>＋ Study group</Button>
              </div>
              {!groups ? <p className="p-6 text-slate-500">Loading…</p> : groups.length ? (
                <div className="mt-4 space-y-2">
                  {list.map((g) => (
                    <Link key={g.id} to={`/groups/${g.id}`} className="flex items-center gap-4 rounded-3xl border-2 border-slate-100 p-3 hover:border-slate-300">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center text-2xl" style={{ background: colorFor(g.id), clipPath: GEM }}>💬</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-lg font-black">{g.name}</span><span className="line-clamp-1 text-sm text-slate-500">{g.description || `Code ${g.join_code}`}</span></span>
                      <span className="text-2xl text-slate-400">›</span>
                    </Link>
                  ))}
                  {!list.length && <p className="p-4 text-center text-slate-500">No groups match “{q}”.</p>}
                </div>
              ) : (
                <div className="flex flex-col items-center px-2 py-10 text-center sm:py-14">
                  <Avatar value="🐧#7" size={96} />
                  <h2 className="mt-4 text-3xl sm:text-4xl">Start a study group</h2>
                  <p className="mt-2 text-lg text-slate-600">Share decks and quiz with your friends</p>
                  <Button className="mt-6 !px-7 !py-3.5 !text-base" onClick={() => setCreating(true)}>＋ Create study group</Button>
                  <Link to="/social?find=1"><Button variant="secondary" className="mt-3 !px-7 !py-3 !text-base">👤＋ Find friends</Button></Link>
                </div>
              )}
            </>
          )}
        </Card>
        {session && (
          <Card className="!p-5">
            <h2 className="mb-2 text-lg font-black">Suggested friends</h2>
            <PeopleShelf people={people} layout="list" />
          </Card>
        )}
      </div>
      {creating && <CreateGroup onClose={() => setCreating(false)} onDone={(g) => nav(`/groups/${g.id}`)} />}
      {joining && <JoinGroup onClose={() => setJoining(false)} onDone={(g) => nav(`/groups/${g.id}`)} />}
    </div>
  )
}

const field = 'w-full rounded-2xl border-2 border-slate-200 px-4 py-3 font-bold outline-none focus:border-brand-500'

export function CreateGroup({ onClose, onDone }: { onClose: () => void; onDone: (g: Group) => void }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [err, setErr] = useState<string | null>(null)
  return (
    <Modal title="New study group" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setErr(null)
        if (name.trim().length < 2) return setErr('Give the group a name.')
        try { onDone(await cloud.createGroup(name.trim(), desc.trim())) } catch (x) { setErr((x as Error).message) }
      }}>
        <input autoFocus className={field} placeholder="Group name (e.g. IT 3A Reviewers)" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <input className={field} placeholder="What will you study? (optional)" maxLength={300} value={desc} onChange={(e) => setDesc(e.target.value)} />
        {err && <p className="text-sm text-rose-600">{err}</p>}
        <Button className="w-full !py-3.5 !text-base">Create group</Button>
      </form>
    </Modal>
  )
}

function JoinGroup({ onClose, onDone }: { onClose: () => void; onDone: (g: Group) => void }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string | null>(null)
  return (
    <Modal title="Join with a code" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setErr(null)
        try { onDone(await cloud.joinGroup(code)) } catch (x) { setErr((x as Error).message) }
      }}>
        <input autoFocus className={`${field} text-center font-mono text-2xl uppercase tracking-[0.3em]`} placeholder="ABC123" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
        {err && <p className="text-sm text-rose-600">{err}</p>}
        <Button className="w-full !py-3.5 !text-base" disabled={code.trim().length < 4}>Join group</Button>
      </form>
    </Modal>
  )
}

export function GroupView() {
  const { id } = useParams()
  const { session } = useCloud()
  const nav = useNavigate()
  const myDecks = useStore((s) => s.decks)
  const [data, setData] = useState<{ group: Group; members: (PublicProfile & { role: string })[]; decks: PublicDeck[] } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [pick, setPick] = useState('')
  const load = () => cloud.group(id!).then(setData).catch((e) => setErr((e as Error).message))
  useEffect(() => { if (session) void load() }, [session, id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!session) return <SignInPrompt what="see this group" />
  if (err) return <p className="py-10 text-slate-500">This group doesn't exist or you're not a member.</p>
  if (!data) return <p className="py-10 text-slate-500">Loading…</p>
  const { group, members, decks } = data
  const shareable = myDecks.filter((d) => !decks.some((x) => x.id === d.id) && /^[0-9a-f-]{36}$/i.test(d.id))

  return (
    <div className="space-y-6 pt-2">
      <Link to="/groups" className="font-bold text-slate-500">← Study groups</Link>
      <div className="bg-hero rounded-3xl p-6 text-white">
        <h1 className="text-3xl">{group.name}</h1>
        {group.description && <p className="mt-1 text-white/90">{group.description}</p>}
        <p className="mt-4 text-sm text-white/80">Invite code</p>
        <p className="font-mono text-3xl font-black tracking-widest text-amber-300">{group.join_code}</p>
      </div>
      <section>
        <h2 className="mb-3 text-xl">Shared decks</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {decks.map((d) => (
            <button key={d.id} onClick={async () => nav(`/deck/${myDecks.some((m) => m.id === d.id) ? d.id : await cloud.copyDeck(d.id)}`)}
              className="flex items-center gap-3 rounded-3xl border-2 border-slate-100 p-4 text-left hover:border-slate-300">
              <span className="h-10 w-10 shrink-0 rounded-xl" style={{ background: colorFor(d.id) }} />
              <span className="flex-1"><span className="block font-black">{d.title}</span><span className="text-sm text-slate-500">{d.card_count} cards · by {d.profiles?.display_name || d.profiles?.username}</span></span>
            </button>
          ))}
          {!decks.length && <p className="text-slate-500">No decks shared yet.</p>}
        </div>
        {shareable.length > 0 && (
          <div className="mt-3 flex gap-2">
            <select value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-0 flex-1 rounded-full border-2 border-slate-200 px-4 py-2.5 font-bold">
              <option value="">Share one of my decks…</option>
              {shareable.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
            </select>
            <Button disabled={!pick} onClick={async () => { await cloud.shareToGroup(group.id, pick); setPick(''); void load() }}>Share</Button>
          </div>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-xl">Members · leaderboard</h2>
        <Card>
          <ol className="space-y-1.5">
            {members.map((m, i) => (
              <li key={m.id} className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${m.id === session.user.id ? 'bg-brand-50' : ''}`}>
                <span className="w-7 text-center font-black text-slate-400">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
                <Avatar value={m.avatar} photo={m.avatar_url} size={36} />
                <Link to={`/u/${m.username}`} className="flex-1 font-bold hover:underline">{m.display_name || m.username}{m.role === 'owner' && <span className="ml-2 text-xs text-amber-600">owner</span>}</Link>
                <span className="font-black">{m.xp.toLocaleString()} XP</span>
              </li>
            ))}
          </ol>
        </Card>
      </section>
      <div className="flex gap-2">
        <Link to="/live"><Button variant="accent">🎮 Start a Live game for the group</Button></Link>
        {group.owner !== session.user.id && <Button variant="danger" onClick={async () => { await cloud.leaveGroup(group.id); nav('/groups') }}>Leave group</Button>}
      </div>
    </div>
  )
}
