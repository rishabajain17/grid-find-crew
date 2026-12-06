# Pitwall Cloud — Product Requirements Document (PRD)

*Version 0.1 · Owner: founder · Status: draft for review*

## 1. Summary

Pitwall Cloud is a web platform where a race engineer uploads a car's data-logger files and onboard video after each session. The driver, coach and manager can then review synchronised telemetry and video from anywhere. An **AI Race Coach** turns the data into a plain-language debrief: where the driver lost time, why, and what to try next session.

## 2. Goals and non-goals

**Goals (v1)**
1. Time from "card in laptop" to "data visible to a remote coach" is **under 10 minutes** on ordinary track Wi-Fi/4G (telemetry under 2 minutes; video can follow).
2. Drivers can review any session from any device the evening after it.
3. A coach can leave comments pinned to a **lap + distance + video timestamp**.
4. The AI debrief correctly finds the top 3 corners where time was lost, and engineers rate it "useful" at least 70% of the time.

**Non-goals (v1)**
- Replacing WinTAX/i2 for deep vehicle-dynamics or setup work (dampers, aero maps).
- Live (in-session) telemetry streaming. Junior series generally don't allow it, and it needs car-side hardware. Revisit for test days.
- Setup-change recommendations from AI. Driving coaching only in v1.

## 3. Users and permissions

| Role | Primary job | Can upload | Sees raw telemetry | Sees video | Comments | Sees AI debrief | Manage team |
|---|---|---|---|---|---|---|---|
| **Engineer** (data owner) | Ingest, check and annotate data | ✅ | ✅ all team cars | ✅ | ✅ | ✅ + can edit/approve before release | ✅ |
| **Driver** | Learn and improve | ✅ (own car, optional) | ✅ own car; teammate's if the engineer allows | ✅ | ✅ | ✅ | ❌ |
| **Coach** | Driving technique | ❌ (video only, optional) | ✅ assigned drivers | ✅ | ✅ | ✅ | ❌ |
| **Manager** (driver management, parent, academy head) | Progress, results, value for money | ❌ | Summary only (default); full view toggle | ✅ | ✅ | Summary | ❌ |
| **Team Admin** | Billing, seats, cars | ❌ | config | config | — | — | ✅ |

**Data ownership:** a team workspace owns team data. A **driver can carry their own laps with them** when they change team, but only their channels, and only if the team enables it in the contract settings. This is a strong selling point to drivers and families.

The existing app in this repo already has `profiles.user_type ∈ {driver, engineer, team, management}`. Reuse those identities. Pitwall roles are assigned **per team workspace**, because the same person can be a coach to one team and a driver in another.

## 4. Core user journeys

### J1 — Engineer: upload after a session (the "SD card moment")
1. The engineer inserts the logger card (or downloads into WinTAX/i2 and exports).
2. **Pitwall Uploader** (a small desktop app) detects the new card or export folder, then shows: *"Detected: Car #7, 14 laps, Misano, 06 Dec 14:32. Assign to: Event 'Misano R3' → Session 'FP2' → Driver 'A. Rossi'?"* It pre-fills all of this from file metadata and the calendar.
3. One click. Telemetry uploads in seconds. Video from the camera card is queued, with optional local transcode to a 1080p proxy.
4. Processing runs in the cloud: laps, best lap, theoretical best and AI debrief draft.
5. The engineer gets a notification "FP2 processed". They can rename laps, mark out-laps and in-laps, add notes such as "new front wing setting", then **release** to driver/coach/manager.

Fallback: a browser drag-and-drop page (no install), for exported CSV/MDF4 and video.

### J2 — Driver: evening review
1. Phone notification: "Your FP2 debrief is ready. Best 1:38.412 (P4). Theoretical best 1:37.905."
2. Opens the **Debrief** view, which shows the AI summary, the top 3 time-loss corners and a "watch it" button for each.
3. Taps "T8 – 0.21s lost": the video jumps to T8 on the best lap next to the reference lap (teammate or own best), with speed/brake/throttle traces under it.
4. Asks the AI Coach: "Am I braking too early into T1 compared to Marco?" It answers with numbers and a link to the overlay.

