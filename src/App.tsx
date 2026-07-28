import { useEffect, useMemo, useState } from 'react'
import type { AppState } from './types'
import { fmtTime, loadState, nowHHMM, saveState, seedState, weeklyScore } from './store'
import Today from './views/Today'
import Crew from './views/Crew'
import Clubs from './views/Clubs'
import Challenges from './views/Challenges'
import Rules from './views/Rules'

type Tab = 'today' | 'crew' | 'clubs' | 'challenges' | 'rules'

const TABS: { id: Tab; label: string; emoji: string }[] = [
  { id: 'today', label: 'Today', emoji: '✅' },
  { id: 'crew', label: 'Crew', emoji: '🏆' },
  { id: 'clubs', label: 'Clubs', emoji: '🌍' },
  { id: 'challenges', label: 'Arena', emoji: '⚔️' },
  { id: 'rules', label: 'Rules', emoji: '⚙️' },
]

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState())
  const [tab, setTab] = useState<Tab>('today')
  const [clockOpen, setClockOpen] = useState(false)
  const [, forceTick] = useState(0)

  useEffect(() => saveState(state), [state])
  useEffect(() => {
    const t = setInterval(() => forceTick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])

  const you = state.members.find((m) => m.isYou)!
  const now = nowHHMM(state)
  const score = useMemo(() => weeklyScore(state, you.id), [state, you.id])

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="crew-name">{state.crewName}</div>
          <div className="subtitle">{state.members.length} members · week score <b>{score} pts</b></div>
        </div>
        <button className="clock-pill" onClick={() => setClockOpen((o) => !o)} title="Demo clock — time-travel to test windows">
          🕐 {fmtTime(now)}{state.demoTime ? ' (demo)' : ''}
        </button>
      </header>

      {clockOpen && (
        <div className="clock-panel">
          <span className="clock-hint">Demo clock — jump to a time to see windows lock/unlock:</span>
          <div className="clock-row">
            <input
              type="time"
              value={state.demoTime ?? now}
              onChange={(e) => setState((s) => ({ ...s, demoTime: e.target.value }))}
            />
            <button className="btn ghost" onClick={() => setState((s) => ({ ...s, demoTime: '05:55' }))}>5:55 AM</button>
            <button className="btn ghost" onClick={() => setState((s) => ({ ...s, demoTime: '09:30' }))}>9:30 AM</button>
            <button className="btn ghost" onClick={() => setState((s) => ({ ...s, demoTime: null }))}>Live</button>
          </div>
        </div>
      )}

      <main className="main">
        {tab === 'today' && <Today state={state} setState={setState} />}
        {tab === 'crew' && <Crew state={state} setState={setState} />}
        {tab === 'clubs' && <Clubs state={state} setState={setState} />}
        {tab === 'challenges' && <Challenges state={state} setState={setState} />}
        {tab === 'rules' && <Rules state={state} setState={setState} />}
      </main>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            <span className="tab-emoji">{t.emoji}</span>
            {t.label}
          </button>
        ))}
      </nav>

      <button
        className="reset-link"
        onClick={() => {
          if (confirm('Reset the demo to its initial state?')) setState(seedState())
        }}
      >
        reset demo data
      </button>
    </div>
  )
}
