import type { AppState, CheckIn, Club, Habit, Member, Source, Tracker } from './types'

// ---------- time helpers ----------

export function dateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayKey(): string {
  return dateKey(new Date())
}

export function daysAgoKey(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return dateKey(d)
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function nowHHMM(state: AppState): string {
  if (state.demoTime) return state.demoTime
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function fmtTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hr = h % 12 === 0 ? 12 : h % 12
  return `${hr}:${String(m).padStart(2, '0')} ${ampm}`
}

export type WindowStatus = 'open' | 'locked' | 'late' | 'allday'

export function windowStatus(habit: Habit, now: string): WindowStatus {
  if (!habit.windowStart || !habit.windowEnd) return 'allday'
  const n = toMinutes(now)
  if (n < toMinutes(habit.windowStart)) return 'locked'
  if (n <= toMinutes(habit.windowEnd)) return 'open'
  return 'late'
}

// ---------- scoring ----------

export function streakFor(state: AppState, memberId: string, habitId: string): number {
  const days = new Set(
    state.checkIns
      .filter((c) => c.memberId === memberId && c.habitId === habitId)
      .map((c) => c.dateKey),
  )
  let streak = 0
  // count backwards from today; today itself counts if checked
  for (let i = 0; i < 365; i++) {
    const key = daysAgoKey(i)
    if (days.has(key)) {
      streak++
    } else if (i === 0) {
      continue // today not checked yet doesn't break the streak
    } else {
      break
    }
  }
  return streak
}

export function multiplierFor(streak: number): number {
  if (streak >= 7) return 2
  if (streak >= 3) return 1.5
  return 1
}

export function weekKeys(): string[] {
  // current week, Monday-start
  const d = new Date()
  const dow = (d.getDay() + 6) % 7 // Mon=0
  const keys: string[] = []
  for (let i = 0; i <= dow; i++) keys.push(daysAgoKey(dow - i))
  return keys
}

export function weeklyScore(state: AppState, memberId: string): number {
  const keys = new Set(weekKeys())
  return state.checkIns
    .filter((c) => c.memberId === memberId && keys.has(c.dateKey))
    .reduce((sum, c) => sum + c.points, 0)
}

export function pointsForCheckIn(state: AppState, habit: Habit, late: boolean, verified = false): number {
  const you = state.members.find((m) => m.isYou)!
  const streak = streakFor(state, you.id, habit.id)
  let base = late ? Math.floor(habit.points / 2) : habit.points
  // honesty bonus: a source-verified check-in beats any photo or honor claim
  if (verified) base = Math.round(base * 1.2)
  return Math.round(base * multiplierFor(streak + 1))
}

export function sourceById(state: AppState, id?: string): Source | undefined {
  return state.sources.find((s) => s.id === id)
}

export function isConnected(state: AppState, id?: string): boolean {
  return !!sourceById(state, id)?.connected
}

// ---------- wellness & levels ----------

export function trackerValue(state: AppState, memberId: string, trackerId: string, key: string): number {
  return state.trackerLogs
    .filter((l) => l.memberId === memberId && l.trackerId === trackerId && l.dateKey === key)
    .reduce((s, l) => s + l.value, 0)
}

/**
 * Wellness is personal and non-competitive: healthy check-ins and respected
 * limits add to it, blowing past a limit subtracts. Game points never do.
 */
export function wellnessFor(state: AppState, memberId: string, key: string): number {
  const habitIds = new Set(state.habits.map((h) => h.id))
  let score = 0
  for (const c of state.checkIns) {
    if (c.memberId === memberId && c.dateKey === key && habitIds.has(c.habitId)) score += 10
  }
  for (const t of state.trackers) {
    const v = trackerValue(state, memberId, t.id, key)
    if (t.kind === 'goal') {
      if (v >= t.target) score += 15
    } else {
      if (v === 0) score += 10
      else if (v <= t.target) score += 5
      else score -= 5 * (v - t.target)
    }
  }
  return score
}

export function wellnessWeek(state: AppState, memberId: string): number[] {
  const out: number[] = []
  for (let i = 6; i >= 0; i--) out.push(wellnessFor(state, memberId, daysAgoKey(i)))
  return out
}

export const LEVELS = [
  { name: 'Rookie', emoji: '🌱', at: 0 },
  { name: 'Early Bird', emoji: '🐣', at: 400 },
  { name: 'Grinder', emoji: '⚒️', at: 1000 },
  { name: 'Machine', emoji: '🤖', at: 2000 },
  { name: 'Unstoppable', emoji: '⚡', at: 3500 },
  { name: 'Legend', emoji: '👑', at: 5500 },
]

export function lifetimePoints(state: AppState, memberId: string): number {
  return state.checkIns.filter((c) => c.memberId === memberId).reduce((s, c) => s + c.points, 0)
}

export function levelFor(total: number) {
  let idx = 0
  for (let i = 0; i < LEVELS.length; i++) if (total >= LEVELS[i].at) idx = i
  const cur = LEVELS[idx]
  const next = LEVELS[idx + 1]
  const progress = next ? (total - cur.at) / (next.at - cur.at) : 1
  return { idx: idx + 1, ...cur, next, progress: Math.min(1, progress) }
}

// ---------- seed data ----------

const YOU: Member = { id: 'you', name: 'Rishab', emoji: '🦁', color: '#f59e0b', isYou: true }

const FRIENDS: Member[] = [
  { id: 'aditi', name: 'Aditi', emoji: '🐬', color: '#38bdf8' },
  { id: 'karan', name: 'Karan', emoji: '🐺', color: '#a78bfa' },
  { id: 'meera', name: 'Meera', emoji: '🦊', color: '#fb7185' },
  { id: 'dev', name: 'Dev', emoji: '🐢', color: '#34d399' },
]

const SEED_SOURCES: Source[] = [
  { id: 'apple-health', name: 'Apple Health', emoji: '⌚', connected: true, detail: 'sleep, wake time, workouts, heart rate' },
  { id: 'google-fit', name: 'Google Fit', emoji: '📱', connected: true, detail: 'steps, distance, activity' },
  { id: 'strava', name: 'Strava', emoji: '🏃', connected: false, detail: 'runs, rides — auto-logs to clubs' },
  { id: 'location', name: 'Location', emoji: '📍', connected: true, detail: 'venue check-ins: gyms, saunas, courts' },
]

const SEED_CLUBS: Club[] = [
  {
    id: 'cl-run', name: 'Sunrise Run Club', emoji: '🏃', kind: 'public', members: 128, joined: true,
    metric: 'distance this month', unit: 'km', step: 5, aggregate: 12480, aggLabel: 'km together this month',
    source: 'Strava',
    board: [
      { name: 'Priya', emoji: '🐆', color: '#f472b6', value: 118 },
      { name: 'Marcus', emoji: '🦅', color: '#60a5fa', value: 104 },
      { name: 'Aditi', emoji: '🐬', color: '#38bdf8', value: 92 },
      { name: 'Rishab', emoji: '🦁', color: '#f59e0b', value: 61, you: true },
      { name: 'Sana', emoji: '🦉', color: '#a78bfa', value: 44 },
    ],
  },
  {
    id: 'cl-ice', name: 'Polar Plunge Society', emoji: '🧊', kind: 'public', members: 43, joined: true,
    metric: 'check-ins this month', unit: 'plunges', step: 1, aggregate: 312, aggLabel: 'plunges together this month',
    venues: ['Cryo Lab, Indiranagar', 'Arctic Room, Koramangala', 'Home ice barrel'],
    board: [
      { name: 'Wim', emoji: '🐻‍❄️', color: '#7dd3fc', value: 22 },
      { name: 'Rishab', emoji: '🦁', color: '#f59e0b', value: 9, you: true },
      { name: 'Meera', emoji: '🦊', color: '#fb7185', value: 8 },
      { name: 'Tobias', emoji: '🐧', color: '#34d399', value: 5 },
    ],
  },
  {
    id: 'cl-tennis', name: 'Baseline Tennis Club', emoji: '🎾', kind: 'public', members: 67, joined: false,
    metric: 'sessions this month', unit: 'sessions', step: 1, aggregate: 189, aggLabel: 'sessions together this month',
    venues: ['Cubbon Park courts', 'Play Arena, Sarjapur'],
    board: [
      { name: 'Leander', emoji: '🐯', color: '#fbbf24', value: 14 },
      { name: 'Ana', emoji: '🦋', color: '#f472b6', value: 11 },
      { name: 'Dev', emoji: '🐢', color: '#34d399', value: 7 },
    ],
  },
  {
    id: 'cl-cycle', name: 'Century Riders', emoji: '🚴', kind: 'public', members: 89, joined: false,
    metric: 'distance this month', unit: 'km', step: 10, aggregate: 8930, aggLabel: 'km together this month',
    source: 'Strava',
    board: [
      { name: 'Eddy', emoji: '🐐', color: '#fb923c', value: 402 },
      { name: 'Karan', emoji: '🐺', color: '#a78bfa', value: 310 },
      { name: 'Lotte', emoji: '🦩', color: '#f472b6', value: 265 },
    ],
  },
  {
    id: 'cl-sauna', name: 'Sauna Society', emoji: '🔥', kind: 'private', members: 12, joined: false,
    metric: 'check-ins this month', unit: 'sessions', step: 1, aggregate: 96, aggLabel: 'sessions together this month',
    venues: ['Löyly Room, HSR'],
    board: [],
  },
]

const SEED_HABITS: Habit[] = [
  { id: 'h-wake', title: 'Wake up by 6:00 AM', emoji: '⏰', points: 50, windowStart: '05:30', windowEnd: '06:10', proof: 'photo', autoSource: 'apple-health' },
  { id: 'h-shower', title: 'Cold shower', emoji: '🧊', points: 40, windowStart: '06:00', windowEnd: '07:30', proof: 'check' },
  { id: 'h-meditate', title: 'Meditate 10 min', emoji: '🧘', points: 30, windowStart: '06:00', windowEnd: '08:00', proof: 'check' },
  { id: 'h-sugar', title: 'No added sugar', emoji: '🚫', points: 30, proof: 'check' },
]

const SEED_TRACKERS: Tracker[] = [
  { id: 't-steps', title: 'Steps', emoji: '👟', unit: 'steps', kind: 'goal', target: 10000, step: 1000, points: 40, auto: 'Google Fit / Apple Health' },
  { id: 't-coffee', title: 'Coffee', emoji: '☕', unit: 'cups', kind: 'limit', target: 2, step: 1, points: 0 },
  { id: 't-beer', title: 'Beers', emoji: '🍺', unit: 'beers', kind: 'limit', target: 1, step: 1, points: 0 },
  { id: 't-spend', title: 'Impulse spend', emoji: '💳', unit: '₹', kind: 'limit', target: 500, step: 100, points: 0, auto: 'card feed (Plaid / UPI)' },
]

// deterministic pseudo-random so the demo looks alive but stable
function did(memberId: string, habitId: string, day: number): boolean {
  let h = 0
  const s = `${memberId}|${habitId}|${day}`
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h) % 10 < 7 // ~70% completion rate
}

