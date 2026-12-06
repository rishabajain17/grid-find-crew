# Pitwall Cloud — Feature Engineering & Technical Design

This file covers how to build it: architecture, data model, the telemetry maths, video sync, the AI coach, and a ticket-level build plan. A **runnable prototype** of the core maths is in `prototype/telemetry_pipeline.py`. Run `python telemetry_pipeline.py --demo` to generate `example-overlay.png`, the same kind of view WinTAX shows: delta, speed, throttle and brake against distance.

![example overlay](prototype/example-overlay.png)

---

## 1. Architecture

```
 ┌──────────────── At the track ────────────────┐
 │  Logger SD card / WinTAX-i2 export folder     │
 │  Camera card (MP4)                            │
 │        │                                      │
 │  Pitwall Uploader (Tauri desktop app)         │
 │   • detects card/folder, reads metadata       │
 │   • hashes files (dedupe)                     │
 │   • queue: telemetry first, then video        │
 │   • optional ffmpeg proxy transcode           │
 │   • resumable upload (tus) — survives 4G drops│
 └───────────────┬──────────────────────────────┘
                 │ HTTPS (signed upload URLs)
 ┌───────────────▼──────────────── Cloud ─────────────────────────────┐
 │ Object storage (raw/)  ──event──►  Job queue                       │
 │                                    │                               │
 │        ┌───────────────────────────┼─────────────────────┐         │
 │        ▼                           ▼                     ▼         │
 │  Telemetry worker (Python)   Video worker (ffmpeg)   AI worker     │
 │  parse → normalise →         HLS ladder, thumbs,     corner facts →│
 │  laps → distance → derived   GPS/metadata extract    LLM debrief   │
 │  → Parquet + LOD tiles       → sync offset                         │
 │        │                           │                     │         │
 │        ▼                           ▼                     ▼         │
 │  Object storage (processed/)  CDN (HLS)            Postgres        │
 │  Postgres (metadata, laps, corners, comments, RLS, audit)          │
 │                                                                    │
 │  API (Supabase/PostgREST + edge functions; FastAPI for data tiles) │
 └───────────────┬────────────────────────────────────────────────────┘
                 ▼
  Web app (React + Vite, this repo) / PWA on mobile
  Overlay charts (uPlot/WebGL) · Track map · HLS video · Comments · AI chat
```

### Stack choices (aligned with this repo)

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18 + Vite + shadcn/ui + Tailwind (already in repo) | Reuse the existing app shell and auth. |
| Charts | **uPlot** for time-series (handles millions of points). Canvas track map. Recharts (already in repo) only for small dashboard KPIs. | Recharts/SVG stalls at around 50k points. Telemetry needs canvas/WebGL. |
| Video | hls.js + `<video>`, a custom sync controller | Adaptive streaming on track Wi-Fi and phones. |
| Auth / DB / storage | **Supabase** (already in repo): Postgres + RLS + Storage with tus resumable uploads | Multi-tenant RLS out of the box. Resumable uploads for large video. |
| Telemetry processing | **Python** worker (numpy, pandas/polars, `asammdf`, pyarrow) on Cloud Run / Fly / Modal | The scientific Python ecosystem. MDF4 support. |
| Video processing | ffmpeg worker (same infra), or Mux/Cloudflare Stream to start | Buy before build: a hosted video API saves weeks. |
| Queue | Postgres-backed queue (pgmq / Supabase Queues) to start | No extra infrastructure in the MVP. |
| Processed data | **Parquet** in object storage, per lap, plus downsampled "LOD" JSON/Arrow tiles | Columnar, cheap, fast to slice by channel. |
| Desktop uploader | **Tauri** (Rust + web UI) | Small binary. Native file watching, SD card detection. |
| LLM | Claude API (e.g. `claude-sonnet-5-5` for debriefs and chat, `claude-opus-5-5` for deep season reviews) via an edge function, with tool use | Strong tool use and long-context reasoning over structured facts. The repo currently calls Gemini; keep the provider behind one interface. |

---

## 2. Data model (Postgres)

