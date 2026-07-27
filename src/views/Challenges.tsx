import { useState } from 'react'
import type { AppState } from '../types'
import { uid } from '../store'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
}

export default function Challenges({ state, setState }: Props) {
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [unit, setUnit] = useState('reps')
  const [stake, setStake] = useState(100)
  const [days, setDays] = useState(14)
  const byId = Object.fromEntries(state.members.map((m) => [m.id, m]))
  const you = state.members.find((m) => m.isYou)!

  function join(id: string) {
    setState((s) => ({
      ...s,
      challenges: s.challenges.map((c) =>
        c.id === id && !c.joined
          ? { ...c, joined: true, entries: [...c.entries, { memberId: you.id, count: 0 }] }
          : c,
      ),
    }))
  }

  function logProgress(id: string) {
    setState((s) => ({
      ...s,
      challenges: s.challenges.map((c) =>
        c.id === id
          ? {
              ...c,
              entries: c.entries.map((e) =>
                e.memberId === you.id ? { ...e, count: e.count + 1 } : e,
              ),
            }
          : c,
      ),
    }))
  }

  function create() {
    if (!title.trim()) return
    setState((s) => ({
      ...s,
      challenges: [
        {
          id: uid(), title: title.trim(), emoji: '🎯', unit, stake, daysLeft: days,
          joined: true, entries: [{ memberId: you.id, count: 0 }],
        },
        ...s.challenges,
      ],
      feed: [
        { id: uid(), memberId: you.id, when: 'today', text: `started a new challenge: 🎯 ${title.trim()} — ${stake} pts stake, ${days} days. Who's in?` },
        ...s.feed,
      ],
    }))
    setTitle(''); setCreating(false)
  }

  return (
    <div className="stack">
      <div className="row-between">
        <h2 className="section-title">Challenges</h2>
        <button className="btn primary" onClick={() => setCreating((c) => !c)}>
          {creating ? 'Cancel' : '+ New'}
        </button>
      </div>

      {creating && (
        <div className="card form">
          <label>Challenge name
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 100 pushups a day" />
          </label>
          <div className="form-row">
            <label>Unit
              <input value={unit} onChange={(e) => setUnit(e.target.value)} />
            </label>
            <label>Stake (pts)
              <input type="number" value={stake} onChange={(e) => setStake(Number(e.target.value) || 0)} />
            </label>
            <label>Days
              <input type="number" value={days} onChange={(e) => setDays(Number(e.target.value) || 1)} />
            </label>
          </div>
          <button className="btn primary" onClick={create}>Create & invite the crew</button>
        </div>
      )}

      {state.challenges.map((c) => {
        const ranked = [...c.entries].sort((a, b) => b.count - a.count)
        const pot = c.stake * c.entries.length
        const top = ranked[0]?.count || 1
        return (
          <div key={c.id} className="card">
            <div className="row-between">
              <div className="challenge-title">{c.emoji} {c.title}</div>
              <div className="pot">🏆 {pot} pt pot</div>
            </div>
            <div className="challenge-meta">{c.stake} pts stake each · {c.daysLeft} days left · winner takes all</div>
            <div className="challenge-entries">
              {ranked.map((e, i) => {
                const m = byId[e.memberId]
                if (!m) return null
                return (
                  <div key={e.memberId} className="lb-row compact">
                    <div className="lb-rank">{i === 0 ? '🥇' : i + 1}</div>
                    <div className="avatar sm" style={{ background: m.color }}>{m.emoji}</div>
                    <div className="lb-body">
                      <div className="lb-name">{m.name}{m.isYou ? ' (you)' : ''}</div>
                      <div className="lb-bar-track">
                        <div className="lb-bar" style={{ width: `${Math.max(4, (e.count / top) * 100)}%`, background: m.color }} />
                      </div>
                    </div>
                    <div className="lb-score">{e.count} {c.unit}</div>
                  </div>
                )
              })}
            </div>
            {c.joined ? (
              <button className="btn ghost" onClick={() => logProgress(c.id)}>+1 {c.unit} (log today's proof)</button>
            ) : (
              <button className="btn primary" onClick={() => join(c.id)}>Join · stake {c.stake} pts</button>
            )}
          </div>
        )
      })}

      <p className="hint">
        Anyone in the crew can start a challenge with its own metric, stake, and duration.
        In production, progress logs require photo proof and stakes can be real money (with a platform rake) where legal.
      </p>
    </div>
  )
}
