# Tests take their dates from the staged feed (2026-12-25)

MARTA published a feed that starts 2026-12-26 (`1c83d9f8b18b`). Releases still ship `f6a02f3b32a1`,
which starts 2026-12-12. Seven web tests used fixed December dates, so they failed in any CI run that
missed the map-data cache. Refs #1207.

- **Cause:** no service on those dates. The timetable did not move: all 6,851 rail and streetcar trips
  match to the second, so the clock times in the tests stay (14:02 and 14:08 at King Memorial,
  14:12, 14:10 and 17:41 at Georgia State).
- **Fix:** `web/src/testing/feed-days.ts`. `ordinaryDay()` reads the staged calendar and returns the first
  weekday asked for that has no added or removed service. That is Friday 2026-12-18 in the old feed and
  2027-01-08 in the new one, because New Year's Day is a holiday. Its own test holds both calendars.
- `follow-north` and `train-edge` had the same fixed date. CI skips them. They follow the feed now too.
- The projection rules stay on their frozen synthetic calendar. The check inside the staged feed now
  runs for any feed, not only one that ends 2027-04-16.

**Still on fixed dates.** With the new feed these run without MARTA trains, and nothing fails:

- `scripts/share-previews.mjs`, `scripts/perf-budget.mjs` and `web/src/core/perf-budget.json` (2026-12-14),
  and the phone links in `docs/perf.md`. The share pictures would lose their trains, and `test:perf`
  would measure less than visitors see. Move them in the release that ships the new feed.
- `scripts/check-follow-link.mjs` (2026-12-18) waits for a streetcar and would time out.
- `scripts/program-sweep.mjs` (2026-12-14, by default).

**Before a feed's first day** the app shows no MARTA trains but still says Timetable. The added holiday
services on 12-24 and 12-25 do run, although they are dated before the new feed's first day.
