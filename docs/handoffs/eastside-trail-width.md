# Eastside Trail width (East S6 and S7)

- Change: concrete 5.5 m to 4.3 m, shoulders 0.6 m (`TRAIL_SHOULDER`), lamps 3 m off the
  centreline. Bridge decks keep 5.5 m (`TRAIL_DECK_WIDTH`). The 725 Ponce patio widens to meet
  the new edge because it is placed from `TRAIL_WIDTH`.
- Evidence: measurement in `docs/landmarks/old-fourth-ward.md`; stills in `docs/log/trail-width/`.
- Perf (timed, Low, low-east entries): geometry stay 130.9, visit 126.6, walk 188.2,
  seams 170.9 to 171.0 MB. Sweep programs 81 Low, 97 High, none compiled after ready.
- Release: `terrain/` changed, so run `pnpm data:bake` and rebuild `web/dist`. No `pnpm data`.
- `low-east-walk-april` and `-july` fail on main already and were not run.
