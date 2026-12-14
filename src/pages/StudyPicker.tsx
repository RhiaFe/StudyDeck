import { Navigate } from 'react-router-dom'
import { getState } from '../lib/store'
import { isDue } from '../lib/srs'

/** The sidebar "Study" button: open the deck with the most cards due. */
export default function StudyPicker() {
  const { decks, progress } = getState()
  if (!decks.length) return <Navigate to="/create" replace />
  const best = [...decks].sort((a, b) =>
    b.cards.filter((c) => isDue(progress[c.id])).length - a.cards.filter((c) => isDue(progress[c.id])).length)[0]
  return <Navigate to={`/study/${best.id}/review`} replace />
}
