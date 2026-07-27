import type { AppState } from '../types'
import { weeklyScore } from '../store'

export default function Crew({ state }: { state: AppState }) {
  const ranked = [...state.members]
    .map((m) => ({ m, score: weeklyScore(state, m.id) }))
    .sort((a, b) => b.score - a.score)
  const top = ranked[0]?.score || 1

  const byId = Object.fromEntries(state.members.map((m) => [m.id, m]))

  return (
    <div className="stack">
      <h2 className="section-title">This week's leaderboard</h2>
      <div className="card">
        {ranked.map(({ m, score }, i) => (
          <div key={m.id} className="lb-row">
            <div className="lb-rank">{i === 0 ? '👑' : i + 1}</div>
            <div className="avatar" style={{ background: m.color }}>{m.emoji}</div>
            <div className="lb-body">
              <div className="lb-name">{m.name}{m.isYou ? ' (you)' : ''}</div>
              <div className="lb-bar-track">
                <div className="lb-bar" style={{ width: `${Math.max(6, (score / top) * 100)}%`, background: m.color }} />
              </div>
            </div>
            <div className="lb-score">{score}</div>
          </div>
        ))}
      </div>
      <p className="hint">Leaderboard resets every Monday. Winner gets crowned in the feed — and takes any weekly pot the crew sets up.</p>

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
            </div>
          )
        })}
      </div>
    </div>
  )
}
