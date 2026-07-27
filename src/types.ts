export type ProofType = 'check' | 'photo'

export interface Member {
  id: string
  name: string
  emoji: string
  color: string
  isYou?: boolean
}

export interface Habit {
  id: string
  title: string
  emoji: string
  points: number
  /** "HH:MM" — check-in unlocks at this time. Omit for an all-day habit. */
  windowStart?: string
  /** "HH:MM" — full points until this time; after it, late = half points. */
  windowEnd?: string
  proof: ProofType
}

export interface CheckIn {
  id: string
  habitId: string
  memberId: string
  /** "YYYY-MM-DD" */
  dateKey: string
  /** "HH:MM" */
  time: string
  points: number
  late?: boolean
  photo?: string
}

export interface ChallengeEntry {
  memberId: string
  count: number
}

export interface Challenge {
  id: string
  title: string
  emoji: string
  unit: string
  stake: number
  daysLeft: number
  entries: ChallengeEntry[]
  joined: boolean
}

export interface FeedEvent {
  id: string
  memberId: string
  text: string
  when: string
  photo?: string
}

export interface AppState {
  crewName: string
  members: Member[]
  habits: Habit[]
  checkIns: CheckIn[]
  challenges: Challenge[]
  feed: FeedEvent[]
  /** "HH:MM" demo-clock override, or null for live time */
  demoTime: string | null
}