### J3 — Coach (remote): annotate
1. Opens the driver's session in the **Analysis** workspace: overlay chart, delta trace, track map and video, all linked to one cursor.
2. Scrubs to T4 and drops a comment: "Release brake more gradually, you're unloading the front here." The comment pins to lap 9, 1,842 m and video 00:12:31.
3. The driver and engineer are notified. The thread lives on that exact spot.

### J4 — Manager: weekly view
1. Opens the **Driver Overview**, a season timeline with gap to fastest per session, sector ranks, consistency score, coach notes and AI "focus areas".
2. Exports a PDF progress report for sponsors.

## 5. Functional requirements

Priority: **P0** = MVP, **P1** = v1 launch, **P2** = later.

### 5.1 Workspace and organisation
- P0 Team workspace, invite by email, role assignment per workspace.
- P0 Entities: Team → Car → Driver; Season → Event (track, dates) → Session (FP/Q/Race/Test) → Run → Lap.
- P1 Track library: start/finish line, sector lines, corner names/numbers and pit lane geofence per circuit (layout versions).
- P2 Driver portable profile across teams.

### 5.2 Ingestion
- P0 Web drag-and-drop upload of **CSV** and **MDF4** exports, with resumable uploads.
- P0 Channel-mapping wizard: map file channel names to canonical channels (saved per team and logger profile, so it happens once).
- P1 Desktop **Uploader** (Windows/macOS): watches SD card and export folders, offline queue, telemetry-first prioritisation, local video proxy transcode.
- P1 Native **AiM `.xrk`** and **MoTeC `.ld`** parsing.
- P0 Video upload (MP4/MOV), with server-side transcode to HLS (adaptive streaming) and thumbnails.
- P2 Marelli/WinTAX, Bosch and Pi native support through partnerships.
- P0 Duplicate detection (file hash). Re-upload never creates duplicate sessions.

### 5.3 Processing
- P0 Lap detection: beacon channel if present, else GPS start/finish line crossing, else manual.
- P0 Out-lap, in-lap and invalid lap flagging (pit lane geofence, lap time outliers).
- P0 Distance channel and per-lap distance re-indexing.
- P0 Best lap, sector times, **theoretical best** (sum of best sectors or mini-sectors).
- P0 Time-delta channel vs a chosen reference lap.
- P1 Corner segmentation and per-corner metrics (brake point, min speed, throttle pickup, exit speed, time in corner).
- P1 Video ↔ telemetry sync: automatic (GPS time / camera metadata) plus manual 2-point sync tool.
- P1 Track map generated from GPS. Fallback: reconstruct from speed + yaw rate/lat-g.

### 5.4 Analysis UI
- P0 **Overlay chart**: stacked traces (speed, throttle, brake, steering, gear, RPM, long/lat g) vs distance, multiple laps, linked cursor and zoom.
- P0 **Delta trace** above the overlay.
- P0 **Track map** with the cursor dot, coloured by speed or delta.
- P0 Lap table: lap times, sectors, best highlighted, theoretical best.
- P1 **Video panel** synced to the cursor, with side-by-side video for two laps (if both have video).
- P1 g-g scatter, histogram and custom math channels (simple expression editor).
- P1 Saved layouts ("workbooks"), per user and shareable.
- P1 Compare across sessions, drivers and events (same track).

### 5.5 Collaboration
- P0 Comments pinned to session / lap / distance / video time, with @mentions.
- P1 Engineer "release" gate before driver/coach/manager see a session.
- P1 Notifications: in-app, email, push (PWA).
- P1 Session notes: setup sheet fields (tyre pressures, wing, ride height), weather and track temp.
- P2 Shareable read-only link that expires (for a prospective team or sponsor).

### 5.6 AI Race Coach
- P1 Auto-debrief per session: summary, top 3 time-loss corners with cause and evidence, consistency and a single priority for next session.
- P1 Chat: ask questions about any session. Answers cite numbers and open the relevant chart/video moment.
- P1 Engineer review mode: edit or approve the AI debrief before release (toggle per team).
- P2 Progress memory across a season ("You've fixed T1 braking since Imola; T8 exit is now your biggest loss").
- P2 Coach "voice": the coach's own notes feed the AI's style and priorities.

