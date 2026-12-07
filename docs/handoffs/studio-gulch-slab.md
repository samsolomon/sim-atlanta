# Gulch deck as a built slab (Studio)

- **Owner:** Studio gulch-undercroft agent. Coordinator: the Air city-view Claude.
- **Branch:** next `samsolomon/fifth-street-deck`. Nothing merges without the coordinator's go.
- **Plan:** [gulch-slab-production.md](../plans/gulch-slab-production.md) (what is left before the
  switch), [gulch-deck-slab.md](../plans/gulch-deck-slab.md) (the slab itself).
- **Flag:** `slab.on` (`web/src/terrain/slab.ts`), dev only, `&slab=on`. Off in production.
- **Fixture:** `web/src/city/fixtures/gulch-slab.json`, from `pipeline/scripts/gulch_slab.py`
  (needs `data/raw/lost-deck/surface.npz` from `lost_deck.py scan`). Tied to the ground grid's
  sha256: re-run it if `ground.i16` is rebuilt.
- **Sam's decisions (2026-12-03):** one deck level, at the base of the ATLANTA sign; the street past
  the arena is part of it, ramping down to r28's streets; piers stay.
- **Merged:** #815, #819, #824 (slab increments 1-3), #830 (load time), #827 (production plan),
  #832 (the lint counts the slab), #861 (parapets, `2fe40e22e`).
- **Visible gaps:** merged 2026-12-07 as #874 (`bfd639479`). With the slab on, `lint:roads` passes at
  budget. Sheet `docs/log/undercroft/slab-gaps.jpg`; numbers in plan section 2.
- **Two road-lint rules, slab on only** (`road-lint.ts`, accepted by the coordinator 2026-12-07):
  **roofed edge**, where the surface is over 1.5 m above both sides of an edge it is no step or drop;
  and **upstand foot**, where the surface beside a road cell is higher by less than the 0.9 m fascia
  it has no drop on that side. Neither can act without a surface, which the City passes only when the
  slab applies.
- **Next:** under-deck behaviour and other readers (including footways ending short of a street's
  edge), the stills sheet (plan section 4), then the switch PR with its +3% load-time line against
  r30. The A16 on/off check is the coordinator's; include the row 1 stay route (Low geometry 163.5 MB
  on, 161.8 off, target 190: the payback item is closed). The High ground audit needs a re-run; the Low audit hangs on main (#817).
- **Queued:** the Fifth Street park deck port, next after the gaps PR (unblocked, #872 merged; the
  requirements and draw budget are in the Orca worktree comment).
- **Tools:** `~/Developer/undercroft-tools/s3/` (`lint/on.sh`, `lint/cells.sh`, `row1/`, `gaps/`).
- **For Sam:** no train runs on the closed track bed in City (CSX freight goes through Five Points),
  so there is no train-under still; adding illustrative freight there is Sam's call. The real cut is
  open in the 2023 aerial.
- **Kept, unmerged:** `samsolomon/undercroft-precinct` (the ground raise Sam rejected).
