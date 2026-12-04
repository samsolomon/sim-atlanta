# Gulch deck as a built slab (Studio)

- **Owner:** Studio gulch-undercroft agent. Coordinator: the Air city-view Claude.
- **Branch:** `samsolomon/gulch-slab-3`. Nothing merges without the coordinator's go.
- **Plan:** [gulch-deck-slab.md](../plans/gulch-deck-slab.md). Sheets: `docs/log/undercroft/slab1-*.jpg`,
  `slab2-night.jpg`.
- **Flag:** `slab.on` (`web/src/terrain/slab.ts`), dev only, `&slab=on`. Off in production.
- **Fixture:** `web/src/city/fixtures/gulch-slab.json`, from `pipeline/scripts/gulch_slab.py`
  (needs `data/raw/lost-deck/surface.npz` from `lost_deck.py scan`). Tied to the ground grid's
  sha256: re-run it if `ground.i16` is rebuilt.
- **Sam's decisions (2026-12-03):** one deck level, at the base of the ATLANTA sign; the street past
  the arena is part of it, ramping down to r28's streets; piers stay.
- **Increment 1:** merged 2026-12-03 as #815 (`9a26bb81a`); #797 closed. r29 needs `pnpm data:bake` and a rebuild.
- **Increment 2:** merged 2026-12-03 as #819 (`ff97f6d75`). Ships in r30 with its `data:bake`, not r29.
- **Increment 3** (`samsolomon/gulch-slab-3`, code head `bc0ca0638`, PR #824, waiting for the coordinator's go): the track well east
  of the plaza lawn is closed (Sam, 2026-12-03), with a portal on the deck's south face; two Andrew
  Young ramps; the deck's own ground map with plain concrete beneath; lamp light on the deck; the
  unused double-click handler is gone (map gestures is the only one). Sheets:
  `docs/log/undercroft/slab3-*.jpg`. Needs `pnpm data:bake` and a rebuild. The next release has it
  dark: slab off in production.
- **Checks at `bc0ca0638`:** `test:release` 2024 passed 1 skipped plus worker 10; build passes; two
  Codex rounds (gpt-6.2-sol), confirmed findings fixed; stills from
  `~/Developer/undercroft-tools/s3/window-s3d.sh`.
- **Known with the flag on:** road lint fails on downtown only (tread 61031 of 66532 m2, elevated
  39266 of 43676, stepM 278 of 273, stepSites 13 of 12, openM 679 of 640, openSites 31 of 29); a
  short dotted ink line where the east ramp's north edge meets rising ground; low service stubs still
  step at the deck's edge and are painted on its top (since increment 1); footway decks stop short
  beside the arena street's ends; State Farm Drive's south ramp is not built; the High ground audit
  was last run at `f44d3de5a` (vehicle samples under the surface 0); the Low audit hangs on main too
  (#817).
- **For Sam:** no train runs on the closed track bed in City (CSX freight goes through Five Points),
  so there is no train-under still; adding illustrative freight there is Sam's call. The real cut is
  open in the 2023 aerial.
- **Kept, unmerged:** `samsolomon/undercroft-precinct` (the ground raise Sam rejected).
