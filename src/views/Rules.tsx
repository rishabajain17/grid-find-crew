import { useState } from 'react'
import type { AppState, ProofType } from '../types'
import { fmtTime, uid } from '../store'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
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
