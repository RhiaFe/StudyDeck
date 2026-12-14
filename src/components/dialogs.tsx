import { useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { actions, useStore } from '../lib/store'
import { isDue } from '../lib/srs'
import { plural } from '../lib/id'
import Avatar, { ANIMALS, AVATAR_COLORS, GEM, makeAvatar, parseAvatar } from './Avatar'
import { Button, Modal } from './ui'

// ───────── tiny global store so any page can open a dialog ─────────
type Which = 'study' | 'add' | 'picture' | null
let open: { which: Which; deckId?: string } = { which: null }
const subs = new Set<() => void>()
const set = (v: typeof open) => { open = v; subs.forEach((l) => l()) }
export const dialogs = {
  study: (deckId?: string) => set({ which: 'study', deckId }),
  add: () => set({ which: 'add' }),
  picture: () => set({ which: 'picture' }),
  close: () => set({ which: null }),
}

export function Dialogs() {
  const state = useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l) }, () => open)
  if (state.which === 'study') return <StudyDialog deckId={state.deckId} />
  if (state.which === 'add') return <AddDialog />
  if (state.which === 'picture') return <PictureDialog />
  return null
}

// ───────── Study: pick a way to study, then start ─────────
const WAYS = [
  { mode: 'review', icon: '🧠', title: 'Memorize', text: 'Spaced-repetition review', tint: 'emerald' },
  { mode: 'quiz', icon: '❤️', title: 'Quiz challenge', text: '3 lives, build combos', tint: 'rose' },
  { mode: 'live', icon: '🎮', title: 'StudyDeck Live', text: 'Play with your friends', tint: 'violet' },
]
const MORE = [
  { mode: 'flashcards', icon: '🃏', title: 'Flashcards', text: 'Flip through every card' },
  { mode: 'match', icon: '⚡', title: 'Speed match', text: 'Pair terms against the clock' },
]
const TINT: Record<string, string> = {
  emerald: 'border-emerald-500 bg-gradient-to-b from-white to-emerald-50',
  rose: 'border-rose-400 bg-gradient-to-b from-white to-rose-50',
  violet: 'border-violet-500 bg-gradient-to-b from-white to-violet-50',
}

function StudyDialog({ deckId }: { deckId?: string }) {
  const { decks, progress } = useStore((s) => s)
  const nav = useNavigate()
  const dueOf = (id: string) => decks.find((d) => d.id === id)?.cards.filter((c) => isDue(progress[c.id])).length ?? 0
  const best = deckId ?? [...decks].sort((a, b) => dueOf(b.id) - dueOf(a.id))[0]?.id ?? ''
  const [deck, setDeck] = useState(best)
  const [mode, setMode] = useState('review')
  const [more, setMore] = useState(false)
  if (!decks.length) {
    return (
      <Modal title="Study" onClose={dialogs.close}>
        <p className="text-center text-slate-600">Make your first deck, then come back to study it.</p>
        <Button className="mt-4 w-full !py-3.5 !text-base" onClick={() => { dialogs.close(); nav('/create') }}>Create a deck</Button>
      </Modal>
    )
  }
  const start = () => { dialogs.close(); nav(mode === 'live' ? `/live?deck=${deck}` : `/study/${deck}/${mode}`) }
  const tile = (w: { mode: string; icon: string; title: string; text: string; tint?: string }, big: boolean) => (
    <button key={w.mode} onClick={() => setMode(w.mode)} aria-pressed={mode === w.mode}
      className={`flex items-center gap-3 rounded-3xl border-2 p-3 text-left transition sm:flex-col sm:p-5 sm:text-center ${mode === w.mode ? TINT[w.tint ?? 'violet'] : 'border-slate-100 bg-white hover:border-slate-300'}`}>
      <span className={`${big ? 'text-4xl sm:text-6xl' : 'text-3xl'} sm:py-2`}>{w.icon}</span>
      <span><span className="block font-black">{w.title}</span><span className="block text-sm text-slate-500">{w.text}</span></span>
    </button>
  )
  return (
    <Modal onClose={dialogs.close} className="sm:max-w-3xl">
      <label className="mb-3 block">
        <span className="sr-only">Deck</span>
        <select value={deck} onChange={(e) => setDeck(e.target.value)} className="w-full rounded-full border-2 border-slate-100 bg-slate-50 px-4 py-2.5 font-bold">
          {decks.map((d) => <option key={d.id} value={d.id}>{d.title} · {plural(dueOf(d.id), 'card')} due</option>)}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-3">{WAYS.map((w) => tile(w, true))}</div>
      <button onClick={() => setMore(!more)} className="mt-3 w-full rounded-full border-2 border-slate-100 py-2.5 font-extrabold hover:bg-slate-50">More ways to study {more ? '▴' : '▾'}</button>
      {more && <div className="mt-3 grid gap-3 sm:grid-cols-2">{MORE.map((w) => tile(w, false))}</div>}
      <Button className="mt-4 w-full !py-4 !text-base" onClick={start}>Start learning</Button>
    </Modal>
  )
}

