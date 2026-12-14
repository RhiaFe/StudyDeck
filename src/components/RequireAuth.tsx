import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { cloud, useCloud } from '../lib/cloud'
import Logo from './Logo'

/**
 * With a database configured, every page needs an account: visitors without one
 * are sent to the sign-up screen and come back here afterwards.
 * Without a database (offline mode) the app stays open on this device.
 */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const { ready, session } = useCloud()
  const loc = useLocation()
  if (!cloud.enabled) return children
  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-100" role="status" aria-label="Loading">
        <div className="animate-pulse"><Logo size={56} /></div>
      </div>
    )
  }
  if (!session) {
    const here = loc.pathname + loc.search + loc.hash
    return <Navigate to={here === '/' ? '/auth' : `/auth?next=${encodeURIComponent(here)}`} replace />
  }
  return children
}
