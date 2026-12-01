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
- **State (2026-12-01 08:50):** #744 (d4663080d) and #790 (1cc08565e) merged. PR on
  `samsolomon/undercroft-bc` fixes the bank south of the stadium, which holds release 27.
  - The deck filled under the stadium footprint ran on past the forecourt (a 5 m saw-tooth bank to
    the street) and stood over Martin Luther King Jr. Drive at the bridge landing. `STADIUM_SOUTH`
    keeps the DEM there, below one wall (`STADIUM_SOUTH_WALL`); stills `36`, `38`.
  - The High ground audit for it is still to run: new headless Chrome launches hung on the Studio
    from about 08:30 on 2026-12-01 (macOS pboard not answering).
  - Next, in order (coordinator): the four CSX portal mouths (CTR NW and SE, Five Points NW,
    Courtland SE: track stops 1-2 m outside, CTR SE climbs 1.2 m in its last 2 m), 150 m stills of
    each; then the Mitchell Street south-end ink crease (`37`), (b) and (c).
  - Still open: (b) small pokes at a footway (-368,-17) and a pedestrian bridge (-716,-88); (c) flat
    ground steps beside the north portal walls; a small bump near (-665,-45) seen from 396 m.
- **Deploy:** `pnpm data:grade` and `pnpm data:bake`, then the web rebuild. No `pnpm data`.
- **Open decisions:** the -3.9/-1.3 slope west of the south headwall: real lidar level change, kept;
  asked the coordinator whether Sam wants it flattened.
- **Gotchas:**
  - Every yield change makes the staged ground patches stale: run `pnpm data:grade` (then
    `data:bake`) before `pnpm test`, or `site-cut-yields.test.ts` fails.
  - Tests mirror City's yields by hand (`covered-span.mouth.test.ts`, `lost-deck.transport.test.ts`):
    when City's call changes (`nearDecks(runs, 9, !mouth)`, `fitRecesses` before the aprons,
    `cutGround` for the aprons, `joinWalls`), change the tests the same way.
  - Yields are 5 m-grid vertices: a floor is evaluated only at vertices and ring corners, so a flat
    vs blend floor needs a ring edge between them; shared edges take the lower cut floor, and where
    two grade yields overlap the last one the build meets wins.
  - The stadium side is bounded by hand: `STADIUM_EDGE` in `lost_deck.py` (the fixture records it
    as `snapped`, where `lostDeckWalls` widens its flat bands past a cell's diagonal). Also by
    hand: `STRAIGHT_END` (that wall's south end) and `GULCH_RAMPS` (DEM kept between the Gulch
    mouth's parking decks) and `UNDERPASS` (Mitchell Street). Probe `cityRoadHeight` along a road
    before running it past a wall: a bridge can hide a car climbing 6.5 m from every still.
  - Probe offline first: copy the mouth test's harness into a `zz-*.test.ts`, print `area.groundAt`
    grids and ray hits, delete it before committing.
  - Tools in `~/Developer/undercroft-tools/`: `shots.mjs`, `composite.py` and `comp3.py` (PIL, no
    Chrome), `composite.mjs`, `window.sh`, `window2.sh`, `window5.sh` (before/after by swapping the
    HEAD files, restored by a trap), `plan.py`, `drawn.py`; latest stills `shots/w5` (roads,
    portals) and `shots/w4` (all other cams); perf logs `perf-base.log`, `perf-head.log`.
    Never edit the worktree while a window's Vite runs.
  - CI runs the full tests and build on every push; a new push cancels the running check.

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
