# Pitwall Cloud: Engineering Build Plan

*Assumes you supply real car data. Builds on `03-feature-engineering.md`. Live preview of the analysis screen: `preview/index.html`, which runs the same pipeline in the browser.*

**The plan in one line:** prove the SD-card-to-graph pipeline on your own files in the first 2 weeks. Then wrap it in accounts, uploads, video and an AI coach over 16 more weeks, shipping to one real team at a real race weekend by week 10.

---

## 0. What to send me first (Week 0)

Everything later depends on real files. For **one car, one event**:

| # | Item | Why |
|---|---|---|
| 1 | **Raw logger files** exactly as they come off the SD card or logger (whole folder, untouched) | Native parser work: we identify the format from the bytes |
| 2 | **The same sessions exported** from the engineer's tool (WinTAX / i2 / Race Studio) as **CSV**, plus **MDF4** if the tool offers it | The universal path. Also the ground truth for checking our parser against theirs. |
| 3 | **A screenshot of the engineer's lap table** for those sessions (lap times, sectors) | Acceptance test: our lap times must match theirs |
| 4 | **Channel list:** name, unit, sample rate (most tools can print or export it) | Builds the channel map for this logger |
| 5 | **Onboard video** for at least one session, original file, plus camera model | Video sync work |
| 6 | **Series name, car, logger/dash model, circuit** | Track library, rules check |
| 7 | **The car's wheelbase and steering ratio** (optional) | Understeer channel |

Privacy: keep these files in a private bucket or drive folder shared only with the build team. Never commit them to a public repo.

**Day-one smoke test:** drop the CSV export onto the preview page. If it finds the time and speed columns, you get the overlay immediately. Whatever it gets wrong (units, lap splitting, channel names) becomes the first bug list.

---

## 1. Team

| Role | Weeks 1–6 | Weeks 7–18 |
|---|---|---|
| Full-stack engineer (React + Supabase) | 1 | 1–2 |
| Data engineer (Python, signal processing) | 1 | 1 |
| Race-engineer advisor (part-time, paid per session reviewed) | ~4 h/week | ~4 h/week |
| Designer (part-time) | weeks 3–6 | as needed |
| AI engineer (can be the data engineer) | — | 1 from week 9 |

The race-engineer advisor is the hire most people skip and later regret. They check every number before a customer does.

---

## 2. Repository layout

Keep the current Vite/React app and add:

```
apps/web/                 (current src/ moves here later; not needed on day one)
src/features/telemetry/   React: Analysis, Debrief, Upload, LapTable, OverlayChart (uPlot), TrackMap, VideoPanel, CursorStore
services/pipeline/        Python package: parsers/, normalise.py, laps.py, distance.py, corners.py, metrics.py, export.py
  tests/fixtures/         small anonymised slices of real files + expected lap tables
  cli.py                  `pitwall process file.csv --out out/`  (same code the worker runs)
services/worker/          queue consumer: download raw → pipeline → write Parquet/JSON → update DB
supabase/migrations/      schema + RLS from 03-feature-engineering.md §2
supabase/functions/       signed-url, ai-debrief, ai-chat (replaces gemini-chat)
apps/uploader/            Tauri desktop uploader (from week 11)
```

---

## 3. Phases and sprints (2-week sprints)

### Phase 1: Pipeline on your data (Sprints 1–2, weeks 1–4)

**Goal: our graphs and lap times match the engineer's tool on your files.**

| Sprint | Work | Done when |
|---|---|---|
| S1 | Python `pipeline` package from `prototype/telemetry_pipeline.py`. CSV reader that copes with metadata rows, unit rows and `;`/`,` decimals. MDF4 via `asammdf`. Channel-map file for your logger. Lap split (beacon/lap column/GPS). Distance. Distance grid. Delta. CLI writes `summary.json` + per-lap Parquet + PNG overlays. | `pitwall process` on your export reproduces **every lap time within ±0.01 s** of the engineer's table |
| S1 | Golden-file tests: each fixture has an expected lap table; CI runs them. | Tests green in CI |
| S2 | Corners + metrics + cause rules. Theoretical best (mini-sectors). Track map from GPS. Native reader for the raw SD format **if** it is AiM or MoTeC (otherwise defer to partnership). | Race-engineer advisor reviews 3 sessions: brake points within ±3 m of their tool, corners named correctly |
| S2 | Tune lap/outlier rules on real data (pit-lane laps, red flags, safety car, beacon double-hits). | No mis-split laps on the sample event |

### Phase 2: MVP web app (Sprints 3–5, weeks 5–10)

**Goal: one team uses it at a race weekend.**

