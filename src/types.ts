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
  /** id of a Source that can auto-verify this habit (e.g. apple-health for wake-up) */
  autoSource?: string
}

export interface Source {
  id: string
  name: string
  emoji: string
  connected: boolean
  detail: string
}

export interface ClubRow {
  name: string
  emoji: string
  color: string
  value: number
  you?: boolean
}

export interface Club {
  id: string
  name: string
  emoji: string
  kind: 'public' | 'private'
  members: number
  joined: boolean
  metric: string
  unit: string
  step: number
  aggregate: number
  aggLabel: string
  /** venue names — presence makes this a 📍 check-in club */
  venues?: string[]
  /** source that auto-imports activity, e.g. Strava */
  source?: string
  board: ClubRow[]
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
  /** auto-verified by a connected source — earns the honesty bonus */
  verified?: boolean
}

export type TrackerKind = 'goal' | 'limit'

export interface Tracker {
  id: string
  title: string
  emoji: string
  unit: string
  kind: TrackerKind
  /** goal: reach at least this; limit: stay at or under this */
  target: number
  step: number
  /** game points awarded when a goal is reached (0 for limits) */
  points: number
  /** future auto-tracking source, e.g. "Google Fit", "Plaid" */
  auto?: string
}

export interface TrackerLog {
  id: string
  trackerId: string
  memberId: string
  dateKey: string
  value: number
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
  trackers: Tracker[]
  trackerLogs: TrackerLog[]
  checkIns: CheckIn[]
  challenges: Challenge[]
  clubs: Club[]
  sources: Source[]
  /** last night, from the connected health source */
  sleep: { hours: number; wokeAt: string; week: number[] }
  feed: FeedEvent[]
  /** "HH:MM" demo-clock override, or null for live time */
  demoTime: string | null
}
