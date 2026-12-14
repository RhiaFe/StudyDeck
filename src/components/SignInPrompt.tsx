import { Link } from 'react-router-dom'
import { cloud } from '../lib/cloud'

export default function SignInPrompt({ what }: { what: string }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-slate-200 p-8 text-center">
      <p className="text-4xl">🔑</p>
      <p className="mt-2 text-lg font-black">Sign in to {what}</p>
      {cloud.enabled ? (
        <Link to="/auth" className="mt-4 inline-block rounded-full bg-ink px-6 py-2.5 font-extrabold text-white">Sign in or create an account</Link>
      ) : (
        <p className="mt-1 text-sm text-slate-500">Accounts need the StudyDeck database. Add your Supabase keys to <code>.env</code> (see README).</p>
      )}
    </div>
  )
}
