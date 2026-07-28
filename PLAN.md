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

## 3.5 Retention psychology — why people keep opening the app

| Principle | Feature |
|---|---|
| **Dual currency (guilt-free competition)** | **Game points** are competitive and stakeable — even a "most beers in 2 weeks" challenge is a valid game. **Wellness 🌿** is a separate, personal score that healthy actions raise and blown limits drain. You can win the game while your wellness tanks — both are visible to the crew. Compete without shame; the mirror still nags. |
| **Variable reward (dopamine)** | ~15% of check-ins hit a 🎁 mystery 2× bonus. Unpredictable payoffs beat predictable ones for habit formation (the slot-machine effect). |
| **Identity & progression** | XP levels with titles (Rookie → Early Bird → Grinder → Machine → Unstoppable → Legend). People return to protect who the app says they are. |
| **Loss aversion** | Streak multipliers (1.5×/2×) mean a miss doesn't just cost today's points — it resets tomorrow's earning rate. Streak insurance (1 freeze/week, P2) prevents rage-quitting after one slip. |
| **Social obligation** | The 👉 nudge: anyone who hasn't checked in today can be poked by the crew, and the nudge lands in the feed. Mild public pressure from 4 friends beats any push notification. |
| **Public consequences** | Blowing a limit (3rd coffee, 2nd beer, overspending) posts to the crew feed automatically. The habit contract is with people you know. |

## 3.6 Trackers — countable habits & auto-tracking

Beyond binary check-ins, **trackers** count things: steps, coffee, beers, screen time, impulse spending.
- **Goals** (≥ target): pay game points once per day when crossed (e.g. 10k steps = +40).
- **Limits** (≤ target): staying at zero or under protects wellness; every unit over subtracts from it and gets posted to the feed.
- **Auto-tracking roadmap:** steps via Apple Health / Google Fit; spending via card feeds (Plaid, or UPI transaction SMS parsing in India); screen time via iOS Screen Time / Android Digital Wellbeing APIs. Auto-tracked = unfakeable = the strongest proof tier.

## 4. Revenue model (in order of likelihood to work)

1. **Freemium subscription (₹/$ per month):** free = 1 crew, 3 habits; Pro = unlimited crews/habits, photo history, advanced stats, custom multipliers.
2. **Staked challenges with rake:** members stake real money into a challenge pot (via UPI/Stripe), winner takes it, platform keeps 5–10%. Legally sensitive (skill vs. gambling rules vary by country) — ship points-only first, add cash stakes where compliant.
3. **Rewards marketplace:** brands sponsor prizes (fitness gear, coffee subscriptions) for challenge winners; affiliate/sponsorship revenue. Natural fit — brands love habit-forming healthy audiences.
4. **Corporate wellness:** companies buy crews for teams. This is where the real money is long-term.

## 5. What keeps it honest — the trust-tier system

A self-reported clock is theater. The fix is a hierarchy of proof, where honesty is *rewarded*, not just policed:

| Tier | Proof | How | Reward |
|---|---|---|---|
| **⌚ Auto-verified** | Sensor data | Apple Health / Google Fit: sleep + wake time (kills wake-up cheating dead), steps, workouts, heart rate. Strava: runs/rides auto-import. | **+20% honesty bonus** on points |
| **📍 Location** | GPS venue check-in | Tag in at the ice bath, sauna, gym, tennis court. Geofence confirms you were actually there, dwell-time confirms you stayed. | Full points |
| **📸 Photo** | In-app camera only | Server timestamp, no gallery uploads, EXIF checked. | Full points |
| **🤝 Honor** | Tap | Anyone can claim it — and any crewmate can ⚑ flag it; 3 of 5 votes invalidates and dings the cheater's reputation. | Full points, but flaggable |

Design principle: **route every habit to the highest tier available.** If your watch already knows when you woke up, the app should never ask for a photo of your alarm clock. Plus: streak insurance (1 freeze/week) so people don't quit after one miss, and the deepest layer — it's 4 friends, everyone knows.

## 5.5 Clubs — public groups at city scale

Crews are 2–5 close friends. **Clubs** are the growth engine: activity-based groups of tens to hundreds.

- **Run clubs / cycling clubs:** members' kms auto-sync from Strava; the club shows a collective total ("12,480 km together this month") plus an individual leaderboard. Collective totals matter psychologically — you're contributing to something even when you're not winning.
- **Tennis / sport clubs:** track sessions per member per month; see when and how often people play; find partners.
- **Ice bath / sauna clubs:** 📍 venue check-ins — tag in at the cold plunge, streaks of check-ins, "who's there now" (opt-in).
- **🌍 Public clubs** are discoverable and open to join (or accept join requests). **🔒 Private clubs** are invite-only and invisible to non-members. Crews always stay private.
- Business angle: venues sponsor their own clubs (the sauna studio runs its own leaderboard = free CRM + loyalty program), which is a clean B2B revenue line.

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
