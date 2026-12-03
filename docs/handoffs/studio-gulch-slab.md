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
- **Increment 3** (`samsolomon/gulch-slab-3`, committed, not pushed, no PR): two Andrew Young ramps
  (east to the rising ground; south leg, OSM 9255398, to the Centennial Olympic Park Dr junction),
  the deck's own ground map with plain concrete beneath, and the track portal by the Omni (no floor
  across the trains, a wall each side). 11 slab tests and the typecheck pass. **Nothing seen in a
  browser; no full suite, build, lint, audit, stills or review yet.**
- **Still to do:** the coordinator's flag-on check of buses and the double-click glide, and the
  slab-on road lint, on merged #819: `~/Developer/undercroft-tools/s3/window-s3.sh` (takes the perf
  lock; not run, the lock was held by release 29 for the whole 2 h wait). Then footway ends, State
  Farm Drive's south ramp (no traffic; it would cross the arena street's ramp), stills, review, PR.
- **Found:** the app always runs City with map gestures, which removes the double-click handler #819
  changed (`onDbl`); double-click there zooms toward the cursor.
- **Known with the flag on:** low service stubs under the deck still step at its edge; footway decks
  stop short beside the arena street's ends; slab-on road lint fails on downtown floors (measured at
  `e989ed4c2`). The Low ground audit hangs on main too (issue #817).
- **Kept, unmerged:** `samsolomon/undercroft-precinct` (the ground raise Sam rejected).
