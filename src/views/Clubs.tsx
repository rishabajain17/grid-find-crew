import { useState } from 'react'
import type { AppState, Club } from '../types'
import { isConnected, uid } from '../store'

interface Props {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
}

function ClubCard({ club, state, setState }: Props & { club: Club }) {
  const [venueOpen, setVenueOpen] = useState(false)
  const you = state.members.find((m) => m.isYou)!
  const ranked = [...club.board].sort((a, b) => b.value - a.value)
  const top = ranked[0]?.value || 1
  const yourRow = club.board.find((r) => r.you)
  const stravaOn = club.source === 'Strava' && isConnected(state, 'strava')

  function update(fn: (c: Club) => Club) {
    setState((s) => ({ ...s, clubs: s.clubs.map((c) => (c.id === club.id ? fn(c) : c)) }))
  }

  function join() {
    if (club.kind === 'private') {
      alert(`${club.name} is private — a join request was sent to its admins. Private clubs stay invisible to non-members.`)
      return
    }
    update((c) => ({
      ...c,
      joined: true,
      members: c.members + 1,
      board: [...c.board, { name: you.name, emoji: you.emoji, color: you.color, value: 0, you: true }],
    }))
    setState((s) => ({
      ...s,
      feed: [
        { id: uid(), memberId: you.id, when: 'today', text: `joined ${club.emoji} ${club.name} (${club.members + 1} members)` },
        ...s.feed,
      ],
    }))
  }

  function log(amount: number, venue?: string) {
    update((c) => ({
      ...c,
      aggregate: c.aggregate + amount,
      board: c.board.map((r) => (r.you ? { ...r, value: r.value + amount } : r)),
    }))
    setState((s) => ({
      ...s,
      feed: [
        {
          id: uid(), memberId: you.id, when: 'today',
          text: venue
            ? `📍 checked in at ${venue} — ${club.emoji} ${club.name} (+${amount} ${amount === 1 ? club.unit.replace(/s$/, '') : club.unit})`
            : `logged ${amount} ${club.unit} with ${club.emoji} ${club.name}${stravaOn ? ' · 🔗 verified via Strava' : ''}`,
        },
        ...s.feed,
      ],
    }))
    setVenueOpen(false)
  }

  return (
    <div className="card club">
      <div className="row-between">
        <div className="club-head">
          <div className="club-emoji">{club.emoji}</div>
          <div>
            <div className="habit-title">
              {club.name}
              <span className={`chip ${club.kind === 'private' ? 'bad' : 'good'}`}>
                {club.kind === 'private' ? '🔒 private' : '🌍 public'}
              </span>
            </div>
            <div className="habit-meta">{club.members} members{club.source && ` · 🔗 syncs from ${club.source}`}</div>
          </div>
        </div>
      </div>

      <div className="club-agg">
        <span className="club-agg-num">{club.aggregate.toLocaleString()}</span>
        <span className="club-agg-label">{club.aggLabel}</span>
      </div>

      {ranked.length > 0 && (
        <div className="challenge-entries">
          {ranked.slice(0, 4).map((r, i) => (
            <div key={r.name} className="lb-row compact">
              <div className="lb-rank">{i === 0 ? '🥇' : i + 1}</div>
              <div className="avatar sm" style={{ background: r.color }}>{r.emoji}</div>
              <div className="lb-body">
                <div className="lb-name">{r.name}{r.you ? ' (you)' : ''}</div>
                <div className="lb-bar-track">
                  <div className="lb-bar" style={{ width: `${Math.max(4, (r.value / top) * 100)}%`, background: r.color }} />
                </div>
              </div>
              <div className="lb-score">{r.value} {club.unit}</div>
            </div>
          ))}
        </div>
      )}

      {!club.joined ? (
        <button className="btn primary" onClick={join}>
          {club.kind === 'private' ? '🔒 Request to join' : `Join · ${club.metric}`}
        </button>
      ) : club.venues ? (
        venueOpen ? (
          <div className="venue-list">
            <div className="habit-meta">📍 Where are you? (GPS confirms in production)</div>
            {club.venues.map((v) => (
              <button key={v} className="btn ghost venue" onClick={() => log(club.step, v)}>📍 {v}</button>
            ))}
            <button className="btn ghost" onClick={() => setVenueOpen(false)}>Cancel</button>
          </div>
        ) : (
          <button className="btn primary" onClick={() => setVenueOpen(true)}>📍 Check in now</button>
        )
      ) : (
        <button className="btn primary" onClick={() => log(club.step)}>
          {stravaOn ? `🔗 Sync +${club.step} ${club.unit} from Strava` : `+ Log ${club.step} ${club.unit}`}
        </button>
      )}
      {yourRow && <div className="habit-meta your-standing">Your month: {yourRow.value} {club.unit}</div>}
    </div>
  )
}

export default function Clubs({ state, setState }: Props) {
  const joined = state.clubs.filter((c) => c.joined)
  const discover = state.clubs.filter((c) => !c.joined)

  return (
    <div className="stack">
      <h2 className="section-title">Your clubs</h2>
      {joined.map((c) => <ClubCard key={c.id} club={c} state={state} setState={setState} />)}
      {joined.length === 0 && <p className="hint">You haven't joined any clubs yet — browse below.</p>}

      <h2 className="section-title">Discover</h2>
      {discover.map((c) => <ClubCard key={c.id} club={c} state={state} setState={setState} />)}

      <p className="hint">
        Clubs are city-scale groups around one activity: total kms for run and cycling clubs
        (auto-synced from Strava), sessions for tennis, 📍 venue check-ins for ice baths and
        saunas. 🌍 Public clubs are open to everyone; 🔒 private clubs are invite-only and
        invisible to non-members. Your crew stays your crew — clubs are where crews go to
        compete against the city.
      </p>
    </div>
  )
}
