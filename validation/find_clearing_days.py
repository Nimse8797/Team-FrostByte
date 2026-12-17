"""Days where OBSERVED visibility at VIDP is below 500 m at 05:00 IST and first reaches
1000 m or more between 08:00 and 10:30 IST. Uses METAR only, not our forecast."""
from datetime import datetime, timedelta, timezone

from validation.metar_validation import END, START, fetch_metar

IST_OFFSET = timedelta(hours=5, minutes=30)


def readings(rows, date):
    """(IST time as HH:MM, visibility m) from 05:00 to 10:30 IST."""
    d = datetime.strptime(date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    lo, hi = d - timedelta(minutes=30), d + timedelta(hours=5)       # 05:00-10:30 IST
    return [((t + IST_OFFSET).strftime("%H:%M"), round(v)) for t, v in rows if lo <= t <= hi]


rows, _ = fetch_metar("VIDP")
d, found = datetime.strptime(START, "%Y-%m-%d") + timedelta(days=1), []
while d <= datetime.strptime(END, "%Y-%m-%d"):
    date = d.strftime("%Y-%m-%d")
    r = readings(rows, date)
    if len(r) >= 8 and r[0][1] < 500:
        clear = next(((t, v) for t, v in r if v >= 1000), None)
        if clear and "08:00" <= clear[0] <= "10:30":
            found.append((r[0][1], date, clear, [v for _, v in r]))
    d += timedelta(days=1)

print(f"{len(found)} clearing days (visibility at 05:00 IST, first >=1000 m, series 05:00-10:30):")
for first, date, clear, series in sorted(found, key=lambda x: (x[0], [-ord(c) for c in x[1]])):
    print(date, "05:00 =", first, "| clears", clear[0], "=", clear[1], "|", series)