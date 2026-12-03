# Gulch deck as a built slab (Studio)

- **Owner:** Studio gulch-undercroft agent. Coordinator: the Air city-view Claude.
- **Branch:** `samsolomon/gulch-slab-1`, increment 1. Do not merge until the coordinator confirms
  Sam has seen the sheet. Close #797 when it merges (its Congress Center doors are carried here).
- **Plan:** [gulch-deck-slab.md](../plans/gulch-deck-slab.md). Sheets: `docs/log/undercroft/slab1-*.jpg`.
- **Flag:** `slab.on` (`web/src/terrain/slab.ts`), dev only, `&slab=on`. Off in production.
- **Fixture:** `web/src/city/fixtures/gulch-slab.json`, from `pipeline/scripts/gulch_slab.py`
  (needs `data/raw/lost-deck/surface.npz` from `lost_deck.py scan`). Tied to the ground grid's
  sha256: re-run it if `ground.i16` is rebuilt.
- **Sam's decisions (2026-12-03):** one deck level, at the base of the ATLANTA sign; the street past
  the arena is part of it, ramping down to r28's streets; piers stay.
- **Increment 1:** merged 2026-12-03 as #815 (`9a26bb81a`); #797 closed. r29 needs `pnpm data:bake` and a rebuild.
- **Increment 2** (`samsolomon/gulch-slab-2`): figures, lamps, buses, car heights and the orbit aim
  read the deck (`onSlab`, `roadOnSlab` in `slab.ts`). Figures and buses are covered by a unit
  test, not seen in a browser. PR waits for the coordinator's go.
- **Next:** increment 3, approved 2026-12-03 from
  `samsolomon/gulch-under-roads` (`docs/plans/gulch-under-roads.md`): deck-level roads on the slab
  only, their copy below removed (ground paint too), ramped at the edges; tunnels left as they are;
  parking and driveways not drawn. Lidar's +3.5 m on Centennial Olympic Park Dr only if a ramp
  needs it; no second slab level.
- **Known with the flag on:** the ground below shows a painted copy of the deck's streets (Codex,
  confirmed; increment 3); footway decks stop short beside the arena street's ends; slab-on road
  lint fails on downtown floors. The Low ground audit hangs on main too (issue #817).
- **Kept, unmerged:** `samsolomon/undercroft-precinct` (the ground raise Sam rejected).
