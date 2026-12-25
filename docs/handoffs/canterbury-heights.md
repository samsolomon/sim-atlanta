# Canterbury Junction heights · 25 December 2026 · Refs #1157 and #1228

Branch samsolomon/canterbury-heights from 95095239d. Local draft, not pushed. No model is built: that waits for Sam's yes to the survey version.

- `pipeline/prototypes/canterbury/survey.json`: USGS lidar medians every 4 m on the four mapped tracks, to 1,000 m past the split.
- `pipeline/prototypes/canterbury/profile.py` writes `profile.json`, one height table per track in the `north-profile-study.json` row format. `LENGTH` sets how far each line runs, now 760 m.
- `web/scripts/rail-kit/canterbury-profile.test.ts` checks the table against samples left out of the fit, the grades, the split, and at least 6.7 m between the west deck and both centre tracks.

Agreed for the lab: stop at 600 m, just past the crossing, with a plain cut end. Girders 1.45 m deep, and a check for one railway passing over another from the start.

At 760 m the four heights match only in passing. The outer pair is still about 9 m up on its bridge and coming down. The mapped bridges end at 922 m (east) and 908 m (west).

Not measured: railhead, girder depth, clearances, piers. Track by direction is inferred.
