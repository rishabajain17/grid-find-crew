# StreakSquad 🔥

**Habits, but multiplayer.** Form a crew with up to 4 friends, set your own rules, prove you did the thing, and compete for points, streaks, and a staked pot.

> Full product thinking (mechanics, revenue model, anti-cheat, roadmap) lives in [PLAN.md](./PLAN.md).

## What's in this prototype

- **Today** — your daily checklist. Habits with time windows are 🔒 locked until the window opens, earn full points inside it, and only half points after it closes. Photo-proof habits open the camera. Streaks apply 1.5× / 2× multipliers.
- **Crew** — the weekly leaderboard (Monday reset) and a social feed of everyone's check-ins, streak milestones, and misses.
- **Challenges** — anyone can start a time-boxed challenge with its own metric and point stake; winner takes the pot. Create your own from the UI.
- **Rules** — the crew's rulebook. Add/remove habits, set points, proof type, and check-in windows. Nothing is imposed by the app.

The prototype is fully client-side: your 4 crewmates are simulated, and everything persists in `localStorage`. Use the 🕐 **demo clock** in the header to time-travel to 5:55 AM and watch the wake-up window unlock.

## Run it

```sh
npm install
npm run dev
```

Then open the printed URL (best viewed at phone width — it's a mobile-first UI). `npm run build` produces a static bundle in `dist/`.

## Stack

Vite + React + TypeScript, no other dependencies. Production path: React Native/Expo front end, Supabase backend (auth, Postgres, photo storage, realtime feed), server-side window validation — see PLAN.md §8.
