import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { Card as Flashcard, Deck, QuizQuestion, SourceKind } from '../lib/types'
import { actions, getState } from '../lib/store'
import { AI_LABEL, generateStudySet, hasLocalAi, useAiEngine, type GenerateOptions } from '../lib/ai'
import { hasSupabase } from '../lib/config'
import { captionsToText, extractAnyText, youtubeId } from '../lib/extract'
import { parseTermList } from '../lib/importers'
import { quizFromCards } from '../lib/generate'
import { uid } from '../lib/id'
import { XP } from '../lib/gamify'
import { Button, Card, Pill } from '../components/ui'

const SOURCES: { kind: SourceKind; label: string; icon: string; hint: string }[] = [
  { kind: 'notes', label: 'Notes', icon: '📝', hint: 'Paste lecture notes or a textbook passage.' },
  { kind: 'pdf', label: 'File', icon: '📄', hint: 'Upload a PDF or PowerPoint file. Text is extracted in your browser.' },
  { kind: 'pptx', label: 'PowerPoint', icon: '📊', hint: 'Upload a .pptx deck. Slide text is extracted in your browser.' },
  { kind: 'youtube', label: 'YouTube', icon: '▶️', hint: 'Paste the video link, then its transcript or caption file.' },
  { kind: 'import', label: 'Import list', icon: '📥', hint: 'Paste term/definition pairs exported from another flashcard app.' },
  { kind: 'manual', label: 'Manual', icon: '✍️', hint: 'Type your own cards.' },
]

