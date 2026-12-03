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
- **Next:** increment 2, height readers (cars, figures, lamps, picking, traffic); increment 3,
  ramps and edges (Centennial Olympic Park Dr, CTR, the Norfolk Southern portals). Until then
  lamps stay under the slab at night, and other streets that
  leave the deck's edges still stop there.
- **Kept, unmerged:** `samsolomon/undercroft-precinct` (the ground raise Sam rejected).