```sql
-- Tenancy
create table teams (id uuid primary key, name text, created_at timestamptz default now());
create table team_members (
  team_id uuid references teams, user_id uuid references auth.users,
  role text check (role in ('admin','engineer','driver','coach','manager')),
  driver_id uuid null,                     -- for coach/manager: which drivers they see (null = all)
  primary key (team_id, user_id, role)
);
create table drivers (id uuid primary key, team_id uuid references teams, profile_id uuid, display_name text);
create table cars (id uuid primary key, team_id uuid references teams, number text, chassis text, logger_profile_id uuid);

-- Calendar
create table tracks (id uuid primary key, name text, layout text, length_m real,
  sf_line jsonb, sectors jsonb, corners jsonb, pit_geofence jsonb, centerline jsonb);
create table events (id uuid primary key, team_id uuid, track_id uuid, name text, starts_on date, ends_on date);
create table sessions (id uuid primary key, event_id uuid, car_id uuid, driver_id uuid,
  kind text,                       -- FP/Q/R/TEST
  started_at timestamptz, weather jsonb, setup jsonb, notes text,
  status text default 'processing', -- processing|ready|released|failed
  released_at timestamptz, best_lap_id uuid, theoretical_best_s real);

-- Files
create table uploads (id uuid primary key, team_id uuid, session_id uuid, kind text, -- telemetry|video
  storage_path text, sha256 text unique, bytes bigint, format text, status text, error text,
  uploaded_by uuid, created_at timestamptz default now());

-- Telemetry
create table logger_profiles (id uuid primary key, team_id uuid, name text,
  channel_map jsonb);              -- {"vCar":"speed_kph","pBrakeF":"brake_bar",...}
create table channels (session_id uuid, canonical text, source_name text, unit text, rate_hz real,
  primary key (session_id, canonical));
create table laps (id uuid primary key, session_id uuid, lap_no int, time_s real,
  sectors_s real[], is_valid bool, is_out bool, is_in bool, start_ts real, end_ts real,
  parquet_path text, video_offset_s real, flags jsonb);
create table corner_metrics (lap_id uuid, corner_no int, ref_lap_id uuid,
  time_lost_s real, entry_speed real, min_speed real, exit_speed real,
  brake_point_m real, peak_brake_bar real, brake_release_m real,
  throttle_on_m real, full_throttle_m real, coast_time_s real, max_combined_g real,
  primary key (lap_id, corner_no, ref_lap_id));

-- Video
create table videos (id uuid primary key, session_id uuid, upload_id uuid, hls_url text,
  duration_s real, start_utc timestamptz, sync_offset_s real, sync_method text); -- gps|audio|manual

-- Collaboration
create table comments (id uuid primary key, session_id uuid, lap_id uuid null,
  dist_m real null, video_t real null, author uuid, body text, parent_id uuid null,
  created_at timestamptz default now());
create table ai_debriefs (id uuid primary key, session_id uuid, ref_lap_id uuid, model text,
  facts jsonb, content_md text, status text, -- draft|approved|released
  approved_by uuid, created_at timestamptz default now());
create table audit_log (id bigserial primary key, team_id uuid, user_id uuid, action text, target uuid, at timestamptz default now());
```

**RLS rules** (sketch):
- A user can see a `session` if they are a member of its team, **and** (role ∈ engineer/admin) **or** (status = `released` and (role = driver with matching `driver_id`, or coach/manager assigned to that driver)).
- Media goes through signed URLs (short expiry) issued by an edge function that checks the same rule.

---

## 3. Telemetry pipeline (the "how do I turn the file into graphs" part)

Each step maps to a function in `prototype/telemetry_pipeline.py`.

### 3.1 Parse
| Format | Library / approach |
|---|---|
| CSV (any export) | pandas/polars. Sniff the header rows (WinTAX/i2/Race Studio exports put metadata in the first rows). |
| ASAM MDF4 (`.mf4`) | `asammdf`: `MDF(path).to_dataframe(raster=0.01)` |
| MoTeC `.ld` | Open-source `ldparser`-style reader (header + channel blocks, documented by the community). Check its licence. |
| AiM `.xrk/.drk` | AiM's official file-reading library (DLL / shared object, called from Python via ctypes). |
| Marelli / Bosch / Pi | Export to MDF4 or CSV until an SDK partnership exists. |

The output of every parser is the same internal type:
`Session { meta: {...}, channels: { name: { unit, rate_hz, t: float64[], v: float32[] } } }`

