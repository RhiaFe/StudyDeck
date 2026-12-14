/**
 * Cloud features (Supabase): accounts, deck sync, public decks, follows, feed,
 * study groups and leaderboards. Everything here is optional: without Supabase
 * configured, `cloud.enabled` is false and the UI shows local-only versions.
 */
import { useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Deck } from './types'
import { hasSupabase } from './config'
import { getClient } from './supabase'
import { actions, getState, subscribe as subscribeStore } from './store'
import { isUuid, uid } from './id'
import { levelOf } from './gamify'

export interface PublicProfile {
  id: string
  username: string
  display_name: string
  avatar: string
  avatar_url: string
  school: string
  program: string
  year_level: string
  xp: number
  coins: number
  streak: number
  best_streak: number
}
export interface PublicDeck {
  id: string
  owner: string
  title: string
  subject: string
  description: string
  card_count: number
  copies: number
  updated_at: string
  profiles?: Pick<PublicProfile, 'username' | 'display_name' | 'avatar' | 'avatar_url' | 'school'>
}
export interface Activity {
  id: number
  user_id: string
  kind: 'deck_published' | 'level_up' | 'streak' | 'joined' | 'group_created'
  data: Record<string, string | number>
  created_at: string
  profiles?: Pick<PublicProfile, 'username' | 'display_name' | 'avatar' | 'avatar_url'>
}
export interface Group {
  id: string
  name: string
  description: string
  owner: string
  join_code: string
  created_at: string
}

interface CloudState { ready: boolean; session: Session | null; me: PublicProfile | null }
let cs: CloudState = { ready: !hasSupabase, session: null, me: null }
const listeners = new Set<() => void>()
const setCs = (patch: Partial<CloudState>) => { cs = { ...cs, ...patch }; listeners.forEach((l) => l()) }
export const useCloud = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => cs, () => cs)

async function db() {
  const c = await getClient()
  if (!c) throw new Error('Cloud features are not configured')
  return c
}
function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}
const PROFILE_COLS = 'id,username,display_name,avatar,avatar_url,school,program,year_level,xp,coins,streak,best_streak'
const DECK_COLS = 'id,owner,title,subject,description,card_count,copies,updated_at,profiles(username,display_name,avatar,avatar_url,school)'

// ───────────── session + sync ─────────────
let pushedAt: Record<string, number> = {}
let knownIds = new Set<string>()
let pushTimer: ReturnType<typeof setTimeout> | undefined
let lastLevel = 0

export async function initCloud() {
  const c = await getClient()
  if (!c) return
  const { data } = await c.auth.getSession()
  await onSession(data.session)
  c.auth.onAuthStateChange((_e, session) => {
    if (session?.user.id !== cs.session?.user.id) void onSession(session)
    else setCs({ session })
  })
  subscribeStore(() => {
    if (!cs.session) return
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => void push().catch(() => {}), 1200)
  })
}

async function onSession(session: Session | null) {
  setCs({ session, ready: true, me: null })
  if (!session) return
  const c = await db()
  const me = check(await c.from('profiles').select(PROFILE_COLS).eq('id', session.user.id).single()) as PublicProfile
  // A different account signed in on this device: start from a clean slate, not their data.
  if (getState().profile.username && getState().profile.username !== me.username) actions.resetAll()
  const local = getState().profile
  // Keep whichever side has more progress, then mirror the account identity locally.
  actions.updateProfile({
    name: me.display_name || local.name, username: me.username, avatar: me.avatar, avatarUrl: me.avatar_url ?? '', school: me.school,
    program: me.program, yearLevel: me.year_level,
    ...(me.xp > local.xp ? { xp: me.xp, coins: me.coins, streak: me.streak, bestStreak: me.best_streak } : {}),
  })
  setCs({ me })
  lastLevel = levelOf(getState().profile.xp)
  await pull()
  await push()
}