### 5.7 Manager reporting
- P1 Driver overview dashboard: gap-to-fastest trend, consistency, coach notes, focus areas.
- P2 PDF report export with sponsor branding.

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | A 30-minute telemetry file is processed in under 60 s (p95). Chart pan/zoom stays at 60 fps with 10 laps × 10 channels. First chart paints in under 2 s. |
| Upload resilience | Resumable chunked upload survives network drops and laptop sleep. Telemetry always uploads before video. |
| Security | Tenant isolation through row-level security. Encryption at rest and in transit. Signed URLs for media. Audit log of who viewed and downloaded what. |
| Privacy | Many drivers are minors: parental consent flow, minimal PII, GDPR data export and deletion. |
| Availability | 99.5% (v1). Uploads are never lost: raw files are stored before processing starts. |
| Storage cost | Video is the main cost. Keep proxies hot, move originals to cold storage after N days, with per-plan limits. |
| Devices | Analysis on desktop/laptop browsers. Debrief, comments and video on mobile (PWA). |

## 7. Success metrics

- **Activation:** % of new teams who upload their first session within 7 days.
- **Core loop:** sessions uploaded per team per event weekend (target: all of them).
- **Remote engagement:** % of sessions viewed by a non-uploader within 24 h (the core value).
- **AI value:** debrief helpful rating; % of drivers who open the debrief before the next session.
- **Retention:** teams active across 3+ events per season; renewal rate.

## 8. Business model (starting hypothesis)

| Plan | Who | Price hypothesis | Includes |
|---|---|---|---|
| **Driver** | Individual driver / family with own engineer or coach | ~$49–99 / month | 1 car, 3 collaborators, AI coach, 500 GB video |
| **Team** | F4/FR/F3 teams | ~$200–400 / car / month (seasonal billing) | Unlimited collaborators, release gate, workbooks, more storage |
| **Academy / Federation** | Driver academies, national federations | Custom | Multi-team, cross-driver benchmarking, SSO |
| **Coach** | Independent coaches | Free seat via a paying driver/team, or Pro tier for their own library | Multi-driver inbox |

Compared with a mid-six-figure season budget per driver, a few thousand dollars a year is easy to justify. The coach is the **viral loop**: each coach works with several drivers across several teams.

## 9. Go-to-market

1. **Design partners:** 3–5 F4/FR teams plus 3 independent driver coaches, free for a season in exchange for weekly feedback and data to tune the AI.
2. Launch at a specific championship paddock, through the coach network and driver academies.
3. Content: weekly "AI debrief of the week" (anonymised) on social media.
4. Later: an official partnership with a series or logger vendor (e.g. a recommended data cloud for a championship).

## 10. Release plan

| Milestone | Scope | Target |
|---|---|---|
| **M0 Prototype** (2–3 wk) | CSV/MDF4 upload → laps → overlay + delta + track map in browser, single user | Show to 3 engineers |
| **M1 MVP** (+6 wk) | Workspaces and roles, web upload, video upload + manual sync, comments, lap table, theoretical best | 2 design-partner teams at a real event |
| **M2 v1** (+8 wk) | Desktop uploader, AiM/MoTeC native, corner metrics, AI debrief + chat, release gate, notifications | Paid pilot for a season |
| **M3** | Manager dashboard and PDF, season progress memory, cross-session compare, Marelli partnership | Scale to F3 |

## 11. Open questions

1. Which F4 championship is the first target, and what logger/dash does it specify for the current season?
2. Do that series' regulations limit sharing data outside the team (e.g. with a remote coach)?
3. Does the engineer keep primary analysis in WinTAX/i2 (Pitwall as the sharing layer), or will some teams switch fully?
4. Onboard video: championship-supplied camera files, team GoPro, or AiM SmartyCam? Each needs a different sync approach.
5. Is the paying customer the team or the driver's family in the first market?