function seedCheckIns(): CheckIn[] {
  const out: CheckIn[] = []
  for (const f of FRIENDS) {
    for (let day = 0; day <= 9; day++) {
      for (const h of SEED_HABITS) {
        // today: friends have only done the morning habits so far
        if (day === 0 && !h.windowStart) continue
        if (!did(f.id, h.id, day)) continue
        out.push({
          id: `seed-${f.id}-${h.id}-${day}`,
          habitId: h.id,
          memberId: f.id,
          dateKey: daysAgoKey(day),
          time: h.windowEnd ?? '21:00',
          points: h.points,
        })
      }
    }
  }
  // your history: solid week, keeps streaks interesting
  for (let day = 1; day <= 6; day++) {
    for (const h of SEED_HABITS) {
      if (did('you', h.id, day) || h.id === 'h-wake') {
        out.push({
          id: `seed-you-${h.id}-${day}`,
          habitId: h.id,
          memberId: 'you',
          dateKey: daysAgoKey(day),
          time: h.windowEnd ?? '21:00',
          points: h.points,
        })
      }
    }
  }
  return out
}

function seedTrackerLogs() {
  const out: AppState['trackerLogs'] = []
  const all = [YOU, ...FRIENDS]
  for (const m of all) {
    for (let day = 0; day <= 7; day++) {
      for (const t of SEED_TRACKERS) {
        // today: only some morning data so there's something to log live
        if (day === 0 && m.isYou) continue
        let h = 0
        const s = `${m.id}|${t.id}|${day}|v`
        for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
        const r = Math.abs(h)
        let value: number
        if (t.kind === 'goal') value = 6000 + (r % 8) * 1000 // 6k–13k steps
        else if (t.id === 't-spend') value = (r % 9) * 100 // ₹0–800
        else value = r % 4 // 0–3 cups/beers
        if (day === 0 && r % 3 === 0) continue
        out.push({ id: `tl-${m.id}-${t.id}-${day}`, trackerId: t.id, memberId: m.id, dateKey: daysAgoKey(day), value })
      }
    }
  }
  return out
}

