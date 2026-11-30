# Covered spans and the lost deck: Gulch, GWCC and Red Deck (Studio)

- **Owner:** Studio Gulch rail agent. Coordinator: the Air city-view Claude.
- **Branch:** `samsolomon/gulch-undercroft`, PR #744. Not merged. #663 is closed in favour of it.
- **What:**
  - **Covered spans** (`web/src/city/covered-span.ts`): the same portal at all ten mouths. Track
    and trains stop at the back of each recess. A solid lid is drawn only where no building or
    ground already covers the track, which is now only short CSX stretches.
  - **The lost deck** (Sam, 2026-11-29; `web/src/terrain/lost-deck.ts`). The 2018 lidar surface
    replaces the bare-earth ground round Georgia International Plaza wherever it stands more than
    6 m over the DEM, outside buildings: the plaza, Andrew Young, the arena forecourt and the GWCC
    entrances.
    - The NS mains keep their bed in the real open cuts, with walls along the cuts only.
    - Portals stand only at the mapped mouths (z −532, −307).
    - The NS lid block and the option-3 plaza fill are gone.
  - **Kept:** S12 (north-band track) and the NS freight plan. Research is in
    [docs/undercroft.md](../undercroft.md).
- **Fixture:** `web/src/city/fixtures/lost-deck-downtown.json`, from
  `python3 pipeline/scripts/lost_deck.py all`, capped under drawn decks by
  `fixtures/lost-deck-caps.json` (the script's docstring has the loop). It applies only to the ground grid whose sha256
  it names. **If `ground.i16` is rebuilt, re-run the script**, or the plaza silently drops back to
  the DEM. `lost-deck.test.ts` fails on a sha mismatch.
- **Fallback:** option 1 (the solid NS lid with the open west band) is at branch
  `samsolomon/gulch-undercroft-option1` (2daa51d21).
- **Ghosts:** hidden-vehicles (3b) builds freight ghosts on `coveredSpanData`.
- **Deploy:** web rebuild plus `pnpm data:bake`. No `pnpm data`.
- **Evidence:**
  - Stills: `docs/log/undercroft/13`–`16`.
  - The test:perf A/B (base 9c5afec59 vs head 8592f0043), the ground audit, test and build are in
    the PR body.
- **State (2026-11-30 09:40, local head 62ffa65a1, pushed 395df2d45):** not ready to merge.
  - Pushed (CI green): the north mouth's west track gap. `sampleNow` (terrain/surface.ts, city-wide)
    takes the nearest triangle within 1e-4 when a point falls in a float crack between clipped pieces.
  - Committed, offline-verified, not yet rendered (merge-batches holds the lock until ~11:35):
    - one corridor floor across a multi-track cut (the step beside the middle track jogged the
      south switch's rails 0.16 m); High audit at that commit no worse than the last head;
    - switch tracks at an NS mouth stand 15 mm apart (coincident sleepers flickered);
    - the open track no longer doubles the recess track over the 3 m in front of each mouth;
    - aprons read the cut ground (green at track-top height between the recess tracks);
    - cut walls reach the headwalls, NS headwalls 4.5 m wider each side, the ground behind each NS
      headwall filled to the deck (coordinator's faceted corner; the north notch).
  - Next window: grade, bake, stills (Sam's cam and 150 m, day and night, both mouths; check the
    rails for bumps), High audit, test, build; then push and report.
  - Still open: stadium-side creases, the service wall's corner column, High-audit street sites
    (-592,-173), the (-436,-79) wall-step exception, a perf rerun on the final head.
  - Deploy: web rebuild plus `pnpm data:grade` and `pnpm data:bake` (the cut yields changed).
- **Next:** the window above; then the stadium edge, NS freight from the plan.

## Rail viaduct over the Connector: PR #770

- **Branch:** `samsolomon/rail-bridge-decks`, head 0f363688c (code df2f7145f), main 1e26b5c67 merged.
  Not merged. Worktree `scratchpad/rail-decks` (session scratch).
- **What:** the six tracks over the Connector are one structure with one deck (`rail-structures.ts`).
  - The deck is level at the shelf (-9.70 / -9.83 m), with one slab tapered through the split,
    square ends and end faces, parapets, approach fills with wing walls, and one pier bent.
  - Shared-deck tracks skip the per-track clearance lift, and each stands 12 mm above the previous
    one at switches.
- **Evidence:** perf vs main (calls 0, programs 0, geometry -0.1 MB); High audit identical to main;
  test and build green; Codex two rounds, all confirmed findings fixed; stills in
  `docs/log/rail-viaduct/`.
- **Known:** one pier bent only (no median under the axis); grass wedge beside the west fill.
- **Next:** coordinator's merge go. Deploy is a web rebuild plus `pnpm data:bake`.