async function pull() {
  const c = await db()
  const rows = check(await c.from('decks').select('*').eq('owner', cs.session!.user.id)) as Array<{
    id: string; title: string; subject: string; description: string; is_public: boolean
    cards: Deck['cards']; quiz: Deck['quiz']; created_at: string; updated_at: string
  }>
  const local = getState().decks
  const byId = new Map(local.map((d) => [d.id, d]))
  for (const r of rows) {
    const updated = Date.parse(r.updated_at)
    const mine = byId.get(r.id)
    if (!mine || mine.updatedAt < updated) {
      byId.set(r.id, {
        id: r.id, title: r.title, subject: r.subject, description: r.description, cards: r.cards, quiz: r.quiz,
        isPublic: r.is_public, ownerId: cs.session!.user.id, source: mine?.source ?? { kind: 'shared' },
        createdAt: Date.parse(r.created_at), updatedAt: updated,
      })
    }
    // the cloud copy is at `updated`; a newer local edit (if any) gets pushed next
    pushedAt[r.id] = updated
  }
  actions.replaceDecks([...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt))
  knownIds = new Set(getState().decks.map((d) => d.id))
}

/** Pushes profile stats and changed decks; deletes decks removed locally. */
async function push() {
  if (!cs.session) return
  const c = await db()
  const uidNow = cs.session.user.id
  const { profile, decks } = getState()
  const stats = { display_name: profile.name.slice(0, 40), avatar: profile.avatar, avatar_url: profile.avatarUrl, school: profile.school, program: profile.program,
    year_level: profile.yearLevel, xp: profile.xp, coins: profile.coins, streak: profile.streak, best_streak: profile.bestStreak,
    updated_at: new Date().toISOString() }
  const me = check(await c.from('profiles').update(stats).eq('id', uidNow).select(PROFILE_COLS).single()) as PublicProfile
  setCs({ me })

  const lvl = levelOf(profile.xp)
  if (lastLevel && lvl > lastLevel) void post('level_up', { level: lvl })
  lastLevel = lvl

  const ids = new Set(decks.map((d) => d.id))
  const removed = [...knownIds].filter((id) => !ids.has(id) && isUuid(id))
  if (removed.length) check(await c.from('decks').delete().in('id', removed).eq('owner', uidNow))
  knownIds = ids

  const changed = decks.filter((d) => isUuid(d.id) && (d.ownerId ?? uidNow) === uidNow && (pushedAt[d.id] ?? 0) < d.updatedAt)
  if (changed.length) {
    check(await c.from('decks').upsert(changed.map((d) => ({
      id: d.id, owner: uidNow, title: d.title.slice(0, 120) || 'Untitled', subject: d.subject, description: d.description,
      is_public: !!d.isPublic, cards: d.cards, quiz: d.quiz, updated_at: new Date(d.updatedAt).toISOString(),
    }))))
    changed.forEach((d) => (pushedAt[d.id] = d.updatedAt))
  }
}

async function post(kind: Activity['kind'], data: Activity['data']) {
  if (!cs.session) return
  const c = await db()
  await c.from('activities').insert({ user_id: cs.session.user.id, kind, data })
}

// ───────────── auth ─────────────
const CONFIRM_EMAIL_ON = 'Supabase is still asking for email confirmation. Turn off "Confirm email" in Supabase → Authentication → Sign In / Providers → Email.'

/** An auth error in plain words. `suggestSignIn` means the email probably already has an account. */
export class AuthMessage extends Error {
  readonly suggestSignIn: boolean
  constructor(message: string, suggestSignIn = false) { super(message); this.suggestSignIn = suggestSignIn }
}

/** Turns a Supabase auth error into plain words, and logs the original for debugging. */
function friendly(error: { message: string; status?: number; code?: string }) {
  console.warn('Supabase auth error:', error)
  const { message, status, code } = error
  if (status === 429 || /rate limit/i.test(message))
    return new AuthMessage("Supabase tried to send an email and hit its limit. This happens when 'Confirm email' is still ON, or this email was already used to sign up. Try Sign in instead, or turn off Confirm email in Supabase → Authentication → Sign In / Providers → Email and click Save.", true)
  if (/already registered/i.test(message)) return new AuthMessage('That email already has an account. Switch to Sign in.', true)
  if (/invalid login credentials/i.test(message)) return new AuthMessage('Wrong email or password.')
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message))
    return new AuthMessage("This account isn't confirmed. In Supabase SQL Editor run: update auth.users set email_confirmed_at = now() where email_confirmed_at is null;")
  return new AuthMessage(message)
}

