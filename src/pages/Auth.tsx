import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { AuthMessage, cloud, useCloud } from '../lib/cloud'
import Logo from '../components/Logo'

type Mode = 'signup' | 'signin'
type Err = { text: string; suggestSignIn: boolean } | null

/** Lowercase; spaces, dashes and dots become _; anything else outside a–z 0–9 _ is dropped; max 20. */
const cleanUsername = (raw: string) => raw.toLowerCase().replace(/[\s.-]/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 20)

/** Only allow redirects back into this app, never to another site. */
function safeNext(raw: string | null) {
  return raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/auth') ? raw : '/'
}

export default function Auth() {
  const [params] = useSearchParams()
  const ref = params.get('ref') ?? undefined
  const next = safeNext(params.get('next'))
  const { ready, session } = useCloud()
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signin' ? 'signin' : 'signup')
  const [f, setF] = useState({ email: '', password: '', username: '', name: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Err>(null)

  if (!cloud.enabled) return <Navigate to="/" replace />
  // A successful sign-up or sign-in sets the session, which lands here and enters the app.
  if (session) return <Navigate to={next} replace />

  const switchMode = (m: Mode) => { setMode(m); setError(null) }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const email = f.email.trim().toLowerCase()
      if (mode === 'signup') {
        if (!/^[a-z0-9_]{3,20}$/.test(f.username)) throw new Error('Username must be 3–20 characters: lowercase letters, numbers or _ (example: rhia_fe).')
        if (f.password.length < 6) throw new Error('Password must be at least 6 characters')
        if (await cloud.usernameTaken(f.username)) throw new Error('That username is taken. Try another one.')
        await cloud.signUp(email, f.password, f.username, f.name.trim() || f.username, ref)
      } else {
        await cloud.signIn(email, f.password)
      }
    } catch (err) {
      setError({ text: (err as Error).message, suggestSignIn: err instanceof AuthMessage && err.suggestSignIn })
    } finally {
      setBusy(false)
    }
  }

  const signup = mode === 'signup'
  const input = 'w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 font-bold outline-none focus:border-brand-500'

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md animate-pop rounded-[2rem] bg-white p-7 shadow-xl shadow-slate-300/40 sm:p-9">
        <div className="flex items-center justify-center gap-2">
          <Logo size={34} /><span className="text-xl font-black tracking-tight">StudyDeck</span>
        </div>

        <h1 className="mt-6 text-center text-3xl font-black">{signup ? "Let's get started!" : 'Welcome back!'}</h1>
        {ref && signup && <p className="mt-2 text-center text-sm font-bold text-brand-700">Invited by @{ref}: you both get 100 coins 🎉</p>}

        <div className="mt-6 grid grid-cols-2 rounded-full bg-slate-100 p-1" role="tablist">
          {(['signup', 'signin'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
              className={`rounded-full py-2.5 font-extrabold transition ${mode === m ? 'bg-white shadow' : 'text-slate-500 hover:text-slate-700'}`}>
              {m === 'signup' ? 'Sign up' : 'Sign in'}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-6 space-y-3">
          {signup && <>
            <input className={input} placeholder="Your name" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <div>
              <input className={input} required placeholder="Username" autoComplete="username" value={f.username} aria-describedby="username-hint"
                onChange={(e) => setF({ ...f, username: cleanUsername(e.target.value) })} />
              <p id="username-hint" className="mt-1 px-2 text-xs text-slate-400">Letters, numbers and _ only (3–20)</p>
            </div>
          </>}
          <input className={input} type="email" required placeholder="Email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <input className={input} type="password" required placeholder={signup ? 'Password (6+ characters)' : 'Password'}
            autoComplete={signup ? 'new-password' : 'current-password'} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <button className="flex w-full items-center justify-center rounded-full bg-brand-600 px-5 py-3.5 font-extrabold text-white transition hover:bg-brand-700 disabled:opacity-60"
            disabled={busy || !ready}>
            {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {error && (
          <div role="alert" className="mt-4 rounded-2xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">
            <p>{error.text}</p>
            {signup && error.suggestSignIn && (
              <button type="button" onClick={() => switchMode('signin')}
                className="mt-3 rounded-full bg-white px-4 py-2 font-extrabold text-rose-700 shadow-sm hover:bg-rose-100">
                Sign in instead
              </button>
            )}
          </div>
        )}

        <p className="mt-6 text-center text-sm font-bold text-slate-500">
          {signup ? 'Already have an account? ' : 'New to StudyDeck? '}
          <button type="button" onClick={() => switchMode(signup ? 'signin' : 'signup')} className="text-brand-700 hover:underline">
            {signup ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </div>
    </div>
  )
}