export function seedState(): AppState {
  return {
    crewName: 'Sunrise Club',
    members: [YOU, ...FRIENDS],
    habits: SEED_HABITS,
    trackers: SEED_TRACKERS,
    trackerLogs: seedTrackerLogs(),
    checkIns: seedCheckIns(),
    clubs: SEED_CLUBS,
    sources: SEED_SOURCES,
    sleep: { hours: 7.2, wokeAt: '05:47', week: [6.4, 7.1, 6.8, 7.5, 5.9, 7.8, 7.2] },
    challenges: [
      {
        id: 'c-cold',
        title: 'Cold Shower Gauntlet',
        emoji: '🥶',
        unit: 'cold showers',
        stake: 200,
        daysLeft: 9,
        joined: true,
        entries: [
          { memberId: 'you', count: 5 },
          { memberId: 'aditi', count: 6 },
          { memberId: 'karan', count: 3 },
          { memberId: 'meera', count: 5 },
          { memberId: 'dev', count: 2 },
        ],
      },
      {
        id: 'c-run',
        title: 'Most KMs in 2 weeks',
        emoji: '🏃',
        unit: 'km',
        stake: 150,
        daysLeft: 12,
        joined: false,
        entries: [
          { memberId: 'aditi', count: 21 },
          { memberId: 'karan', count: 14 },
          { memberId: 'dev', count: 8 },
        ],
      },
    ],
    feed: [
      { id: 'f1', memberId: 'aditi', text: 'checked in ⏰ Wake up by 6:00 AM at 5:52 AM (+50)', when: 'today' },
      { id: 'f2', memberId: 'karan', text: 'hit a 7-day streak on 🧊 Cold shower — 2× multiplier unlocked!', when: 'today' },
      { id: 'f3', memberId: 'meera', text: 'took the lead in 🥶 Cold Shower Gauntlet', when: 'yesterday' },
      { id: 'f4', memberId: 'dev', text: 'missed the ⏰ wake-up window… streak broken 💀', when: 'yesterday' },
    ],
    demoTime: null,
  }
}

// ---------- persistence ----------

const KEY = 'streaksquad-v3'

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (Array.isArray(parsed.trackers) && Array.isArray(parsed.clubs)) return parsed
    }
  } catch {
    /* corrupted state -> reseed */
  }
  return seedState()
}

export function saveState(state: AppState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* photo data can overflow localStorage; prototype accepts the loss */
  }
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}