### 3.2 Normalise
- **Channel mapping** (`logger_profiles.channel_map`): source name → canonical name (`speed_kph`, `rpm`, `gear`, `throttle_pct`, `brake_f_bar`, `brake_r_bar`, `steer_deg`, `acc_lat_g`, `acc_long_g`, `yaw_rate_dps`, `gps_lat`, `gps_lon`, `beacon`). Auto-suggest it by fuzzy match plus unit and value-range heuristics (e.g. 0–100 is probably throttle). The engineer confirms it once per logger profile.
- **Units:** convert everything to SI or canonical units (m/s internally, kph for display).
- **Resample** to a common 100 Hz time base. Interpolate linearly for continuous channels and use step/hold for gear and beacon. Keep high-rate channels (dampers) at native rate in a separate table.

### 3.3 Laps
1. **Beacon** rising edge (an IR beacon receiver on many cars), or the logger's own lap markers.
2. Otherwise **GPS line crossing**: the start/finish line is a segment from the track library. Detect when the car's path segment intersects it, interpolate the exact crossing time between samples (sub-10 ms accuracy), and debounce.
3. Classify: **out-lap** (starts in pit geofence), **in-lap** (ends in pit geofence), **invalid** (> 107% of best, or the engineer flags it).
4. Sectors: same line-crossing method with sector lines.

### 3.4 Distance
- Integrate the speed channel: `dist = Σ v·dt`. Prefer a non-driven wheel average or GPS speed. Wheel speed drifts with wheelspin and lockups.
- **Per-lap normalisation:** scale each lap's distance so it equals the reference length (`on_distance()` in the prototype). This keeps corners aligned across laps.
- v2: **map-match** to the track centreline using GPS to remove the remaining drift (corner apex alignment within ±2 m).

### 3.5 Re-index on distance (the core trick)
For each lap, interpolate every channel on a fixed grid (every 1 m or 0.5 m). Every lap now has the same length array, so:
- **Overlay** = plot several laps' arrays against the same x-axis.
- **Delta** `Δt(d) = t_lap(d) − t_ref(d)`. A rising slope means losing time there; a falling slope means gaining.
- **Theoretical best:** split the lap into N mini-sectors (e.g. 50 m) and add the fastest mini-sector across all valid laps. Also store which lap each mini-sector came from (for the "ideal lap" video montage).

### 3.6 Track map
- From GPS: project lat/lon to local metres (equirectangular around the track centre), then smooth.
- Without GPS: reconstruct from dynamics. Heading `ψ(t) = ∫ yaw_rate dt` (or curvature `κ = a_lat / v²`), then `x = ∫ v cos ψ`, `y = ∫ v sin ψ`. Close the loop by distributing the end error linearly.
- Colour the path by speed or by the slope of `Δt` (red = losing time).

