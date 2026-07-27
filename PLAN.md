# StreakSquad — Product Plan

**One-liner:** A social habit game. You and up to 4 friends form a Crew, decide your own rules, prove you did the thing, and compete for points, streaks, and a weekly pot.

---

## 1. The core insight

Habit apps fail because they're solo and guilt-driven. What actually keeps people going is **social accountability + friendly stakes**. StreakSquad turns habits into a multiplayer game where:

- **The crew makes the rules.** Nothing is imposed by the app. Your group decides *what* counts, *when* it counts, and *how much* it's worth.
- **Proof or it didn't happen.** Check-ins are only valid inside the time window the crew agreed on, and some habits require photo proof (your alarm screen at 6:00, the cold shower, the running shoes).
- **Winning feels real.** Points feed a weekly leaderboard, and challenges have a staked pot the winner takes.

## 2. Core loop

1. **Form a Crew** (2–5 people).
2. **Set the rules together** — e.g. "Wake up by 6:00 AM = 50 pts, photo proof", "Cold shower before 7:30 = 40 pts", "No sugar = 30 pts, honor system".
3. **Check in daily** — the app only unlocks each check-in during its window. Miss the window → late check-in at half points, or zero.
4. **Streaks multiply** — 3+ days = 1.5×, 7+ days = 2×. Breaking a streak hurts, publicly.
5. **Weekly showdown** — leaderboard resets Monday; last week's winner gets crowned in the feed.
6. **Challenges** — anyone can start a time-boxed challenge ("14-day cold shower gauntlet"), everyone stakes points (or later, money), winner takes the pot.

## 3. Key mechanics

| Mechanic | How it works |
|---|---|
| Time-window enforcement | A habit is checkable only in its agreed window (e.g. 05:45–06:15). The clock is the referee, not willpower. |
| Photo proof | Camera-only capture (no gallery uploads in production) + timestamp. Crewmates can flag suspicious proof; majority vote invalidates it. |
| Points & multipliers | Crew sets base points per habit. Streak multipliers reward consistency over intensity. |
| Custom challenges | Any member proposes: title, metric, duration, stake, proof type. Everyone opts in. |
| Crew governance | Rule changes are proposals; majority of the crew approves. Keeps one person from rigging the game. |
| Feed | Every check-in, streak milestone, missed window, and trash-talk comment lands in the crew feed. |

## 4. Revenue model (in order of likelihood to work)

1. **Freemium subscription (₹/$ per month):** free = 1 crew, 3 habits; Pro = unlimited crews/habits, photo history, advanced stats, custom multipliers.
2. **Staked challenges with rake:** members stake real money into a challenge pot (via UPI/Stripe), winner takes it, platform keeps 5–10%. Legally sensitive (skill vs. gambling rules vary by country) — ship points-only first, add cash stakes where compliant.
3. **Rewards marketplace:** brands sponsor prizes (fitness gear, coffee subscriptions) for challenge winners; affiliate/sponsorship revenue. Natural fit — brands love habit-forming healthy audiences.
4. **Corporate wellness:** companies buy crews for teams. This is where the real money is long-term.

## 5. What keeps it honest (anti-cheat)

- Camera-only, in-app capture with server timestamp.
- Crewmate flagging + vote to invalidate.
- Streak insurance (1 "freeze" per week) so people don't quit after one miss.
- The real enforcement is social: it's 4 friends, everyone knows.

## 6. Guardrails

Groups can gamify anything — but the app should nudge toward healthy defaults (template packs: 5AM Club, Cold Shower Gauntlet, 10K Steps, Digital Sunset) and won't run cash pots on self-destructive metrics.

## 7. Roadmap

| Phase | Scope |
|---|---|
| **P0 — this prototype** | Single crew, seeded friends, habits with windows/photo proof/points/streaks, weekly leaderboard, staked point challenges, feed. Local-only. |
| **P1 — real MVP** | Auth + real crews (invite links), Supabase backend, push notifications ("Your window opens in 10 min"), real camera capture, rule-change voting. |
| **P2 — social** | Comments/reactions, crew vs. crew leagues, template packs, streak insurance. |
| **P3 — monetization** | Pro tier, sponsored rewards, cash-staked pots where legal. |

## 8. Tech (prototype → production)

- **Prototype (this repo):** Vite + React + TypeScript, all state in `localStorage`, simulated crew members, a demo clock so you can time-travel to 6 AM and feel the window mechanic.
- **Production:** same front end → React Native/Expo; Supabase (auth, Postgres, storage for proof photos, realtime feed); server-side window validation (never trust the client's clock); Stripe/UPI for stakes.
