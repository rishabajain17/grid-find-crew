import { useState } from 'react'
import type { AppState, ProofType, TrackerKind } from '../types'
import { fmtTime, uid } from '../store'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
}

function AddTracker({ state, setState }: Props) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [emoji, setEmoji] = useState('📊')
  const [unit, setUnit] = useState('times')
  const [kind, setKind] = useState<TrackerKind>('limit')
  const [target, setTarget] = useState(2)
  const [points, setPoints] = useState(30)
  const you = state.members.find((m) => m.isYou)!

  function add() {
    if (!title.trim()) return
    setState((s) => ({
      ...s,
      trackers: [
        ...s.trackers,
        { id: uid(), title: title.trim(), emoji: emoji || '📊', unit, kind, target, step: 1, points: kind === 'goal' ? points : 0 },
      ],
      feed: [
        { id: uid(), memberId: you.id, when: 'today', text: `added a new tracker: ${emoji} ${title.trim()} (${kind} ${target} ${unit})` },
        ...s.feed,
      ],
    }))
    setTitle('')
    setOpen(false)
  }

  if (!open) return <button className="btn ghost" onClick={() => setOpen(true)}>+ Add tracker</button>
  return (
    <div className="card form">
      <div className="form-row">
        <label className="grow">Tracker
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Screen time" />
        </label>
        <label className="narrow">Emoji
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} />
        </label>
      </div>
      <div className="form-row">
        <label>Type
          <select value={kind} onChange={(e) => setKind(e.target.value as TrackerKind)}>
            <option value="limit">Limit (stay under)</option>
            <option value="goal">Goal (reach it)</option>
          </select>
        </label>
        <label>{kind === 'goal' ? 'Target' : 'Max/day'}
          <input type="number" value={target} onChange={(e) => setTarget(Number(e.target.value) || 0)} />
        </label>
        <label>Unit
          <input value={unit} onChange={(e) => setUnit(e.target.value)} />
        </label>
      </div>
      {kind === 'goal' && (
        <label>Game points on goal
          <input type="number" value={points} onChange={(e) => setPoints(Number(e.target.value) || 0)} />
        </label>
      )}
      <div className="form-row">
        <button className="btn primary" onClick={add}>Add tracker</button>
        <button className="btn ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  )
}

