"""Ranks days by OBSERVED fog at VIDP during 05:00-08:00 IST (= 23:30-02:30 UTC)."""
from datetime import datetime, timedelta, timezone

from validation.metar_validation import END, START, EVENT_THRESHOLD_M, fetch_metar

CHECK = ["2025-12-28", "2026-01-04", "2026-01-11"]


def window_vis(rows, date):
    d = datetime.strptime(date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    lo, hi = d - timedelta(minutes=30), d + timedelta(hours=2, minutes=30)
    return [v for t, v in rows if lo <= t <= hi]


def stats(rows, date):
    vis = window_vis(rows, date)
    if len(vis) < 6:
        return None
    below = sum(v < EVENT_THRESHOLD_M for v in vis) / len(vis)
    return {"date": date, "n": len(vis), "min": round(min(vis)),
            "max": round(max(vis)), "below": below}


def show(s):
    print(f"{s['date']}  n={s['n']:>2}  min={s['min']:>5} m  max={s['max']:>5} m  below {EVENT_THRESHOLD_M} m: {s['below']:.0%}")


rows, _ = fetch_metar("VIDP")
days, d = [], datetime.strptime(START, "%Y-%m-%d") + timedelta(days=1)
while d <= datetime.strptime(END, "%Y-%m-%d"):
    s = stats(rows, d.strftime("%Y-%m-%d"))
    if s:
        days.append(s)
    d += timedelta(days=1)

print("Observed METAR on the 3 current replay dates:")
for date in CHECK:
    s = stats(rows, date)
    show(s) if s else print(date, "no data")

print("\nTop 10 days by persistent observed fog (lowest best-case visibility 05:00-08:00 IST):")
for s in sorted(days, key=lambda x: (x["max"], x["min"]))[:10]:
    show(s)