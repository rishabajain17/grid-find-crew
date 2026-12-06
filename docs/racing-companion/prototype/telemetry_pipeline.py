"""
Pitwall Cloud - reference telemetry pipeline (prototype).

Turns a logger export (CSV with a time column + channels) into:
  - laps (from a beacon channel or a GPS start/finish line)
  - a distance channel, with every lap re-indexed on distance
  - a time-delta trace vs a reference lap
  - per-corner metrics (brake point, min speed, throttle pickup, time lost)
  - an overlay PNG (speed / throttle / brake / delta) - the "WinTAX view"

Usage:
    pip install pandas numpy matplotlib
    python telemetry_pipeline.py session.csv            # real export
    python telemetry_pipeline.py --demo                 # synthetic session

Expected CSV columns (map yours in CHANNEL_ALIASES):
    time_s, speed_kph, throttle_pct, brake_bar, [lap_beacon | gps_lat, gps_lon]
"""
from __future__ import annotations

import json
import sys

import numpy as np
import pandas as pd

# 1. Channel normalisation: every logger names things differently.
CHANNEL_ALIASES = {
    "time_s": ["time", "Time", "time_s", "Time [s]"],
    "speed_kph": ["speed", "Speed", "vCar", "GPS_Speed", "Ground Speed", "speed_kph"],
    "throttle_pct": ["throttle", "TPS", "Throttle Pos", "rThrottle", "throttle_pct"],
    "brake_bar": ["brake", "Brake Press Front", "pBrakeF", "brake_bar"],
    "lap_beacon": ["beacon", "Beacon", "lap_beacon"],
    "gps_lat": ["lat", "GPS Latitude", "gps_lat"],
    "gps_lon": ["lon", "GPS Longitude", "gps_lon"],
}

RATE_HZ = 100  # common time base
DIST_STEP_M = 1.0  # distance grid for lap overlays


def normalise(df: pd.DataFrame) -> pd.DataFrame:
    out = {}
    for canon, aliases in CHANNEL_ALIASES.items():
        for a in aliases:
            if a in df.columns:
                out[canon] = df[a].astype(float)
                break
    if "time_s" not in out or "speed_kph" not in out:
        raise ValueError("Need at least a time and a speed channel")
    return pd.DataFrame(out)


def resample(df: pd.DataFrame, rate_hz: int = RATE_HZ) -> pd.DataFrame:
    t = np.arange(df.time_s.iloc[0], df.time_s.iloc[-1], 1.0 / rate_hz)
    res = {"time_s": t}
    for c in df.columns:
        if c == "time_s":
            continue
        res[c] = np.interp(t, df.time_s.values, df[c].values)
    return pd.DataFrame(res)


# 2. Distance: integrate speed (m/s) over time.
def add_distance(df: pd.DataFrame) -> pd.DataFrame:
    v = df.speed_kph.values / 3.6
    dt = np.diff(df.time_s.values, prepend=df.time_s.values[0])
    df["dist_m"] = np.cumsum(v * dt)
    return df


# 3. Lap splitting: beacon rising edge, else GPS proximity to the start line.
def lap_starts(df: pd.DataFrame, sf_latlon: tuple[float, float] | None = None) -> np.ndarray:
    if "lap_beacon" in df:
        b = df.lap_beacon.values > 0.5
        return np.where(b[1:] & ~b[:-1])[0] + 1
    if sf_latlon and "gps_lat" in df:
        lat0, lon0 = sf_latlon
        dy = (df.gps_lat.values - lat0) * 111_320
        dx = (df.gps_lon.values - lon0) * 111_320 * np.cos(np.radians(lat0))
        near = np.hypot(dx, dy) < 15  # within 15 m of the line
        idx, last_t = [], -1e9
        for i in np.where(near[1:] & ~near[:-1])[0] + 1:
            if df.time_s.values[i] - last_t > 20:  # debounce
                idx.append(i)
                last_t = df.time_s.values[i]
        return np.array(idx)
    raise ValueError("No beacon or GPS start/finish - laps must be split manually")