export default function Rules({ state, setState }: Props) {
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [emoji, setEmoji] = useState('✨')
  const [points, setPoints] = useState(30)
  const [proof, setProof] = useState<ProofType>('check')
  const [hasWindow, setHasWindow] = useState(false)
  const [start, setStart] = useState('06:00')
  const [end, setEnd] = useState('07:00')
  const you = state.members.find((m) => m.isYou)!

  function addHabit() {
    if (!title.trim()) return
    setState((s) => ({
      ...s,
      habits: [
        ...s.habits,
        {
          id: uid(), title: title.trim(), emoji: emoji || '✨', points, proof,
          windowStart: hasWindow ? start : undefined,
          windowEnd: hasWindow ? end : undefined,
        },
      ],
      feed: [
        { id: uid(), memberId: you.id, when: 'today', text: `proposed a new crew rule: ${emoji} ${title.trim()} (${points} pts) — auto-approved in this demo` },
        ...s.feed,
      ],
    }))
    setTitle(''); setAdding(false)
  }

  function removeHabit(id: string) {
    setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }))
  }

  return (
    <div className="stack">
      <div className="row-between">
        <h2 className="section-title">Crew rules</h2>
        <button className="btn primary" onClick={() => setAdding((a) => !a)}>{adding ? 'Cancel' : '+ Add rule'}</button>
      </div>
      <p className="hint">
        The crew decides the game — nothing is imposed by the app. Each rule sets what counts,
        when the check-in window is, how many points it's worth, and what proof is needed.
        In production, changes need a majority vote from the crew; here they apply instantly.
      </p>

      {adding && (
        <div className="card form">
          <div className="form-row">
            <label className="grow">Habit
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Read 20 pages" />
            </label>
            <label className="narrow">Emoji
              <input value={emoji} onChange={(e) => setEmoji(e.target.value)} />
            </label>
          </div>
          <div className="form-row">
            <label>Points
              <input type="number" value={points} onChange={(e) => setPoints(Number(e.target.value) || 0)} />
            </label>
            <label>Proof
              <select value={proof} onChange={(e) => setProof(e.target.value as ProofType)}>
                <option value="check">Honor check ✓</option>
                <option value="photo">Photo 📸</option>
              </select>
            </label>
          </div>
          <label className="check-row">
            <input type="checkbox" checked={hasWindow} onChange={(e) => setHasWindow(e.target.checked)} />
            Time window (check-in only counts inside it)
          </label>
          {hasWindow && (
            <div className="form-row">
              <label>Opens
                <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
              </label>
              <label>Closes
                <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
              </label>
            </div>
          )}
          <button className="btn primary" onClick={addHabit}>Propose rule</button>
        </div>
      )}

      {state.habits.map((h) => (
        <div key={h.id} className="card habit">
          <div className="habit-emoji">{h.emoji}</div>
          <div className="habit-body">
            <div className="habit-title">{h.title}</div>
            <div className="habit-meta">
              {h.points} pts · {h.proof === 'photo' ? '📸 photo proof' : '✓ honor check'}
              {h.windowStart && h.windowEnd && ` · window ${fmtTime(h.windowStart)}–${fmtTime(h.windowEnd)}`}
            </div>
          </div>
          <button className="btn ghost danger" onClick={() => removeHabit(h.id)}>Remove</button>
        </div>
      ))}

      <h2 className="section-title">Trackers</h2>
      <p className="hint">
        Countable habits. <b>Goals</b> pay game points when you hit the target;
        <b> limits</b> protect your 🌿 wellness — go over and it drops, publicly.
        Track anything a number can capture: steps, coffee, beers, screen time,
        impulse spending (card-feed auto-tracking is on the roadmap).
      </p>
      {state.trackers.map((t) => (
        <div key={t.id} className="card habit">
          <div className="habit-emoji">{t.emoji}</div>
          <div className="habit-body">
            <div className="habit-title">{t.title}</div>
            <div className="habit-meta">
              {t.kind === 'goal' ? `goal ≥ ${t.target.toLocaleString()}` : `limit ≤ ${t.target.toLocaleString()}`} {t.unit}
              {t.kind === 'goal' && ` · +${t.points} pts on goal`}
              {t.auto && ` · 🔗 ${t.auto}`}
            </div>
          </div>
          <button
            className="btn ghost danger"
            onClick={() => setState((s) => ({ ...s, trackers: s.trackers.filter((x) => x.id !== t.id) }))}
          >
            Remove
          </button>
        </div>
      ))}
      <AddTracker state={state} setState={setState} />

      <h2 className="section-title">Connected sources</h2>
      <p className="hint">
        The honesty engine. A connected source verifies check-ins with real data — sleep and
        wake time from your watch, steps and distance from your phone, runs from Strava,
        venue check-ins from GPS. ⌚ Verified check-ins earn a <b>+20% honesty bonus</b>;
        honor-system check-ins can be ⚑ flagged by the crew.
      </p>
      <div className="card">
        {state.sources.map((src) => (
          <div key={src.id} className="lb-row">
            <div className="habit-emoji">{src.emoji}</div>
            <div className="lb-body">
              <div className="lb-name">{src.name}</div>
              <div className="habit-meta">{src.detail}</div>
            </div>
            <button
              className={`btn ${src.connected ? 'ghost' : 'primary'}`}
              onClick={() =>
                setState((s) => ({
                  ...s,
                  sources: s.sources.map((x) => (x.id === src.id ? { ...x, connected: !x.connected } : x)),
                }))
              }
            >
              {src.connected ? '✓ Connected' : 'Connect'}
            </button>
          </div>
        ))}
      </div>

      <h2 className="section-title">Members</h2>
      <div className="card">
        {state.members.map((m) => (
          <div key={m.id} className="lb-row compact">
            <div className="avatar sm" style={{ background: m.color }}>{m.emoji}</div>
            <div className="lb-body"><div className="lb-name">{m.name}{m.isYou ? ' (you)' : ''}</div></div>
          </div>
        ))}
        <button className="btn ghost" onClick={() => alert('In the real app this generates an invite link. Crews are capped at 5 so accountability stays personal.')}>
          + Invite a friend
        </button>
      </div>
    </div>
  )
}
