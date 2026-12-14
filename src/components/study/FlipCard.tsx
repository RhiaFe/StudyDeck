export default function FlipCard({ front, back, flipped, onFlip }: { front: string; back: string; flipped: boolean; onFlip: () => void }) {
  return (
    <button onClick={onFlip} className="card-3d block h-72 w-full text-left" aria-label={flipped ? 'Show question' : 'Show answer'}>
      <div className={`card-inner relative h-full w-full ${flipped ? 'flipped' : ''}`}>
        <div className="card-face absolute inset-0 flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-8 text-center text-xl font-semibold text-slate-800 shadow-md">
          {front}
        </div>
        <div className="card-face card-back absolute inset-0 flex items-center justify-center rounded-3xl bg-brand-600 p-8 text-center text-lg font-medium text-white shadow-md">
          {back}
        </div>
      </div>
    </button>
  )
}