def split_laps(df: pd.DataFrame, starts: np.ndarray) -> list[pd.DataFrame]:
    laps = []
    for n, (a, b) in enumerate(zip(starts[:-1], starts[1:]), start=1):
        lap = df.iloc[a:b].copy()
        lap["lap_time_s"] = lap.time_s - lap.time_s.iloc[0]
        lap["lap_dist_m"] = lap.dist_m - lap.dist_m.iloc[0]
        lap.attrs["lap"] = n
        lap.attrs["time"] = float(lap.lap_time_s.iloc[-1])
        lap.attrs["length"] = float(lap.lap_dist_m.iloc[-1])
        laps.append(lap)
    return laps


# 4. Re-index on distance: the trick that makes overlays and deltas work.
def on_distance(lap: pd.DataFrame, grid: np.ndarray) -> pd.DataFrame:
    # Normalise to the reference length so small distance drift doesn't misalign corners.
    d = lap.lap_dist_m.values * (grid[-1] / lap.attrs["length"])
    out = {"dist_m": grid}
    for c in ["lap_time_s", "speed_kph", "throttle_pct", "brake_bar"]:
        if c in lap:
            out[c] = np.interp(grid, d, lap[c].values)
    return pd.DataFrame(out)


def delta_trace(lap: pd.DataFrame, ref: pd.DataFrame) -> np.ndarray:
    """+ = lap is slower than reference at that point on track."""
    return lap.lap_time_s.values - ref.lap_time_s.values


# 5. Corners: low-speed regions between straights.
def find_corners(ref: pd.DataFrame, min_drop_kph: float = 25) -> list[tuple[int, int, int]]:
    """Return (entry_idx, apex_idx, exit_idx) on the distance grid."""
    v = pd.Series(ref.speed_kph.values).rolling(25, center=True, min_periods=1).mean().values
    corners, i, n = [], 0, len(v)
    while i < n - 1:
        # local minimum
        if v[i] <= v[max(i - 1, 0)] and v[i] < v[i + 1]:
            lo, hi = i, i
            while lo > 0 and v[lo - 1] >= v[lo]:
                lo -= 1
            while hi < n - 1 and v[hi + 1] >= v[hi]:
                hi += 1
            if min(v[lo], v[hi]) - v[i] > min_drop_kph:
                corners.append((lo, i, hi))
            i = hi
        i += 1
    return corners


def corner_metrics(lap: pd.DataFrame, ref: pd.DataFrame, corners, delta: np.ndarray) -> list[dict]:
    rows = []
    for k, (lo, apex, hi) in enumerate(corners, start=1):
        seg = slice(lo, hi + 1)

        def brake_point(df):
            if "brake_bar" not in df:
                return None
            b = df.brake_bar.values[seg]
            idx = np.argmax(b > 2.0)  # first sample above 2 bar
            return float(df.dist_m.values[lo + idx]) if b.max() > 2.0 else None

        def throttle_pickup(df):
            if "throttle_pct" not in df:
                return None
            t = df.throttle_pct.values[apex: hi + 1]
            idx = np.argmax(t > 90)
            return float(df.dist_m.values[apex + idx]) if t.max() > 90 else None

        rows.append({
            "corner": k,
            "dist_m": float(ref.dist_m.values[apex]),
            "time_lost_s": round(float(delta[hi] - delta[lo]), 3),
            "min_speed_kph": round(float(lap.speed_kph.values[seg].min()), 1),
            "ref_min_speed_kph": round(float(ref.speed_kph.values[seg].min()), 1),
            "brake_point_m": brake_point(lap),
            "ref_brake_point_m": brake_point(ref),
            "full_throttle_m": throttle_pickup(lap),
            "ref_full_throttle_m": throttle_pickup(ref),
            "exit_speed_kph": round(float(lap.speed_kph.values[hi]), 1),
            "ref_exit_speed_kph": round(float(ref.speed_kph.values[hi]), 1),
        })
    return sorted(rows, key=lambda r: -r["time_lost_s"])


