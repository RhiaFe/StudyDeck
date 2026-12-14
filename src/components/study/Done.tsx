import { Link } from 'react-router-dom'
import { Button, Card } from '../ui'

export default function Done({ title, lines, deckId, onAgain }: { title: string; lines: string[]; deckId: string; onAgain?: () => void }) {
  return (
    <Card className="animate-pop text-center">
      <div className="text-5xl">🎉</div>
      <h2 className="mt-2 text-2xl font-bold">{title}</h2>
      <div className="mt-2 space-y-1 text-slate-600">{lines.map((l) => <p key={l}>{l}</p>)}</div>
      <div className="mt-6 flex justify-center gap-2">
        {onAgain && <Button variant="secondary" onClick={onAgain}>Play again</Button>}
        <Link to={`/deck/${deckId}`}><Button>Back to deck</Button></Link>
      </div>
    </Card>
  )
}
