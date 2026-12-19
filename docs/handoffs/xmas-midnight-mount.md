# Christmas lights at the January cutoff

Issue #1119. Integration owner is the dispatched worker on
`samsolomon/xmas-midnight-mount`, based on `e1c4c4474`.

- A row mount that changes the holiday flag applies the existing scene-wide
  season update in the same turn. An ordinary mount still updates its own board.
- `web/tests/christmas-midnight.test.ts` pins January 7 at 00:00:05 ET. It moves a
  Brookwood row through the boundary and checks the shared flag and downtown
  tree before the next atmosphere update. The base kept the tree lit and the
  fix removes it. The holiday and house LOD tests passed alongside it (26 tests).
- Woodruff Park at 150 m in [midnight](../log/xmas-midnight/night.jpg) and
  [daylight](../log/xmas-midnight/day.jpg). Daylight uses a lighting override at the
  same simulated cutoff.
- Release with a fresh `pnpm data:bake` and a `web/dist` rebuild. The City source
  change rolls the downtown transport bake fingerprint.
- Next step is the coordinator's review and merge decision after draft PR checks.