def plot_overlay(lap, ref, delta, path="example-overlay.png"):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    chans = [c for c in ["speed_kph", "throttle_pct", "brake_bar"] if c in lap]
    fig, axes = plt.subplots(len(chans) + 1, 1, sharex=True, figsize=(14, 2.2 * (len(chans) + 1)))
    axes[0].plot(ref.dist_m, delta, color="purple")
    axes[0].axhline(0, color="grey", lw=0.5)
    axes[0].set_ylabel("Δt [s]")
    for ax, c in zip(axes[1:], chans):
        ax.plot(ref.dist_m, ref[c], label=f"ref L{ref.attrs.get('lap')}", color="tab:blue")
        ax.plot(lap.dist_m, lap[c], label=f"L{lap.attrs.get('lap')}", color="tab:red")
        ax.set_ylabel(c)
    axes[1].legend(loc="upper right")
    axes[-1].set_xlabel("Distance [m]")
    fig.tight_layout()
    fig.savefig(path, dpi=110)
    return path


def run(df_raw: pd.DataFrame, sf=None):
    df = add_distance(resample(normalise(df_raw)))
    laps = split_laps(df, lap_starts(df, sf))
    # Drop out/in laps: keep laps within 107% of the fastest.
    fastest = min(l.attrs["time"] for l in laps)
    valid = [l for l in laps if l.attrs["time"] < fastest * 1.07]
    best = min(valid, key=lambda l: l.attrs["time"])
    grid = np.arange(0, best.attrs["length"], DIST_STEP_M)
    ref = on_distance(best, grid)
    ref.attrs["lap"] = best.attrs["lap"]
    # Analyse the median valid lap against the best (a typical "where do I lose" question).
    target = sorted(valid, key=lambda l: l.attrs["time"])[len(valid) // 2]
    lap = on_distance(target, grid)
    lap.attrs["lap"] = target.attrs["lap"]
    delta = delta_trace(lap, ref)
    corners = find_corners(ref)
    metrics = corner_metrics(lap, ref, corners, delta)
    summary = {
        "laps": [{"lap": l.attrs["lap"], "time_s": round(l.attrs["time"], 3)} for l in laps],
        "best_lap": best.attrs["lap"],
        "compared_lap": target.attrs["lap"],
        "total_delta_s": round(float(delta[-1]), 3),
        "corners_by_time_lost": metrics,
    }
    return summary, lap, ref, delta


def synthetic_session(n_laps=6, seed=1) -> pd.DataFrame:
    """A fake 2.4 km track with 4 corners, plus driver variation per lap."""
    rng = np.random.default_rng(seed)
    corners = [(400, 90), (1000, 140), (1500, 70), (2100, 160)]  # (dist m, apex kph)
    track_len, vmax = 2400.0, 240.0
    rows, t, beacon_t = [], 0.0, []
    for lap in range(n_laps):
        late = rng.normal(0, 4, len(corners))  # driver variation in min speed
        d = 0.0
        beacon_t.append(t)
        while d < track_len:
            v = vmax
            brake = 0.0
            for (cd, apex), dv in zip(corners, late):
                apex_v = apex + dv
                dist_to = cd - d
                # braking zone ~ v^2 relationship, accel zone after apex
                if 0 <= dist_to < 180:
                    v_c = apex_v + (vmax - apex_v) * (dist_to / 180) ** 0.6
                    if v_c < v:
                        v, brake = v_c, 80 * (1 - dist_to / 180) + 10
                elif -250 < dist_to < 0:
                    v_c = apex_v + (vmax - apex_v) * (-dist_to / 250) ** 0.8
                    v = min(v, v_c)
            throttle = 0.0 if brake > 0 else min(100.0, 40 + (v / vmax) * 60)
            rows.append((t, v + rng.normal(0, 0.3), throttle, brake))
            dt = 0.01
            d += v / 3.6 * dt
            t += dt
    df = pd.DataFrame(rows, columns=["Time", "vCar", "TPS", "pBrakeF"])
    df["Beacon"] = 0.0
    for bt in beacon_t[1:] + [t - 0.02]:
        i = int(np.searchsorted(df.Time.values, bt))
        df.loc[i: i + 2, "Beacon"] = 1.0
    df.loc[0:2, "Beacon"] = 1.0
    return df


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] != "--demo":
        raw = pd.read_csv(sys.argv[1])
    else:
        raw = synthetic_session()
    summary, lap, ref, delta = run(raw)
    print(json.dumps(summary, indent=2))
    print("chart:", plot_overlay(lap, ref, delta))
