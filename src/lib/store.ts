/**
 * App state persisted in localStorage. A tiny external store consumed with
 * useSyncExternalStore, so every page re-renders on change.
 */
import { useSyncExternalStore } from 'react'
import type { CardProgress, Deck, Profile } from './types'
import { awardXp } from './gamify'
import { review as srsReview, newProgress, type Grade } from './srs'
import { SAMPLE_DECKS } from '../data/samples'

export interface State {
  profile: Profile
  decks: Deck[]
  progress: Record<string, CardProgress>
}

const KEY = 'studydeck:v1'
export const defaultProfile: Profile = { name: '', username: '', avatar: '🦊#4', avatarUrl: '', school: '', program: '', yearLevel: '', coins: 100, xp: 0, streak: 0, bestStreak: 0, lastStudyDay: null, dailyGoal: 50, history: {} }

function load(): State {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
    if (raw) {
      const s = JSON.parse(raw) as State
      return { profile: { ...defaultProfile, ...s.profile }, decks: s.decks ?? [], progress: s.progress ?? {} }
    }
  } catch { /* corrupted storage: start fresh */ }
  return { profile: defaultProfile, decks: SAMPLE_DECKS.slice(0, 1).map((d) => ({ ...d })), progress: {} }
}

let state: State = load()
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* quota or private mode */ }
  listeners.forEach((l) => l())
}

export const getState = () => state
export function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}
export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state), () => select(state))
}

export const actions = {
  setName(name: string) { set({ ...state, profile: { ...state.profile, name } }) },
  updateProfile(patch: Partial<Profile>) { set({ ...state, profile: { ...state.profile, ...patch } }) },
  /** Replaces decks wholesale (used when merging decks pulled from the cloud). */
  replaceDecks(decks: Deck[]) { set({ ...state, decks }) },
  spendCoins(n: number) {
    if (state.profile.coins < n) return false
    set({ ...state, profile: { ...state.profile, coins: state.profile.coins - n } })
    return true
  },
  setDailyGoal(dailyGoal: number) { set({ ...state, profile: { ...state.profile, dailyGoal } }) },
  saveDeck(deck: Deck) {
    const exists = state.decks.some((d) => d.id === deck.id)
    const d = { ...deck, updatedAt: Date.now() }
    set({ ...state, decks: exists ? state.decks.map((x) => (x.id === d.id ? d : x)) : [d, ...state.decks] })
  },
  deleteDeck(id: string) {
    const progress = Object.fromEntries(Object.entries(state.progress).filter(([, p]) => p.deckId !== id))
    set({ ...state, decks: state.decks.filter((d) => d.id !== id), progress })
  },
  gainXp(amount: number) { set({ ...state, profile: awardXp(state.profile, amount) }) },
  grade(deckId: string, cardId: string, grade: Grade, xp: number) {
    const prev = state.progress[cardId] ?? newProgress(cardId, deckId)
    set({
      ...state,
      progress: { ...state.progress, [cardId]: srsReview(prev, grade) },
      profile: awardXp(state.profile, xp),
    })
  },
  resetAll() { localStorage.removeItem(KEY); set(load()) },
  exportBackup: () => JSON.stringify(state, null, 2),
  importBackup(json: string) {
    const s = JSON.parse(json) as State
    if (!Array.isArray(s.decks)) throw new Error('Not a StudyDeck backup')
    set({ profile: { ...defaultProfile, ...s.profile }, decks: s.decks, progress: s.progress ?? {} })
  },
}
