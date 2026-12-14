import { useMemo, useState } from 'react'
import type { Deck } from '../../lib/types'
import { actions } from '../../lib/store'
import { quizFromCards } from '../../lib/generate'
import { shuffle } from '../../lib/id'
import { XP } from '../../lib/gamify'
import { Button, Empty, Progress } from '../ui'
import Done from './Done'

const LIVES = 3

export default function Quiz({ deck }: { deck: Deck }) {
  const [round, setRound] = useState(0)
  const questions = useMemo(
    () => shuffle(deck.quiz.length ? deck.quiz : quizFromCards(deck.cards)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deck.id, round],
  )
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [lives, setLives] = useState(LIVES)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)

  if (!questions.length) return <Empty title="This deck needs at least 2 cards for a quiz." />
  const restart = () => { setRound((r) => r + 1); setI(0); setPicked(null); setLives(LIVES); setScore(0); setCombo(0) }
  if (lives === 0 || i >= questions.length) {
    return <Done deckId={deck.id} title={lives === 0 ? 'Out of lives!' : 'Quiz cleared!'} onAgain={restart}
      lines={[`${score} of ${questions.length} correct`, `+${score * XP.correct} XP`]} />
  }
  const q = questions[i]

  function choose(k: number) {
    if (picked !== null) return
    setPicked(k)
    if (k === q.answer) { setScore((s) => s + 1); setCombo((c) => c + 1); actions.gainXp(XP.correct) }
    else { setLives((l) => l - 1); setCombo(0); actions.gainXp(XP.wrong) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="text-lg" aria-label={`${lives} lives`}>{'❤️'.repeat(lives)}{'🤍'.repeat(LIVES - lives)}</span>
        <Progress value={(i / questions.length) * 100} />
        {combo >= 2 && <span className="whitespace-nowrap text-sm font-bold text-amber-600">🔥 x{combo}</span>}
      </div>
      <div className="animate-pop rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" key={q.id}>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Question {i + 1}</p>
        <h2 className="mt-2 text-xl font-semibold text-slate-900">{q.prompt}</h2>
        <div className="mt-5 grid gap-2">
          {q.choices.map((c, k) => {
            const state = picked === null ? 'idle' : k === q.answer ? 'right' : k === picked ? 'wrong' : 'dim'
            const cls = { idle: 'border-slate-200 hover:border-brand-500 hover:bg-brand-50', right: 'border-brand-500 bg-brand-50 text-brand-900', wrong: 'border-rose-400 bg-rose-50 text-rose-800', dim: 'border-slate-100 text-slate-400' }[state]
            return (
              <button key={k} onClick={() => choose(k)} className={`rounded-xl border-2 px-4 py-3 text-left text-sm font-medium transition ${cls}`}>
                <span className="mr-2 font-bold text-slate-400">{'ABCD'[k]}</span>{c}
              </button>
            )
          })}
        </div>
        {picked !== null && (
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className={`text-sm font-semibold ${picked === q.answer ? 'text-brand-700' : 'text-rose-600'}`}>
              {picked === q.answer ? 'Correct! +10 XP' : 'Not quite.'} {q.explanation && <span className="font-normal text-slate-600">{q.explanation}</span>}
            </p>
            <Button onClick={() => { setPicked(null); setI(i + 1) }}>Continue</Button>
          </div>
        )}
      </div>
    </div>
  )
}
