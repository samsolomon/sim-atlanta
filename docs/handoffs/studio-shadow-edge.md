# Studio shadow edge handoff (2026-11-30)

Owner: the lighting agent on the Mac Studio (worktree `weather-light`, branch `samsolomon/shadow-edge`).
Coordinator: the Air City-view Claude. For release 26; not merged until the coordinator gives the go.

## Done

- `web/src/city/shadow-box.ts`: edge fade (asked for by a negative `shadow.radius`, which only City
  sets) and High's reach, 700 to 1500 m by orbit distance. Low stays at 520 m.
- `test:perf` passed with programs and calls equal to main's.

## Next

1. Coordinator: A16 run (Low gets the fade's extra shader instructions).
2. Still to look at: a slow zoom through 1,400–3,000 m on High and a pan on Low, by eye.
3. The sibling look PR (`samsolomon/weather-light`) also appends to `docs/build-log.md`: whichever
   merges second resolves that.

## State

Web only: no `pnpm data`; a release needs a `web/dist` rebuild.
