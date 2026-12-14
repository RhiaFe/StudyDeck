import { Link, useParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { Empty } from '../components/ui'
import Review from '../components/study/Review'
import Flashcards from '../components/study/Flashcards'
import Quiz from '../components/study/Quiz'
import Match from '../components/study/Match'

export default function Study() {
  const { id, mode } = useParams()
  const deck = useStore((s) => s.decks.find((d) => d.id === id))
  if (!deck) return <Empty title="Deck not found" />
  const body =
    mode === 'review' ? <Review deck={deck} /> :
    mode === 'flashcards' ? <Flashcards deck={deck} /> :
    mode === 'quiz' ? <Quiz deck={deck} /> :
    mode === 'match' ? <Match deck={deck} /> : <Empty title="Unknown study mode" />
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to={`/deck/${deck.id}`} className="text-sm font-medium text-slate-500 hover:text-slate-800">← {deck.title}</Link>
      {body}
    </div>
  )
}
