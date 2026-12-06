# Racing Companion — Research & Concept

*Working name: **Pitwall Cloud**. Status: concept / pre-build. Date: Dec 2026.*

This file covers three things: how data gets from a junior single-seater to a graph today, why the current tools leave a gap, and how a cloud product can fill it. The PRD is in `02-prd.md`. The build plan is in `03-feature-engineering.md`.

---

## 1. How the data flow works today (F4 → F3 → F2)

### 1.1 What is on the car

Every modern junior formula car has a **data logger**. Sometimes it is a separate box. Often it is built into the dash or the ECU. The logger samples sensors many times a second and writes the readings to internal memory or a removable card.

| Series (typical) | Chassis | Electronics / logger family* | Analysis software the engineer uses |
|---|---|---|---|
| Karting / club | various | AiM (MyChron, MXL/MXS/MXP dashes) | AiM Race Studio |
| Formula 4 (FIA-certified) | Tatuus F4-T421 and others | Usually a series-specified dash logger (AiM is common) | Race Studio, or an export to MoTeC i2 |
| Formula Regional (FRECA etc.) | Tatuus T-318 | Series-specified package | Vendor tool |
| FIA F3 / F2 | Dallara F3 / F2 | Marelli Motorsport (formerly Magneti Marelli) ECU + logger | **WinTAX** (Marelli's tool) |
| GT / sportscar / many national series | various | MoTeC, Bosch, Cosworth/Pi | MoTeC i2, Bosch WinDARAB, Pi Toolbox |

\* Specs change by season and championship. Confirm the exact logger and software with each series' technical regulations before you commit to a format.

**Key point:** WinTAX is not "the data". It is a desktop viewer for a proprietary file format. Every vendor has its own (Marelli, MoTeC `.ld`, AiM `.xrk/.drk`, Bosch, Pi). Underneath, all of them store the same thing:

> **A set of time-series "channels".** Each channel has a name, a unit, a sample rate and an array of values.

Typical channels and rates:

| Channel | Typical rate | Use |
|---|---|---|
| Time, lap beacon / GPS lap marker | — | Splitting the session into laps |
| Vehicle speed (wheel speeds ×4, GPS speed) | 50–200 Hz | The main analysis channel |
| Engine RPM, gear | 50–100 Hz | Shift points, gearing |
| Throttle position (pedal and/or throttle body) | 100 Hz | Throttle application |
| Brake pressure, front and rear | 100–500 Hz | Braking point, peak pressure, release (trail braking) |
| Steering angle | 100 Hz | Understeer/oversteer, smoothness |
| Lateral / longitudinal / vertical acceleration (IMU) | 100–500 Hz | Grip use, the "g-g" circle |
| Yaw rate | 100 Hz | Rotation, oversteer |
| GPS lat/lon | 10–25 Hz | Track map, racing line |
| Damper potentiometers ×4 | 200–1000 Hz | Ride, platform (engineer) |
| Temperatures and pressures (oil, water, tyres via TPMS) | 1–10 Hz | Reliability, tyre window |

A 30-minute F3 session with around 100 channels is typically **tens of MB** of raw data. That is small. Onboard video is the heavy part: **2–10 GB per session**.

### 1.2 What the engineer does after the session

1. The car comes into the garage. The engineer either plugs a laptop into the logger over Ethernet/USB or pulls the card.
2. The vendor tool (WinTAX, i2 or Race Studio) downloads the file into a local **database** organised as event → session → run → laps.
3. The engineer opens a **workbook**, a saved layout of graphs:
   - **Overlay traces** against **distance** (not time): speed, throttle, brake, steering and gear, driver A vs driver B or lap X vs lap Y.
   - **Variance / time-delta** trace: the cumulative time gained or lost along the lap. This is the most important graph in driver coaching.
   - **Track map** coloured by speed or by delta.
   - **Scatter plots** such as the g-g diagram and damper histograms.
   - **Math channels**, e.g. `understeer = steering − (wheelbase × yawRate / speed)`.
4. The engineer and driver debrief at the laptop. The coach watches onboard video on a separate device, synchronised by hand at best.
5. All of this stays **on that laptop**. Anyone not at the track gets screenshots over WhatsApp, if they get anything.

### 1.3 The answer to "how do I turn the car's file into a graph?"

This is the step you got stuck on. There are three routes, in the order you should build them:

| Route | How | Effort | Coverage |
|---|---|---|---|
| **A. Universal export** (MVP) | The engineer exports from the vendor tool to **CSV** or **ASAM MDF4** (an open automotive measurement standard that most pro tools can export). We parse those formats. | Low | Every logger, from day one |
| **B. Native parsers** | Parse the raw file straight from the card. MoTeC `.ld` has well-documented open-source parsers. AiM publishes a library for reading `.xrk` files. MDF4 has the mature `asammdf` Python library. | Medium | AiM (F4, karting, club) and MoTeC (GT, national series) |
| **C. Vendor partnerships** | Official SDKs or export plugins for Marelli WinTAX, Bosch and Pi. | Business development | F3, F2 and pro teams |

Don't reverse-engineer closed formats such as WinTAX's without a licence. Use the vendor's export or an official SDK. That is both the legal path and the one teams will trust.

Once you have arrays of `(time, value)` per channel, the "graph" is these steps (code in `03-feature-engineering.md`):

```
raw channels
  → normalise names and units          ("vCar", "Speed", "GPS_Speed" → speed_kph)
  → resample to a common time base      (e.g. 100 Hz)
  → split into laps                     (beacon, or GPS crossing the start/finish line)
  → build a distance channel            (integrate speed; correct with GPS)
  → re-index every lap on distance      (0 … lap length, e.g. every 1 m)
  → compute derived channels            (time delta vs reference, corner metrics, …)
  → store as columnar data (Parquet)    → serve downsampled chunks to the browser
  → draw with a fast canvas/WebGL chart (uPlot / ECharts), linked cursor across all charts + video
```

Re-indexing laps on **distance** is the single trick that makes overlay and delta graphs work. Two laps never take the same time, but they always cover the same metres of track.

---

## 2. The problem

| Persona | Where they are | What they can't do today |
|---|---|---|
| **Driver** (often 15–20 years old in F4/F3) | At the track, then at home or school | Review data tonight or tomorrow. Only sees what the engineer shows in a 20-minute debrief. |
| **Race engineer** | At the track, on a laptop | Share analysis easily. Spends evenings making screenshot decks. Uploads to Google Drive manually. |
| **Driver coach** | Often remote, or in the garage with no data access | See telemetry next to video. Leave comments at a precise point on the lap. |
| **Manager / parent / sponsor relations** | Anywhere in the world | See progress, results and trend without reading a telemetry trace. |

Junior teams run several cars and the driver's family usually pays. An F4 season in Europe is roughly a mid-six-figure cost per driver. Data is the most valuable output of that spend, and today it lives on one laptop.

## 3. The idea in one sentence

> **The cloud debrief room for junior racing teams.** Plug the card in, and within minutes the driver, engineer, coach and manager anywhere in the world see synced telemetry and onboard video, with an AI race coach that tells the driver exactly where they lose time and why.

Positioning: **don't replace WinTAX/i2 for the engineer's deep work.** Be the **collaboration and coaching layer on top of it**, the way Hudl did for sports video and Figma did for design files. The engineer keeps their desktop tool. Everyone else gets Pitwall.

## 4. Market and competition (high level; validate before fundraising)

| Category | Examples | Gap we exploit |
|---|---|---|
| Pro desktop analysis | Marelli WinTAX, MoTeC i2, Bosch WinDARAB, Cosworth Pi Toolbox, AiM Race Studio | Single-user and desktop-bound. No video sync for coaches, no remote access, no AI. |
| Track-day / consumer AI coaching | Garmin Catalyst, Racelogic VBOX tools | Uses its own GPS device, not the car's logger. Aimed at amateurs. No team roles. |
| Sim-racing AI coaching | Track Titan, Coach Dave Delta, etc. | Proves drivers pay for AI coaching, but sim only. |
| Generic sharing | Google Drive + WhatsApp + screenshots | No analysis. This is what teams do today. |

Beachhead: **F4 and Formula Regional teams and their driver academies**, plus independent driver coaches who work with several drivers across teams. Expand to F3/F2 (needs Marelli support) and then into karting, the high-volume segment that runs on AiM.

## 5. Why now

- Modern loggers export to open formats (CSV, MDF4), so the data no longer has to be locked in.
- Browser charting (WebGL/canvas) can now draw millions of points smoothly.
- LLMs can turn structured lap metrics into coach-quality language, provided the maths is done deterministically first (see AI design in the feature doc).
- Junior drivers and coaches already work remotely across countries.

## 6. Biggest risks (and mitigations)

| Risk | Mitigation |
|---|---|
| **Series rules on data** (some championships control or restrict data sharing) | Read each series' sporting and technical regulations. Data stays private to the team or driver by default. Offer per-series compliance modes. |
| **Proprietary formats** (WinTAX) | Start with exports (route A). Pursue official partnerships. Never ship unlicensed reverse-engineering. |
| **Teams are paranoid about data leaks** | Tenant isolation, encryption, audit log, the team owns its data, SOC 2 roadmap, an "export everything / delete everything" button. |
| **Bad internet at tracks** | Local-first desktop uploader with a resumable queue. Telemetry (small) goes first and video (large) after. Option to transcode video locally to a proxy. |
| **AI gives wrong advice** | The LLM only explains metrics computed deterministically. Every claim links to the chart and video moment. The engineer can review AI output before the driver sees it. |
