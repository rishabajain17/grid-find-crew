import { useRef, useState } from 'react'
import type { AppState, Habit } from '../types'
import {
  fmtTime, multiplierFor, nowHHMM, pointsForCheckIn, streakFor, todayKey, uid, windowStatus,
} from '../store'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
}

export default function Today({ state, setState }: Props) {
  const you = state.members.find((m) => m.isYou)!
  const now = nowHHMM(state)
  const today = todayKey()
  const [photoFor, setPhotoFor] = useState<Habit | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const doneIds = new Set(
    state.checkIns.filter((c) => c.memberId === you.id && c.dateKey === today).map((c) => c.habitId),
  )
  const donePts = state.checkIns
    .filter((c) => c.memberId === you.id && c.dateKey === today)
    .reduce((s, c) => s + c.points, 0)

  function checkIn(habit: Habit, photo?: string) {
    setState((s) => {
      const status = windowStatus(habit, nowHHMM(s))
      const late = status === 'late'
      const pts = pointsForCheckIn(s, habit, late)
      return {
        ...s,
        checkIns: [
          ...s.checkIns,
          {
            id: uid(), habitId: habit.id, memberId: you.id,
            dateKey: todayKey(), time: nowHHMM(s), points: pts, late, photo,
          },
        ],
        feed: [
          {
            id: uid(), memberId: you.id, when: 'today', photo,
            text: `checked in ${habit.emoji} ${habit.title}${late ? ' (late, half points)' : ''} (+${pts})`,
          },
          ...s.feed,
        ],
      }
    })
  }

  function startCheckIn(habit: Habit) {
    if (habit.proof === 'photo') {
      setPhotoFor(habit)
      // let state settle, then open the picker
      setTimeout(() => fileRef.current?.click(), 0)
    } else {
      checkIn(habit)
    }
  }

  function onPhotoPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    const habit = photoFor
    e.target.value = ''
    setPhotoFor(null)
    if (!file || !habit) return
    const reader = new FileReader()
    reader.onload = () => checkIn(habit, String(reader.result))
    reader.readAsDataURL(file)
  }

  return (
    <div className="stack">
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onPhotoPicked} />

      <div className="card hero">
        <div className="hero-big">{donePts} pts</div>
        <div className="hero-sub">
          {doneIds.size}/{state.habits.length} habits done today · streak bonuses active
        </div>
      </div>

      {state.habits.map((h) => {
        const done = doneIds.has(h.id)
        const status = windowStatus(h, now)
        const streak = streakFor(state, you.id, h.id)
        const mult = multiplierFor(streak + 1)
        const potential = pointsForCheckIn(state, h, status === 'late')

        return (
          <div key={h.id} className={`card habit ${done ? 'done' : ''}`}>
            <div className="habit-emoji">{h.emoji}</div>
            <div className="habit-body">
              <div className="habit-title">{h.title}</div>
              <div className="habit-meta">
                {h.windowStart && h.windowEnd
                  ? `window ${fmtTime(h.windowStart)}–${fmtTime(h.windowEnd)}`
                  : 'any time today'}
                {' · '}{h.points} pts
                {h.proof === 'photo' && ' · 📸 proof'}
                {streak > 0 && <span className="streak"> · 🔥 {streak}d{mult > 1 ? ` (${mult}×)` : ''}</span>}
              </div>
            </div>
            {done ? (
              <span className="badge done-badge">✓ done</span>
            ) : status === 'locked' ? (
              <span className="badge locked-badge">🔒 opens {fmtTime(h.windowStart!)}</span>
            ) : (
              <button className={`btn ${status === 'late' ? 'warn' : 'primary'}`} onClick={() => startCheckIn(h)}>
                {status === 'late' ? `Late +${potential}` : h.proof === 'photo' ? `📸 +${potential}` : `✓ +${potential}`}
              </button>
            )}
          </div>
        )
      })}

      <p className="hint">
        🔒 Locked habits unlock only inside their crew-agreed window. After the window closes,
        a late check-in earns half points. Use the 🕐 demo clock (top right) to time-travel.
      </p>
    </div>
  )
}
