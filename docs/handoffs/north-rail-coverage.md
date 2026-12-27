# North Line coverage before the first Buckhead rail packet

Refs #1309 #1259. This change affects tests only. Normal builds still have the switch off. No new data source, rebuild or deployment is required.

## Evidence

The manifest in `web/src/city/route-interval.test.ts` is independent of the generated board list. In metres from Five Points it follows Brookwood Station and R16 from z −4900 to −6500, then 0/40/31 and 0/40/30 to −8100. The last two cells have **timetable paths only**. They provide no evidence of track, running height, a platform or a visible train. Those require the next packets and a crossing replay.

The test chains both mains from the staged OpenStreetMap transport rows. Adjacent staged ports must match exactly. The checked-in axes used to draw the track round independently, e.g. x 731.48 versus 731.47 at z −5700. The comparison allows less than 2 cm there. Both North Line digests cover the ordered source way IDs and plan points only. On an intentional upstream change, inspect the directed endpoints and compare both drawn mains before updating the digests. The train checks use the staged timetable’s first ordinary Friday at 14:00 Atlanta time, with a 03:30 no-service control. Red and Gold need through trips in both directions, each mapped to its own drawn run, with a Lindbergh stop between its terminals. A short turn cannot supply the through-trip count.

## Reproduce

Run `pnpm data`, then `pnpm test:release`. A source-only local checkout can still skip staged tests outside strict mode. In strict mode missing or zero-length inputs fail before the skip. CI can set `SKIP_BROWSER_TESTS=1` to omit Chrome only. A Studio release needs Chrome. For a focused check run `PIPELINE_TESTS=strict pnpm --filter web exec vitest run src/city/route-interval.test.ts tests/train-edge.test.ts tests/follow-north.test.ts`.

A normal data run on f0aa90699 supplied every input. The first strict run had an early R16 request and an East S9 browser timeout. With the same data, untouched merged main 4e86dc17e passed the whole strict suite including both browsers (3,247 web passes, three skips, 31 worker passes). No timeout or assertion changed. Six isolated negative runs each failed as expected when removing a required file, R16, Gold service, one R16 way or the intervening cell, or duplicating the mains. The empty-file check uses a disposable directory.

The changed suite passed TypeScript and all 10 focused tests. The first full run repeated the early R16 request and three holiday checks collided on port 5173. The full rerun passed with 3,250 web tests, three skips and 31 worker tests, plus Rust and pipeline checks. The invocation used `CITY_HOLIDAY_PORT=18221 CITY_CHRISTMAS_PORT=18222 CITY_SNOW_PORT=18223 CITY_TRAIN_EDGE_PORT=18224 VITEST_MAX_WORKERS=3 pnpm test:release`.

PR 1 estimate 2 / 4 / 6 h. Actual 10:51:46–11:13:20 EST, 0.36 h wall including 0.07 h diverted to the opening review. About 0.29 h on PR 1 including normal data, baseline and release runs, of which about 0.14 h was waiting on jobs without other PR work. No performance queue or coordinator wait. The public raw input cache was already available.
