export type SourceKind = 'notes' | 'pdf' | 'pptx' | 'youtube' | 'import' | 'manual' | 'shared' | 'sample'

export interface Card {
  id: string
  front: string
  back: string
}

export interface QuizQuestion {
  id: string
  prompt: string
  choices: string[]
  answer: number
  explanation?: string
  cardId?: string
}

export interface Deck {
  id: string
  title: string
  description: string
  subject: string
  source: { kind: SourceKind; name?: string }
  cards: Card[]
  quiz: QuizQuestion[]
  createdAt: number
  updatedAt: number
  isPublic?: boolean
  ownerId?: string
}

/** SM-2 scheduling state for one card. */
export interface CardProgress {
  cardId: string
  deckId: string
  ease: number
  interval: number
  reps: number
  lapses: number
  due: number
}

export interface Profile {
  name: string
  username: string
  avatar: string
  /** Custom photo as a small JPEG data URL; empty when using an animal avatar. */
  avatarUrl: string
  school: string
  program: string
  yearLevel: string
  coins: number
  xp: number
  streak: number
  bestStreak: number
  lastStudyDay: string | null
  dailyGoal: number
  history: Record<string, number>
}

export interface GeneratedSet {
  cards: Card[]
  quiz: QuizQuestion[]
  title?: string
  engine: 'ai' | 'local'
}
