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

**Scripts.** `share-previews`, `test:perf` and `check-follow-link` used fixed December dates too. With the new
feed the first two would have shown or measured no MARTA trains and still passed. They now take the first
ordinary Monday or Friday from the feed the page loads (`scripts/feed-clock.mjs`) and exit with an error when no
MARTA trains run. The share pictures also stay out of the weeks when Christmas decor is up, which gives
2027-01-04 with either feed. In `perf-budget.json`, `low-christmas-midtown` moved to 2026-12-28, an ordinary Monday in both
feeds. The April and July entries never had MARTA trains; they now say so with `trains: false`.

- Still fixed: the phone links in `docs/perf.md` and the default date of `scripts/program-sweep.mjs`.
- The Christmas entry needs a feed that covers late December. A later feed will stop `test:perf` there, and
  someone must then decide what that entry measures.

**Before a feed's first day** the app shows no MARTA trains but still says Timetable. The added holiday
services on 12-24 and 12-25 do run, although they are dated before the new feed's first day.