### 3.7 Corner detection and per-corner features
Detect corners on the reference lap (local speed minima with a drop above a threshold, or from the track library's corner list). Then for every lap × corner compute:

| Feature | Definition | Coaching meaning |
|---|---|---|
| `time_lost_s` | Δt(exit) − Δt(entry) | Where time is lost |
| `brake_point_m` | first d where brake > 2 bar before the corner | Braking too early or late |
| `peak_brake_bar`, `brake_ramp_bar_s` | max pressure; dP/dt at application | Brake aggression ("hit the pedal") |
| `brake_release_m`, `trail_overlap_m` | where brake < 2 bar; distance with brake > 2 bar **and** steer > X° | Trail braking |
| `min_speed_kph`, `apex_m` | minimum speed and where it happens | Over-slowing, apex position |
| `coast_time_s` | time with throttle < 5% and brake < 2 bar | Indecision / dead time |
| `throttle_on_m`, `full_throttle_m` | first throttle > 10%, first > 90% after apex | Exit commitment |
| `exit_speed_kph` | speed at corner exit / +100 m | Exit carries down the straight |
| `max_combined_g` | max √(ax² + ay²) | Grip use (g-g circle) |
| `steer_corrections` | count of steering-rate sign changes above a threshold | Instability, oversteer catches |
| `understeer_idx` | `steer − L·yaw_rate/v` (needs steer ratio and wheelbase) | Car balance (engineer view) |
| `upshift_rpm`, `gear_at_apex` | | Gearing and shift discipline |

**Cause classification** (rule-based, explainable). For each corner where `time_lost_s > 0.03` s, compare features with the reference:
- brake point earlier by > 5 m and min speed similar → **"braking too early"**
- min speed lower by > 3 kph → **"over-slowing / too much entry speed scrubbed"**
- throttle_on later by > 8 m → **"late throttle application"**
- coast_time higher by > 0.15 s → **"coasting between brake and throttle"**
- exit speed lower with similar min speed → **"poor exit / traction"**
- steer_corrections much higher → **"car unstable / correction"**

Each corner gets 1–2 causes with the evidence numbers. **These facts are what the AI is given.** The LLM does not compute them.

### 3.8 Storage and serving for fast charts
- Per lap: `processed/{session}/{lap}.parquet` (distance-indexed, 1 m) and `…_time.parquet` (100 Hz).
- **Level-of-detail tiles:** for zoomed-out views, send min/max decimated series (e.g. 2,000 points per channel per lap). When the user zooms in, fetch full resolution for that distance window. This keeps payloads around 100 KB.
- API: `GET /sessions/{id}/laps/{lap}/series?ch=speed_kph,brake_bar&from=1200&to=1800&px=1600` returns Arrow/JSON.

---

## 4. Video ↔ telemetry sync

Goal: `video_time = session_time + offset` (per video file), so the cursor drives the video and the video drives the cursor.

| Method | When | How |
|---|---|---|
| **GPS/UTC timestamps** | Camera embeds GPS/UTC (e.g. GoPro GPMF metadata) and the logger has GPS time | Offset = camera UTC start − logger UTC start. Refine by cross-correlating camera GPS speed with logger speed. |
| **Motion cross-correlation** | Camera has an IMU (GoPro does) | Cross-correlate camera accelerometer with logger long/lat g → offset with sub-frame precision. |
| **Audio ↔ RPM** | No metadata | Extract the dominant engine-order frequency from audio (STFT), convert to RPM, cross-correlate with the RPM channel. |
| **Manual 2-point** (MVP) | Always works | The engineer scrubs to "car crosses start/finish line" in the video for two laps. That gives offset and drift (clock-rate correction). |

UI: linked cursor. Hovering on the chart seeks the video (throttled). Playing the video moves the cursor along. "Lap compare" shows two videos side by side, each seeked to the **same distance**, not the same time. This is the most useful view for coaches.

---

## 5. AI Race Coach design

**Principle: deterministic maths, then an LLM that explains it.** The model never makes up numbers. It reads computed facts and can call tools to fetch more.

### 5.1 Auto-debrief pipeline
1. After processing, build a **facts JSON** for the session: lap list, best and theoretical best, consistency (std dev of valid laps), top corner losses vs the chosen reference (own best / teammate best / theoretical), with causes and evidence, plus session notes, weather and the coach's previous focus areas.
2. Prompt the LLM (system prompt: junior single-seater driver coach; be specific; cite numbers; at most 3 priorities; no setup advice unless asked; say when data is insufficient).
3. Output structured JSON → rendered markdown: `summary`, `priorities[] {corner, cause, evidence, drill, link{lap, dist_from, dist_to}}`, `positives[]`, `consistency_note`.
4. Validate: every number in the output must appear in the facts (an automated check). Otherwise regenerate.
5. Status `draft` → engineer approves (if the team enabled the release gate) → `released`.

### 5.2 Chat with tools
Tools exposed to the model (each runs an RLS-checked query):
- `list_sessions(driver, event?)`
- `get_lap_table(session)`
- `get_corner_metrics(session, lap, ref_lap, corner?)`
- `compare_laps(session_a, lap_a, session_b, lap_b, channels, dist_from, dist_to)` → summary stats over the window
- `get_delta_profile(session, lap, ref)` → largest gain/loss segments
- `get_comments(session)`
- `make_view_link(session, laps, dist_from, dist_to, video=true)` → deep link the UI renders as a card

Example: "Why am I slower than Marco in T1?" → `get_corner_metrics(...)` for both → answer: "You brake 11 m earlier (198 m vs 209 m) and reach the same 92 kph minimum, so you lose 0.09 s before the apex. Try moving your brake marker one board later. [Open T1 overlay ▶]"

### 5.3 Season memory (P2)
Store a per-driver "focus areas" table updated after each debrief (corner type, cause, trend). The AI references improvement over time, for example: "Late throttle in slow corners: improved from +12 m to +4 m since Round 2."

### 5.4 Evaluation
- A golden set of 30 sessions labelled by real engineers: the top 3 loss corners and their causes.
- Metrics: corner recall@3, cause accuracy, numeric faithfulness (100% required), engineer helpfulness rating.

---

## 6. Frontend modules

| Route / component | Contents |
|---|---|
| `/t/:team/inbox` | Recent sessions, processing status, unread comments, AI debriefs ready |
| `/t/:team/events/:event` | Sessions grid (cars × sessions), best laps, gaps |
| `/s/:session/debrief` | AI summary, priorities cards → deep links, lap table, comments (mobile-first) |
| `/s/:session/analysis` | Resizable panels: **lap picker**, **delta + overlay stack (uPlot, synced cursor)**, **track map**, **video (1 or 2 up)**, **comments rail**. Saved layouts. |
| `/upload` | Drag-and-drop, channel-mapping wizard, upload queue |
| `/drivers/:id` | Season progress (manager view), focus areas, export PDF |
| `AiCoachPanel` | Chat dock available on every session page (replaces/extends the existing `GeminiChat.tsx`) |

Shared state: a **CursorStore** (Zustand or context) holding `{distance_m, lapIds[], videoTime}`. Charts, map and video subscribe to it. This one object is what makes the product feel like WinTAX.

---

## 7. Desktop uploader (Tauri) details
- Watches mounted volumes. Recognises logger cards by file signature or folder layout, and export folders configured by the user.
- Reads lightweight metadata locally (date/time, number of laps, vehicle ID) to pre-fill the assignment dialog. Matches to the event calendar by date and GPS.
- SHA-256 hashing for dedupe. **tus** resumable upload to Supabase Storage with a priority queue (telemetry before video).
- Optional `ffmpeg` proxy transcode (1080p, ~8 Mbps) before upload. Upload originals later on hotel Wi-Fi, or never.
- Works offline: queue persisted in SQLite, retried with backoff.

---

## 8. Security and compliance checklist
- RLS on every table. Integration tests that try cross-tenant reads.
- Signed URLs (≤ 15 min) for Parquet and HLS. No public buckets.
- Audit log of downloads, exports and shares.
- Minors: guardian consent at sign-up for under-18s, minimal PII, GDPR export and delete.
- Per-team "data never used to train AI" default. LLM calls send derived facts only, not raw files.
- Read each series' data-sharing regulations. Provide a per-series "restricted" mode (e.g. disable teammate or cross-team comparison).

---

## 9. Build plan (tickets)

### M0 — Prototype (2–3 weeks, 1 dev)
1. Python: CSV + MDF4 parse → normalise → laps → distance → delta (port `prototype/telemetry_pipeline.py`).
2. Script outputs per-lap Parquet + `summary.json`.
3. React page: upload a CSV → call the worker → uPlot overlay + delta + canvas track map with linked cursor.
4. Validate with **real exported files from 2–3 engineers** (the most important step: collect real data early).

### M1 — MVP (6 weeks, 2 devs)
5. Supabase schema + RLS (section 2); team, invite and roles UI.
6. Upload page with tus resumable upload; dedupe; processing job queue; status updates (realtime).
7. Channel-mapping wizard + logger profiles.
8. Lap table, theoretical best, out-lap/in-lap detection, sector lines from the track library (seed 10 circuits).
9. Video upload → hosted transcoding (Mux/Cloudflare Stream) → manual 2-point sync → synced player.
10. Comments pinned to lap/distance/video; @mentions; email notifications.
11. LOD series API + zoom-to-fetch.

### M2 — v1 (8 weeks, 2–3 devs)
12. Tauri uploader (SD detection, queue, proxy transcode).
13. Native AiM `.xrk` + MoTeC `.ld` parsers.
14. Corner detection + metrics + cause rules + golden-set evaluation.
15. AI debrief (facts → LLM → validated JSON) + engineer approval gate.
16. AI chat with tools + deep-link cards.
17. Side-by-side video compare by distance; automatic GPS/IMU sync for GoPro.
18. PWA push notifications; mobile debrief polish.

### M3 — Scale
19. Manager dashboard + PDF export; season memory.
20. Cross-session and cross-driver compare; ideal-lap video montage.
21. Marelli/Bosch partnerships; academy and federation tier; SSO; SOC 2 programme.

---

## 10. How this fits the current repo
This repository (`grid-find-crew`) is already a motorsport marketplace for seats, jobs and management, with Supabase auth, `profiles.user_type` (driver/engineer/team/management) and an AI assistant edge function. Pitwall Cloud can launch as a **"Data" module inside the same app**:
- Reuse `profiles`, auth, `DashboardLayout` and the shadcn UI kit.
- Add the tables above under a `telemetry` schema.
- Replace or extend `supabase/functions/gemini-chat` with the tool-using AI Coach function.
- Cross-sell: drivers on the seat marketplace can attach verified data highlights to their profile for teams scouting a seat.
