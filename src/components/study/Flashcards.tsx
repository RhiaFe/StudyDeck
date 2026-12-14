import { useState } from 'react'
import type { Deck } from '../../lib/types'
import { shuffle } from '../../lib/id'
import { Button } from '../ui'
import FlipCard from './FlipCard'

export default function Flashcards({ deck }: { deck: Deck }) {
  const [cards, setCards] = useState(deck.cards)
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const go = (d: number) => { setFlipped(false); setI((n) => (n + d + cards.length) % cards.length) }
  const c = cards[i]
  return (
    <div className="space-y-4" tabIndex={0} onKeyDown={(e) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f) }
    }}>
      <p className="text-center text-sm text-slate-500">{i + 1} / {cards.length} · tap the card to flip</p>
      <FlipCard front={c.front} back={c.back} flipped={flipped} onFlip={() => setFlipped(!flipped)} />
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => go(-1)}>← Prev</Button>
        <Button variant="ghost" onClick={() => { setCards(shuffle(deck.cards)); setI(0); setFlipped(false) }}>🔀 Shuffle</Button>
        <Button className="flex-1" onClick={() => go(1)}>Next →</Button>
      </div>
    </div>
  )
}