export const cloud = {
  enabled: hasSupabase,

  /** True when a profile already uses this username (profiles are readable before signing in). */
  async usernameTaken(username: string) {
    const c = await db()
    return !!check(await c.from('profiles').select('id').eq('username', username.toLowerCase()).maybeSingle())
  },
  async signUp(email: string, password: string, username: string, displayName: string, ref?: string) {
    const c = await db()
    const res = await c.auth.signUp({ email, password, options: { data: { username: username.toLowerCase(), display_name: displayName, ref } } })
    if (res.error) throw friendly(res.error)
    if (!res.data.session) throw new AuthMessage(CONFIRM_EMAIL_ON)
  },
  async signIn(email: string, password: string): Promise<void> {
    const c = await db()
    const res = await c.auth.signInWithPassword({ email, password })
    if (res.error) throw friendly(res.error)
  },
  async signOut() {
    const c = await db()
    await c.auth.signOut()
    pushedAt = {}; knownIds = new Set()
    // Don't leave this account's decks and progress on the device for the next person.
    actions.resetAll()
  },

  // ───────────── profiles & follows ─────────────
  async profileByUsername(username: string) {
    const c = await db()
    return check(await c.from('profiles').select(PROFILE_COLS).eq('username', username.toLowerCase()).maybeSingle()) as PublicProfile | null
  },
  async followCounts(id: string) {
    const c = await db()
    const [a, b] = await Promise.all([
      c.from('follows').select('*', { count: 'exact', head: true }).eq('following', id),
      c.from('follows').select('*', { count: 'exact', head: true }).eq('follower', id),
    ])
    return { followers: a.count ?? 0, following: b.count ?? 0 }
  },
  async followingIds(): Promise<string[]> {
    if (!cs.session) return []
    const c = await db()
    return (check(await c.from('follows').select('following').eq('follower', cs.session.user.id)) as { following: string }[]).map((r) => r.following)
  },
  async follow(id: string) {
    const c = await db()
    check(await c.from('follows').insert({ follower: cs.session!.user.id, following: id }))
  },
  async unfollow(id: string) {
    const c = await db()
    check(await c.from('follows').delete().eq('follower', cs.session!.user.id).eq('following', id))
  },
  async searchPeople(q: string) {
    const c = await db()
    const term = q.replace(/[%,()]/g, '').trim()
    if (!term) return []
    return check(await c.from('profiles').select(PROFILE_COLS).or(`username.ilike.%${term}%,display_name.ilike.%${term}%`).limit(20)) as PublicProfile[]
  },
  /** Classmates from the same school first, then the most active learners. */
  async suggestions(limit = 6) {
    const c = await db()
    const me = cs.me
    const skip = new Set([...(await cloud.followingIds()), me?.id ?? ''])
    const pick = (rows: PublicProfile[]) => rows.filter((r) => !skip.has(r.id))
    let out: PublicProfile[] = []
    if (me?.school) out = pick(check(await c.from('profiles').select(PROFILE_COLS).ilike('school', me.school).order('xp', { ascending: false }).limit(30)) as PublicProfile[])
    if (out.length < limit) {
      const more = pick(check(await c.from('profiles').select(PROFILE_COLS).order('xp', { ascending: false }).limit(30)) as PublicProfile[])
      out = [...out, ...more.filter((m) => !out.some((o) => o.id === m.id))]
    }
    return out.slice(0, limit)
  },

  // ───────────── leaderboards ─────────────
  async friendsLeaderboard() {
    const c = await db()
    const ids = [...(await cloud.followingIds()), cs.session!.user.id]
    return check(await c.from('profiles').select(PROFILE_COLS).in('id', ids).order('xp', { ascending: false }).limit(50)) as PublicProfile[]
  },
  async schoolLeaderboard(school: string) {
    const c = await db()
    return check(await c.from('profiles').select(PROFILE_COLS).ilike('school', school).order('xp', { ascending: false }).limit(50)) as PublicProfile[]
  },

  // ───────────── public decks ─────────────
  async publicDecks(q = '') {
    const c = await db()
    let query = c.from('decks').select(DECK_COLS).eq('is_public', true).order('updated_at', { ascending: false }).limit(48)
    const term = q.replace(/[%,()]/g, '').trim()
    if (term) query = query.or(`title.ilike.%${term}%,subject.ilike.%${term}%,description.ilike.%${term}%`)
    return check(await query) as unknown as PublicDeck[]
  },
  async decksOf(ownerId: string) {
    const c = await db()
    return check(await c.from('decks').select(DECK_COLS).eq('owner', ownerId).order('updated_at', { ascending: false })) as unknown as PublicDeck[]
  },
  /** Copies a deck someone else owns into the local library (and, via sync, into the cloud). */
  async copyDeck(id: string): Promise<string> {
    const c = await db()
    const r = check(await c.from('decks').select('*').eq('id', id).single()) as {
      title: string; subject: string; description: string; cards: Deck['cards']; quiz: Deck['quiz']
    }
    const newId = uid()
    actions.saveDeck({
      id: newId, title: r.title, subject: r.subject, description: r.description,
      cards: r.cards.map((x) => ({ ...x, id: uid() })), quiz: r.quiz.map((x) => ({ ...x, id: uid(), cardId: undefined })),
      source: { kind: 'shared' }, createdAt: Date.now(), updatedAt: Date.now(),
    })
    void c.rpc('count_deck_copy', { p_deck: id })
    return newId
  },
  async setPublic(deck: Deck, isPublic: boolean) {
    actions.saveDeck({ ...deck, isPublic })
    if (isPublic && cs.session) void post('deck_published', { deck: deck.id, title: deck.title, cards: deck.cards.length })
  },

  // ───────────── feed ─────────────
  async feed() {
    const c = await db()
    const ids = [...(await cloud.followingIds()), cs.session!.user.id]
    return check(await c.from('activities').select('*,profiles(username,display_name,avatar,avatar_url)').in('user_id', ids)
      .order('created_at', { ascending: false }).limit(40)) as unknown as Activity[]
  },

  // ───────────── study groups ─────────────
  async myGroups() {
    const c = await db()
    return check(await c.from('study_groups').select('*').order('created_at', { ascending: false })) as Group[]
  },
  async createGroup(name: string, description: string) {
    const c = await db()
    const g = check(await c.rpc('create_group', { p_name: name, p_description: description })) as Group
    void post('group_created', { name })
    return g
  },
  async joinGroup(code: string) {
    const c = await db()
    return check(await c.rpc('join_group', { p_code: code })) as Group
  },
  async group(id: string) {
    const c = await db()
    const [g, members, decks] = await Promise.all([
      c.from('study_groups').select('*').eq('id', id).single(),
      c.from('group_members').select(`role,profiles(${PROFILE_COLS})`).eq('group_id', id),
      c.from('group_decks').select(`deck_id,decks(${DECK_COLS})`).eq('group_id', id),
    ])
    return {
      group: check(g) as Group,
      members: (check(members) as unknown as { role: string; profiles: PublicProfile }[])
        .map((m) => ({ ...m.profiles, role: m.role })).sort((a, b) => b.xp - a.xp),
      decks: (check(decks) as unknown as { decks: PublicDeck }[]).map((d) => d.decks).filter(Boolean),
    }
  },
  async shareToGroup(groupId: string, deckId: string) {
    await push() // make sure the deck exists in the cloud first
    const c = await db()
    check(await c.from('group_decks').upsert({ group_id: groupId, deck_id: deckId, shared_by: cs.session!.user.id }))
  },
  async leaveGroup(groupId: string) {
    const c = await db()
    check(await c.from('group_members').delete().eq('group_id', groupId).eq('user_id', cs.session!.user.id))
  },
}
