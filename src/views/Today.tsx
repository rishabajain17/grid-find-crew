import { useRef, useState } from 'react'
import type { AppState, Habit, Tracker } from '../types'
import {
  fmtTime, levelFor, lifetimePoints, multiplierFor, nowHHMM, pointsForCheckIn,
  streakFor, todayKey, trackerValue, uid, wellnessFor, windowStatus,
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
  const wellness = wellnessFor(state, you.id, today)
  const total = lifetimePoints(state, you.id)
  const level = levelFor(total)

  function checkIn(habit: Habit, photo?: string) {
    setState((s) => {
      const status = windowStatus(habit, nowHHMM(s))
      const late = status === 'late'
      let pts = pointsForCheckIn(s, habit, late)
      // variable reward: sometimes a check-in pays double
      const lucky = !late && Math.random() < 0.15
      if (lucky) pts *= 2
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
            text: lucky
              ? `checked in ${habit.emoji} ${habit.title} and hit a 🎁 MYSTERY BONUS — 2× points! (+${pts})`
              : `checked in ${habit.emoji} ${habit.title}${late ? ' (late, half points)' : ''} (+${pts})`,
          },
          ...s.feed,
        ],
      }
    })
  }

  function logTracker(t: Tracker, delta: number) {
    setState((s) => {
      const before = trackerValue(s, you.id, t.id, todayKey())
      const after = Math.max(0, before + delta)
      if (after === before) return s
      let next: AppState = {
        ...s,
        trackerLogs: [
          ...s.trackerLogs,
          { id: uid(), trackerId: t.id, memberId: you.id, dateKey: todayKey(), value: after - before },
        ],
      }
      // goal crossed → game points, once per day
      if (t.kind === 'goal' && before < t.target && after >= t.target && t.points > 0) {
        next = {
          ...next,
          checkIns: [
            ...next.checkIns,
            { id: uid(), habitId: t.id, memberId: you.id, dateKey: todayKey(), time: nowHHMM(s), points: t.points },
          ],
          feed: [
            { id: uid(), memberId: you.id, when: 'today', text: `hit the ${t.emoji} ${t.title} goal — ${t.target.toLocaleString()} ${t.unit}! (+${t.points})` },
            ...next.feed,
          ],
        }
      }
      // limit blown → it goes on the feed (the crew sees it)
      if (t.kind === 'limit' && before <= t.target && after > t.target) {
        next = {
          ...next,
          feed: [
            { id: uid(), memberId: you.id, when: 'today', text: `blew the ${t.emoji} ${t.title} limit (${after}/${t.target} ${t.unit}) — wellness takes the hit 📉` },
            ...next.feed,
          ],
        }
      }
      return next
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
        <div className="hero-stats">
          <div className="hero-stat">
            <div className="hero-big">{donePts}</div>
            <div className="hero-label">game pts today</div>
          </div>
          <div className="hero-divider" />
          <div className="hero-stat">
            <div className={`hero-big ${wellness < 0 ? 'neg' : 'well'}`}>{wellness}</div>
            <div className="hero-label">wellness 🌿</div>
          </div>
        </div>
        <div className="level-row">
          <span className="level-name">{level.emoji} Lv {level.idx} · {level.name}</span>
          <div className="level-track"><div className="level-bar" style={{ width: `${level.progress * 100}%` }} /></div>
          {level.next && <span className="level-next">{level.next.at - total} to {level.next.name}</span>}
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

      <h2 className="section-title">Trackers</h2>
      {state.trackers.map((t) => {
        const v = trackerValue(state, you.id, t.id, today)
        const goalHit = t.kind === 'goal' && v >= t.target
        const overLimit = t.kind === 'limit' && v > t.target
        const pct = Math.min(100, (v / t.target) * 100)
        return (
          <div key={t.id} className="card tracker">
            <div className="habit-emoji">{t.emoji}</div>
            <div className="habit-body">
              <div className="habit-title">
                {t.title}
                {goalHit && <span className="chip good">goal hit +{t.points}</span>}
                {overLimit && <span className="chip bad">over limit 📉</span>}
              </div>
              <div className="habit-meta">
                {t.kind === 'goal' ? `goal ≥ ${t.target.toLocaleString()}` : `limit ≤ ${t.target.toLocaleString()}`} {t.unit}
                {t.auto && ` · 🔗 auto via ${t.auto} soon`}
              </div>
              <div className={`lb-bar-track ${overLimit ? 'over' : ''}`}>
                <div
                  className="lb-bar"
                  style={{
                    width: `${Math.max(3, pct)}%`,
                    background: overLimit ? 'var(--red)' : goalHit ? 'var(--green)' : t.kind === 'limit' ? 'var(--accent)' : 'var(--accent-2)',
                  }}
                />
              </div>
            </div>
            <div className="tracker-controls">
              <button className="btn ghost round" onClick={() => logTracker(t, -t.step)}>−</button>
              <div className="tracker-value">
                {v.toLocaleString()}
                <span className="tracker-unit">{t.unit}</span>
              </div>
              <button className="btn primary round" onClick={() => logTracker(t, t.step)}>+</button>
            </div>
          </div>
        )
      })}

      <p className="hint">
        🔒 Locked habits unlock only inside their crew-agreed window; late check-ins earn half points
        (use the 🕐 demo clock, top right, to time-travel). Trackers are countable habits: goals pay
        game points, blown limits drain your 🌿 wellness — and the crew sees it in the feed.
      </p>
    </div>
  )
}
