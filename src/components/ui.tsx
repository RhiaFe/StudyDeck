import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
const styles: Record<Variant, string> = {
  primary: 'bg-ink text-white hover:bg-black shadow-sm',
  accent: 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm',
  secondary: 'bg-white text-ink border-2 border-slate-200 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100',
  danger: 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50',
}

export function Button({ variant = 'primary', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...p}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
    />
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border-2 border-slate-100 bg-white p-5 ${className}`}>{children}</div>
}

export function Progress({ value, className = '', color = 'bg-brand-500' }: { value: number; className?: string; color?: string }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Pill({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'brand' | 'amber' | 'rose' }) {
  const t = { slate: 'bg-slate-100 text-slate-600', brand: 'bg-brand-100 text-brand-700', amber: 'bg-amber-100 text-amber-700', rose: 'bg-rose-100 text-rose-700' }[tone]
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${t}`}>{children}</span>
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-200 p-10 text-center">
      <p className="font-semibold text-slate-700">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  )
}

/** Centered dialog on desktop, bottom sheet on phones. Closes on Escape and backdrop click. */
export function Modal({ title, onClose, children, className = '' }: { title?: ReactNode; onClose: () => void; children: ReactNode; className?: string }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', h)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = prev }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4" onMouseDown={onClose} role="dialog" aria-modal="true">
      <div className={`animate-pop max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] bg-white p-4 shadow-2xl sm:rounded-[2rem] sm:p-5 ${className}`} onMouseDown={(e) => e.stopPropagation()}>
        {title !== undefined && (
          <div className="relative mb-3 flex min-h-11 items-center justify-center px-12">
            <h2 className="text-center text-lg">{title}</h2>
            <CloseButton onClick={onClose} className="absolute right-0 top-0" />
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export function CloseButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button onClick={onClick} aria-label="Close" className={`flex h-11 w-11 items-center justify-center rounded-full border-2 border-slate-100 bg-white text-xl text-slate-600 shadow-sm hover:bg-slate-50 ${className}`}>✕</button>
  )
}

/** Round icon button with a border, used in the top bar and on profiles. */
export function IconButton({ label, children, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button {...p} aria-label={label} title={label}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-slate-100 bg-white text-lg hover:bg-slate-50 sm:h-11 sm:w-11 ${className}`}>
      {children}
    </button>
  )
}

/** Horizontal scroller that becomes swipeable on phones. */
export function Shelf({ children }: { children: ReactNode }) {
  return <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:-mx-1 lg:px-1">{children}</div>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-lg font-black sm:text-xl">{children}</h2>
      {action && <div className="text-sm font-bold text-slate-600">{action}</div>}
    </div>
  )
}
