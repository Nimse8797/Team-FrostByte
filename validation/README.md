# Forecast validation (Member 3)

This checks how well the forecast visibility used by FogWindow matched real airport observations.
The classifier is a rule-based heuristic, not a trained ML model, and its thresholds are project
choices, not an official road-safety standard.

## Method

- Forecast: Open-Meteo historical forecast API, hourly visibility at the Delhi airport (VIDP) coordinates.
- Observations: METAR visibility for VIDP from the Iowa Environmental Mesonet, converted from miles to metres.
- Period: 1 Dec 2025 to 31 Jan 2026, fog-prone hours only (about 00:30-11:30 IST).
- Pairing: each forecast hour is matched with the nearest METAR within 30 minutes; hours with none are skipped.
- Event: visibility below 1,000 m. This was fixed before any metrics were calculated and has not been changed.

## Results (VIDP, 682 paired hours, 100% of fog-hours matched)

- Hits (warned, fog observed): 126
- Misses (no warning, fog observed): 218
- False alarms (warned, no fog observed): 16
- Correct clear: 322
- Precision: 0.887 (when the forecast warns, it is usually right)
- Recall: 0.366 (it flagged about 37% of observed low-visibility hours)
- False-alarm rate: 0.047
- Miss rate: 0.634

The forecast is too optimistic about fog. This is why the app says "lower predicted fog exposure",
never "safe", and why it shows confidence and data age. Do not read a "clear" forecast as proof of
clear roads.

## Limitations

- Only VIDP was validated. VIAG (Agra) returned no METAR visibility data from the source.
- An airport reading does not represent visibility along the whole highway.
- The forecast was taken at the airport's own coordinates, so road-to-airport distance is not tested.
- One winter period and a small sample: results are indicative, not a calibrated safety claim.
- METAR visibility is reported in coarse steps.

## Replay scenarios

Replay runs the real planner and risk code on saved Open-Meteo forecasts. The dates were chosen from
observed METAR, not from our forecast. Replay always shows what our forecast said.

- replay-2025-12-24-forecast-miss: observed 97 m at 05:00 IST, fog until 10:00 IST; our forecast showed no fog.
- replay-2025-12-29-dense: observed 48 m at every reading from 05:00 to 08:00 IST; our forecast advises postponing.
- replay-2025-12-29-partial: same day with SIMULATED missing visibility data, to test unknown handling.

Fog-free observed days are not included. The 4 Jan 2026 date originally planned was clear at VIDP.

## Reproduce

- python -m validation.metar_validation (writes validation_report.json)
- python -m validation.export_frontend (writes validation_report_frontend.json)
- python -m backend.replay.capture (re-saves replay weather)

## Data attribution

- Weather data by Open-Meteo.com (https://open-meteo.com), licensed CC BY 4.0. Visibility values were classified into fog levels by this project (modified).
- Observations: METAR via the Iowa Environmental Mesonet, Iowa State University.
