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
- **Open:** creases where the lidar deck edge drops to the stadium forecourt north of Andrew
  Young. They are ragged, not a grid saw-tooth. Sam's call whether to smooth the mask outline.
- **Next:** build the NS freight from the plan.

## Parallel: rail viaduct over the Connector (Sam, 2026-11-29)

- **Branch:** `samsolomon/rail-bridge-decks`, from main 9c5afec59. Worktree
  `scratchpad/rail-decks` (session scratch). Not yet a PR.
- **What** (`web/src/terrain/rail-structures.ts`):
  - The six tracks on the Connector viaduct (772, 531) are one structure: one level deck, at the
    shelf either side of the cut (−9.70 / −9.83 m), drawn once.
  - The outline tapers through the split, and the deck ends square.
  - Parapets run along the sides. Each end has an approach fill with wing walls.
  - Before, each OSM way drew its own coplanar slab. They z-fought where tracks met, and a dark
    wedge opened at the split.
- **Next:** re-render Sam's view and the close obliques after the square-end fix (05a7515e3).
  Then piers, perf A/B, audit, PR, Codex review.
