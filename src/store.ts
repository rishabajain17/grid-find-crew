import type { AppState, CheckIn, Habit, Member } from './types'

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

export function pointsForCheckIn(state: AppState, habit: Habit, late: boolean): number {
  const you = state.members.find((m) => m.isYou)!
  const streak = streakFor(state, you.id, habit.id)
  const base = late ? Math.floor(habit.points / 2) : habit.points
  return Math.round(base * multiplierFor(streak + 1))
}

// ---------- seed data ----------

const YOU: Member = { id: 'you', name: 'Rishab', emoji: '🦁', color: '#f59e0b', isYou: true }

const FRIENDS: Member[] = [
  { id: 'aditi', name: 'Aditi', emoji: '🐬', color: '#38bdf8' },
  { id: 'karan', name: 'Karan', emoji: '🐺', color: '#a78bfa' },
  { id: 'meera', name: 'Meera', emoji: '🦊', color: '#fb7185' },
  { id: 'dev', name: 'Dev', emoji: '🐢', color: '#34d399' },
]

const SEED_HABITS: Habit[] = [
  { id: 'h-wake', title: 'Wake up by 6:00 AM', emoji: '⏰', points: 50, windowStart: '05:30', windowEnd: '06:10', proof: 'photo' },
  { id: 'h-shower', title: 'Cold shower', emoji: '🧊', points: 40, windowStart: '06:00', windowEnd: '07:30', proof: 'check' },
  { id: 'h-meditate', title: 'Meditate 10 min', emoji: '🧘', points: 30, windowStart: '06:00', windowEnd: '08:00', proof: 'check' },
  { id: 'h-steps', title: '10,000 steps', emoji: '👟', points: 40, proof: 'photo' },
  { id: 'h-sugar', title: 'No added sugar', emoji: '🚫', points: 30, proof: 'check' },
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

export function seedState(): AppState {
  return {
    crewName: 'Sunrise Club',
    members: [YOU, ...FRIENDS],
    habits: SEED_HABITS,
    checkIns: seedCheckIns(),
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

const KEY = 'streaksquad-v1'

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as AppState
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