// ───────── Add: what to create ─────────
function AddDialog() {
  const nav = useNavigate()
  const go = (to: string) => { dialogs.close(); nav(to) }
  const items = [
    { icon: '🃏', title: 'Cards', text: 'Create flashcards', to: '/create?kind=manual' },
    { icon: '📝', title: 'Notes', text: 'Paste notes, get cards and a quiz', to: '/create?kind=notes' },
    { icon: '📄', title: 'File', text: 'PDF or PowerPoint', to: '/create?kind=pdf' },
    { icon: '▶️', title: 'YouTube', text: 'From a video transcript', to: '/create?kind=youtube' },
  ]
  return (
    <Modal onClose={dialogs.close} className="sm:max-w-lg">
      <div className="space-y-3">
        {items.map((it) => (
          <button key={it.title} onClick={() => go(it.to)} className="flex w-full items-center gap-4 rounded-3xl border-2 border-slate-100 p-4 text-left hover:border-slate-300">
            <span className="text-4xl">{it.icon}</span>
            <span className="flex-1"><span className="block text-lg font-black">{it.title}</span><span className="text-slate-500">{it.text}</span></span>
            <span className="text-2xl text-slate-500">›</span>
          </button>
        ))}
      </div>
    </Modal>
  )
}

// ───────── Profile picture: animal avatar + color, or a custom photo ─────────
function PictureDialog() {
  const profile = useStore((s) => s.profile)
  const cur = parseAvatar(profile.avatar)
  const [tab, setTab] = useState<'custom' | 'avatar'>(profile.avatarUrl ? 'custom' : 'avatar')
  const [emoji, setEmoji] = useState(cur.emoji)
  const [color, setColor] = useState(cur.color)
  const [photo, setPhoto] = useState(profile.avatarUrl)
  const [err, setErr] = useState<string | null>(null)

  async function onPhoto(f?: File) {
    if (!f) return
    setErr(null)
    try { setPhoto(await squarePhoto(f, 160)) } catch { setErr('Could not read that image. Try a JPG or PNG.') }
  }
  function save() {
    actions.updateProfile(tab === 'avatar' ? { avatar: makeAvatar(emoji, color), avatarUrl: '' } : { avatarUrl: photo })
    dialogs.close()
  }
  return (
    <Modal title="Edit profile picture" onClose={dialogs.close} className="sm:max-w-2xl">
      <div className="mb-4 grid grid-cols-2 border-b-2 border-slate-100">
        {(['custom', 'avatar'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-0.5 border-b-2 pb-3 text-lg font-black capitalize ${tab === t ? 'border-ink text-ink' : 'border-transparent text-slate-500'}`}>{t}</button>
        ))}
      </div>
      {tab === 'avatar' ? (
        <>
          <div className="grid max-h-[46vh] grid-cols-5 gap-2 overflow-y-auto p-1 sm:grid-cols-7 sm:gap-3">
            {ANIMALS.map((a) => (
              <button key={a} onClick={() => setEmoji(a)} aria-label={`Avatar ${a}`} aria-pressed={emoji === a}
                className={`flex items-center justify-center rounded-2xl p-1 transition ${emoji === a ? 'bg-slate-100 ring-4 ring-ink' : 'hover:scale-105'}`}>
                <Avatar value={makeAvatar(a, color)} size={72} shape="gem" className="max-sm:!h-14 max-sm:!w-14" />
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap justify-center gap-2 sm:gap-3">
            {AVATAR_COLORS.map(([from, to], i) => (
              <button key={i} onClick={() => setColor(i)} aria-label={`Background color ${i + 1}`} aria-pressed={color === i}
                className={`h-8 w-8 rounded-full transition sm:h-12 sm:w-12 ${color === i ? 'ring-4 ring-ink ring-offset-2' : 'hover:scale-110'}`}
                style={{ background: `linear-gradient(140deg, ${from}, ${to})` }} />
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-4 py-4">
          {photo ? <Avatar photo={photo} size={160} shape="gem" /> : <span className="flex h-40 w-40 items-center justify-center bg-slate-100 text-5xl" style={{ clipPath: GEM }}>📷</span>}
          <label className="cursor-pointer rounded-full border-2 border-slate-200 px-6 py-3 font-extrabold hover:bg-slate-50">
            {photo ? 'Choose another photo' : 'Upload a photo'}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
          {photo && <button onClick={() => setPhoto('')} className="text-sm font-bold text-slate-500 hover:text-rose-600">Remove photo</button>}
          {err && <p className="text-sm text-rose-600">{err}</p>}
          <p className="text-center text-sm text-slate-500">Cropped to a square and shrunk to a small image before saving.</p>
        </div>
      )}
      <Button className="mt-5 w-full !py-4 !text-base" disabled={tab === 'custom' && !photo && !profile.avatarUrl} onClick={save}>Save</Button>
    </Modal>
  )
}

/** Center-crops an image file to a square and returns a small JPEG data URL. */
async function squarePhoto(file: File, px: number): Promise<string> {
  const bmp = await createImageBitmap(file)
  const side = Math.min(bmp.width, bmp.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = px
  canvas.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, px, px)
  return canvas.toDataURL('image/jpeg', 0.82)
}
