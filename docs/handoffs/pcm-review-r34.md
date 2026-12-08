# Ponce City Market rework after release 34 (east-s6, 2026-12-07)

- Branch `pcm-review-r34`. Model: `web/src/city/ponce-city-market{,-roof,-tower,-facade}.ts`.
  Sources, estimates and review cameras: `docs/landmarks/ponce-city-market.md`. Stills:
  `docs/log/pcm-review-r34/`.
- Thin free-standing geometry is eaten by the City ink pass (see the landmark doc) before you add
  strings, wires or open lettering.
- No water tower is drawn: none shows in any photograph and the tank is inside the clock tower.
- The tower strings look seasonal; they are shown all year.
- Deploy: rebuild `web/dist`; no data or bake change.
- Waits on the coordinator's go to merge. Next for this worktree: New Realm Brewing
  (`osm:way:961282227`) and Two Urban Licks (`osm:way:211747265`).
