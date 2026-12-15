# Eastside Trail on East S8

- Change: paving, lamps and night pools on `east-s8` (28 lamps). Lamps are skipped under road
  bridge decks. `eastTrailLights` takes extra pools so the skatepark lamps keep their slot.
- Shared file: `web/src/square-board/sections.ts` (one line, the `lights:` entry). The Inman
  buildings work also builds on S8.
- Stacked on the trail-width branch. Stills: `docs/log/s8-trail/`.
- Perf (timed, Low, low-east entries): geometry stay 130.9, visit 126.6, walk 188.2,
  seams 171.0 MB. Sweep programs 81 Low, 97 High, none compiled after ready. One High sweep had a
  66.6 ms worst step frame against 50 ms on the other runs.
- Release: `terrain/` changed, so run `pnpm data:bake` and rebuild `web/dist`. No `pnpm data`.