| Sprint | Work | Done when |
|---|---|---|
| S3 | Supabase schema + RLS. Team/invite/roles. Event → session → laps pages. Web upload with tus (resumable) to Storage. Worker picks up the job, runs the pipeline and writes results. Realtime status. | Engineer uploads a CSV from a phone hotspot; coach on another continent sees laps within 2 min |
| S3 | RLS tests: driver cannot read another driver's unreleased session; coach only sees assigned drivers. | Tests green |
| S4 | Analysis screen in React: uPlot overlay stack, delta, track map, lap table, linked cursor, zoom (port the preview). LOD series API (min/max decimation + zoom-to-fetch). Channel-mapping wizard for unknown files. | 10 laps × 6 channels pan/zoom at 60 fps on a 5-year-old laptop |
| S5 | Video: upload → Mux or Cloudflare Stream → HLS. Manual 2-point sync (mark S/F line in video on two laps). Video panel follows the cursor. Comments pinned to lap + distance + video time, @mentions, email notifications. Engineer "release" gate. | Coach leaves 5 pinned comments on a real session and the driver finds each one in a click |
| — | **Field test:** design-partner team, one race weekend. Someone from our team in the paddock. | Every session uploaded; feedback logged |

### Phase 3: AI coach + uploader (Sprints 6–8, weeks 11–16)

| Sprint | Work | Done when |
|---|---|---|
| S6 | Tauri uploader: detect SD card/export folder, pre-fill car/event/session, SHA-256 dedupe, telemetry-first queue, offline SQLite queue, optional ffmpeg proxy. Code-signed builds for Windows + macOS. | Card in → telemetry visible in cloud in under 2 min with no manual steps beyond one confirm |
| S7 | AI debrief: facts JSON → Claude (tool use, structured output) → validator (every number must exist in the facts) → draft → engineer approve → release. Golden set of 30 sessions labelled by the advisor. | Corner recall@3 ≥ 80%, 100% numeric faithfulness, advisor rates "useful" ≥ 70% |
| S8 | AI chat with tools (`get_corner_metrics`, `compare_laps`, `make_view_link`…), answers render chart/video deep-link cards. Automatic video sync from GoPro GPS/IMU. Side-by-side video by distance. PWA push. | Driver asks 10 real questions; every answer cites numbers and opens the right moment |

### Phase 4: Pilot hardening (Sprint 9, weeks 17–18)

Manager dashboard (gap-to-fastest trend, focus areas), PDF report, audit log, GDPR export/delete, minors' consent flow, Sentry + uptime monitoring, storage lifecycle (cold storage for original video), billing (Stripe, per-car seasonal plan), and security review.

**Exit criteria for paid pilot:** 2 teams × 2 events with zero lost uploads, lap-time parity with the engineer's tool, and every session viewed by a remote user within 24 h.

---

## 4. Key technical decisions (decide in week 1)

| Decision | Recommendation | Reason |
|---|---|---|
| Where the pipeline runs | Python worker (Cloud Run / Fly / Modal), same code as the CLI | One code path for tests, the CLI and production |
| In-browser processing | Keep the JS version (as in the preview) only for instant preview before upload | Instant feedback at the track, even offline |
| Chart library | uPlot | Fastest time-series canvas library; small |
| Video | Mux or Cloudflare Stream first; self-hosted ffmpeg later if cost demands | Saves 3–4 weeks |
| Storage format | Parquet per lap + JSON summary; Postgres holds only metadata and metrics | Cheap, fast, and the AI tools query Postgres metrics |
| LLM | Claude via Supabase edge function, facts-only prompts, structured output | Accuracy and auditability; no raw files leave our system |

---

## 5. Risks and the week they'll show up

| Week | Risk | Plan B |
|---|---|---|
| 1 | Raw SD format is encrypted/proprietary (likely for Marelli F3/F2) | Live on CSV/MDF4 exports; start the vendor partnership conversation now |
| 2 | Lap times don't match the engineer's tool (beacon offsets, interpolation) | Interpolate the crossing time between samples; use the logger's own lap markers when present |
| 6 | Charts slow on long sessions | LOD decimation already planned; Web Worker for parsing |
| 8 | Track Wi-Fi too slow for video | Proxy transcode on the laptop; telemetry first; video overnight |
| 12 | AI says something wrong in front of a driver | Engineer approval gate on by default; numeric validator; the advisor reviews the golden set every sprint |
| any | Series rules restrict sharing data with remote coaches | Per-series restricted mode; check regulations before each new series |

---

## 6. This week's checklist

- [ ] Send the Week-0 data pack (section 0).
- [ ] Drop one CSV export onto the preview page and screenshot what it shows.
- [ ] Find a race-engineer advisor (an ex-F4/F3 engineer, part-time).
- [ ] Line up one design-partner team for a race weekend around week 10.
- [ ] Decide on the hosting account (Supabase project, worker host, Mux/Cloudflare).
