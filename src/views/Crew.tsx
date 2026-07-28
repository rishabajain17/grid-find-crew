import type { AppState } from '../types'
import { todayKey, uid, weeklyScore, wellnessFor, wellnessWeek } from '../store'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
}

function Sparkline({ values }: { values: number[] }) {
  const w = 300
  const h = 56
  const min = Math.min(0, ...values)
  const max = Math.max(10, ...values)
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (w - 8) + 4
    const y = h - 6 - ((v - min) / (max - min)) * (h - 12)
    return `${x},${y}`
  })
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="spark">
      <polyline points={pts.join(' ')} fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => {
        const [x, y] = p.split(',').map(Number)
        return <circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 4 : 2.5} fill="var(--green)" />
      })}
    </svg>
  )
}

export default function Crew({ state, setState }: Props) {
  const you = state.members.find((m) => m.isYou)!
  const today = todayKey()
  const ranked = [...state.members]
    .map((m) => ({ m, score: weeklyScore(state, m.id), wellness: wellnessFor(state, m.id, today) }))
    .sort((a, b) => b.score - a.score)
  const top = ranked[0]?.score || 1
  const byId = Object.fromEntries(state.members.map((m) => [m.id, m]))
  const checkedToday = new Set(
    state.checkIns.filter((c) => c.dateKey === today).map((c) => c.memberId),
  )
  const week = wellnessWeek(state, you.id)
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const dow = (new Date().getDay() + 6) % 7
  const labels = Array.from({ length: 7 }, (_, i) => days[(dow - 6 + i + 7) % 7])

  function nudge(memberId: string) {
    const m = byId[memberId]
    setState((s) => ({
      ...s,
      feed: [
        { id: uid(), memberId: you.id, when: 'today', text: `👉 nudged ${m.name} — "the crew is watching, get moving!"` },
        ...s.feed,
      ],
    }))
  }

  function flag(name: string) {
    setState((s) => ({
      ...s,
      feed: [
        { id: uid(), memberId: you.id, when: 'today', text: `⚑ flagged ${name}'s check-in for crew review — 3 of 5 votes invalidates it` },
        ...s.feed,
      ],
    }))
  }

  return (
    <div className="stack">
      <h2 className="section-title">This week's leaderboard</h2>
      <div className="card">
        {ranked.map(({ m, score, wellness }, i) => (
          <div key={m.id} className="lb-row">
            <div className="lb-rank">{i === 0 ? '👑' : i + 1}</div>
            <div className="avatar" style={{ background: m.color }}>{m.emoji}</div>
            <div className="lb-body">
              <div className="lb-name">
                {m.name}{m.isYou ? ' (you)' : ''}
                <span className={`chip ${wellness < 0 ? 'bad' : 'good'}`}>🌿 {wellness}</span>
              </div>
              <div className="lb-bar-track">
                <div className="lb-bar" style={{ width: `${Math.max(6, (score / top) * 100)}%`, background: m.color }} />
              </div>
            </div>
            <div className="lb-score">{score}</div>
            {!m.isYou && !checkedToday.has(m.id) && (
              <button className="btn ghost nudge" title={`${m.name} hasn't checked in today`} onClick={() => nudge(m.id)}>👉</button>
            )}
          </div>
        ))}
      </div>
      <p className="hint">
        Game points are the competition — wellness 🌿 is the mirror. You can top the leaderboard
        while your wellness tanks; both are public to the crew. 👉 appears next to anyone who
        hasn't checked in today: nudge them.
      </p>

      <h2 className="section-title">Your wellness — last 7 days</h2>
      <div className="card">
        <Sparkline values={week} />
        <div className="spark-labels">
          {labels.map((d, i) => <span key={i}>{d}</span>)}
        </div>
      </div>

      <h2 className="section-title">Crew feed</h2>
      <div className="stack">
        {state.feed.map((f) => {
          const m = byId[f.memberId]
          if (!m) return null
          return (
            <div key={f.id} className="card feed-row">
              <div className="avatar sm" style={{ background: m.color }}>{m.emoji}</div>
              <div className="feed-body">
                <div><b>{m.name}</b> {f.text}</div>
                {f.photo && <img className="feed-photo" src={f.photo} alt="proof" />}
                <div className="feed-when">{f.when}</div>
              </div>
              {!m.isYou && f.text.includes('checked in') && !f.text.includes('verified') && (
                <button className="btn ghost flag" title="Flag for crew review — honor check-ins can be challenged" onClick={() => flag(m.name)}>⚑</button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