export default function Create() {
  const { id } = useParams()
  const nav = useNavigate()
  const editing = useMemo(() => (id ? getState().decks.find((d) => d.id === id) : undefined), [id])

  const [params] = useSearchParams()
  const [kind, setKind] = useState<SourceKind>(() => (SOURCES.some((s) => s.kind === params.get('kind')) ? params.get('kind') as SourceKind : 'notes'))
  const [text, setText] = useState(() => params.get('text') ?? '')
  const [fileName, setFileName] = useState<string>()
  const [ytUrl, setYtUrl] = useState('')
  const [opts, setOpts] = useState<GenerateOptions>({ count: 15, difficulty: 'medium' })
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const engine = useAiEngine()

  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [cards, setCards] = useState<Flashcard[] | null>(null)
  const [quiz, setQuiz] = useState<QuizQuestion[]>([])

  useEffect(() => {
    if (!editing) return
    setTitle(editing.title); setSubject(editing.subject); setDescription(editing.description)
    setCards(editing.cards); setQuiz(editing.quiz)
  }, [editing])

  // Arriving from Home ("I want to study…") or the Add dialog.
  useEffect(() => {
    if (editing) return
    if (kind === 'manual') setCards([{ id: uid(), front: '', back: '' }])
    else if (params.get('go') && text.trim()) void generate()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function onFile(f: File | undefined) {
    if (!f) return
    setError(null); setFileName(f.name)
    try {
      setBusy('Reading file…')
      const raw = kind === 'youtube' ? captionsToText(await f.text()) : await extractAnyText(f, (p) => setBusy(`Reading file… ${Math.round(p * 100)}%`))
      if (!raw.trim()) throw new Error('No text found. Scanned PDFs need OCR first.')
      setText(raw)
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, ''))
    } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }

  async function generate() {
    setError(null); setNotice(null)
    if (kind === 'import') {
      const parsed = parseTermList(text)
      if (!parsed.length) return setError('No term/definition pairs found. Put one pair per line, separated by a tab, " - ", ":" or ",".')
      setCards(parsed); setQuiz(quizFromCards(parsed)); if (!title) setTitle('Imported cards'); return
    }
    if (kind === 'manual') { setCards([{ id: uid(), front: '', back: '' }]); setQuiz([]); return }
    if (text.trim().length < 2) return setError('Type a topic or paste some notes first.')
    if (text.trim().length < 40 && !((await hasLocalAi()) || hasSupabase)) {
      return setError('To make a deck from just a topic, add ANTHROPIC_API_KEY to .env (see README). Or paste a few sentences of notes.')
    }
    setBusy(engine === 'offline' ? 'Generating…' : 'Generating with AI…')
    try {
      const set = await generateStudySet(text, opts)
      if (!set.cards.length) throw new Error('Could not find anything to turn into cards. Try notes with full sentences or definitions.')
      setCards(set.cards); setQuiz(set.quiz)
      if (!title && set.title) setTitle(set.title)
      setNotice(set.warning ?? (set.engine === 'local' ? 'Made with the offline generator. Add ANTHROPIC_API_KEY to .env for AI-written cards (see README).' : null))
    } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }

  function save() {
    const clean = (cards ?? []).filter((c) => c.front.trim() && c.back.trim())
    if (!clean.length) return setError('Add at least one complete card.')
    // AI-written questions (no cardId) are kept; card-derived ones are rebuilt from the edited cards.
    const q = quiz.filter((x) => !x.cardId)
    const deck: Deck = {
      id: editing?.id ?? uid(), title: title.trim() || 'Untitled deck', subject: subject.trim(), description: description.trim(),
      source: editing?.source ?? { kind, name: kind === 'youtube' ? ytUrl : fileName },
      cards: clean, quiz: q.length ? q : quizFromCards(clean), createdAt: editing?.createdAt ?? Date.now(), updatedAt: Date.now(),
    }
    actions.saveDeck(deck)
    if (!editing) actions.gainXp(XP.deckCreated)
    nav(`/deck/${deck.id}`)
  }

  const update = (i: number, patch: Partial<Flashcard>) => setCards((cs) => cs!.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const src = SOURCES.find((s) => s.kind === kind)!
  const vid = youtubeId(ytUrl)

  return (
    <div className="mx-auto max-w-3xl space-y-6 pt-2">
      <h1 className="text-3xl">{editing ? 'Edit deck' : 'Create a deck'}</h1>

      {!editing && !cards && (
        <Card className="space-y-5">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {SOURCES.map((s) => (
              <button key={s.kind} onClick={() => { setKind(s.kind); setError(null) }}
                className={`rounded-xl border p-3 text-center text-sm font-medium transition ${kind === s.kind ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                <div className="text-xl">{s.icon}</div>{s.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-slate-500">{src.hint}</p>

          {kind === 'youtube' && (
            <div className="space-y-3">
              <input value={ytUrl} onChange={(e) => setYtUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…"
                className="w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 outline-none focus:border-brand-500" />
              {vid && <img alt="Video thumbnail" className="w-48 rounded-lg" src={`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`} />}
              <p className="text-xs text-slate-500">On YouTube, open the video's ⋯ menu → <b>Show transcript</b>, copy it, and paste it below. Or upload a .vtt/.srt caption file.</p>
            </div>
          )}

          {(kind === 'pdf' || kind === 'pptx' || kind === 'youtube') && (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-6 text-sm text-slate-500 hover:border-brand-500">
              <span className="text-2xl">⬆️</span>
              <span className="mt-1 font-medium">{fileName ?? `Choose a ${kind === 'pdf' ? 'PDF or PowerPoint file' : kind === 'pptx' ? '.pptx file' : 'caption file (.vtt, .srt, .txt)'}`}</span>
              <input type="file" className="hidden" accept={kind === 'pdf' ? '.pdf,.pptx' : kind === 'pptx' ? '.pptx' : '.vtt,.srt,.txt'} onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
          )}

          {kind !== 'manual' && (
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={kind === 'notes' || kind === 'import' ? 12 : 6}
              placeholder={kind === 'import' ? 'mitochondria\tpowerhouse of the cell\nosmosis\tdiffusion of water across a membrane' : 'Paste or review the extracted text here…'}
              className="w-full rounded-2xl border-2 border-slate-200 p-4 font-mono text-sm outline-none focus:border-brand-500" />
          )}

          {kind !== 'manual' && kind !== 'import' && (
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2">Cards
                <input type="number" min={5} max={60} value={opts.count} onChange={(e) => setOpts({ ...opts, count: Number(e.target.value) })}
                  className="w-20 rounded-lg border border-slate-200 px-2 py-1" />
              </label>
              <label className="flex items-center gap-2">Difficulty
                <select value={opts.difficulty} onChange={(e) => setOpts({ ...opts, difficulty: e.target.value as GenerateOptions['difficulty'] })}
                  className="rounded-lg border border-slate-200 px-2 py-1">
                  <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
                </select>
              </label>
              <Pill tone={engine === 'offline' ? 'slate' : 'brand'}>{AI_LABEL[engine]}</Pill>
              <span className="ml-auto text-xs text-slate-400">{text.length.toLocaleString()} characters</span>
            </div>
          )}

          {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <Button onClick={generate} disabled={!!busy} className="w-full py-3">
            {busy ?? (kind === 'manual' ? 'Start writing cards' : kind === 'import' ? 'Import cards' : '✨ Generate flashcards & quiz')}
          </Button>
        </Card>
      )}

      {cards && (
        <>
          {notice && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}
          <Card className="space-y-3">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Deck title"
              className="w-full border-b border-slate-200 pb-2 text-xl font-bold outline-none focus:border-brand-500" />
            <div className="flex gap-3">
              <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject (e.g. Biology)"
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description"
                className="flex-[2] rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            </div>
          </Card>
          <div className="space-y-3">
            {cards.map((c, i) => (
              <Card key={c.id} className="flex gap-3 !p-4">
                <span className="mt-2 w-6 text-sm font-semibold text-slate-400">{i + 1}</span>
                <div className="grid flex-1 gap-2 sm:grid-cols-2">
                  <textarea value={c.front} onChange={(e) => update(i, { front: e.target.value })} rows={2} placeholder="Term / question"
                    className="rounded-lg border border-slate-200 p-2 text-sm outline-none focus:border-brand-500" />
                  <textarea value={c.back} onChange={(e) => update(i, { back: e.target.value })} rows={2} placeholder="Definition / answer"
                    className="rounded-lg border border-slate-200 p-2 text-sm outline-none focus:border-brand-500" />
                </div>
                <button aria-label="Delete card" onClick={() => setCards(cards.filter((_, j) => j !== i))} className="text-slate-300 hover:text-rose-500">✕</button>
              </Card>
            ))}
          </div>
          {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setCards([...cards, { id: uid(), front: '', back: '' }])}>+ Add card</Button>
            {!editing && <Button variant="ghost" onClick={() => { setCards(null); setQuiz([]) }}>← Back to source</Button>}
            <span className="ml-auto self-center text-sm text-slate-500">{cards.length} cards · {quiz.length} quiz questions</span>
            <Button onClick={save}>Save deck</Button>
          </div>
        </>
      )}
    </div>
  )
}
