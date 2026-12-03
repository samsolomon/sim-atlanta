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
- **State (2026-12-02):** release 27 ships with the lost deck **off** (Sam, 2026-12-01).
  - **Switch:** `lostDeck.on` in `web/src/terrain/lost-deck.ts`, default `false` (#795). Off gates the
    raised ground, walls, track cuts, the seated COP junction and every covered span, portal and
    freight ghost. A dev server turns it on with `&deck=on`. Tests set it on at the top of the file.
  - **Merged:** #744, #790, #792, #794 (a roof read as deck made a 100 m spike through the Russell
    Federal Building; `DECK_TOP_M` and a test on the fixture's maximum), #795 (the switch).
  - **Open PR #797** (`samsolomon/undercroft-frontage`): the Congress Center doors on their
    forecourt (the lidar read the canopies as ground), for when the plaza returns.
  - **Boundary work** (`samsolomon/undercroft-precinct`, stacked on #797; stills `58`, `59`): one
    hand boundary (`PRECINCT` in `pipeline/scripts/lost_deck.py`) holds the raise to the real
    precinct. South of it (MLK viaduct, rail yard, footbridges, courthouse, Gulch garage) the ground
    is bare and the streets stand on piers, as on the live site. The boundary replaces the three
    patch boxes. The walkway beside the COP junction has a height floor (`deckFloor`).
  - **CTR junction (2026-12-02, branch `samsolomon/undercroft-precinct`):** COP Dr, footways and
    service ways within 100 m of (-284,-345) are ground where they stand on raised nodes
    (`walksToGrade`); `flushMouthYields` holds the street level behind the flush mouth; its
    headwall tops out at the street. Caps near the junction were deleted and rebuilt (loop
    `lost_deck.py fixture` and the caps test until it passes). Stills `docs/log/undercroft/70`-`73`
    (SE cams need tilt 10-20 to clear the garage). Left: ground shards east of the headwall and a
    dark triangle on its west bank; then items 3-5. Lint and the audit not yet re-run.
  - **Plaza on, 2026-12-03 (`356c92063`):** `pnpm lint:roads` downtown is within budget except step
    length 276 m against 273 (single cells below the 3-cell site size; one at (-526,-71)) and the
    tread and elevated coverage floors (63,719 and 41,317 m2 against 66,532 and 43,676: decks that
    are now ground). Stacked road 231 against 268. High audit: downtown ground samples 4,746 (off
    2,744), of which 1,962 are the freight track under the street at the flush CTR mouth (by design);
    GWCC 65,022 against 51,951 off, not yet explained.
  - **To turn the plaza on:** (1) #797 merged and Sam has seen the frontage. (2) Coordinator's call
    on the step length and the new floors (`web/src/core/road-kit-budget.json`). (3) The GWCC audit
    rise explained. (4) Visual: the grass wedge at the stadium's south-east corner, the lumps on the
    bank south-west of COP Dr, ground shards beside the CTR headwall. (5) Flip `lostDeck.on`, then
    the checks again, stills day and night against live, and a review.
  - **Lint and audit:** `~/Developer/undercroft-tools/window-la.sh <name>` (stages data, takes the
    perf lock, plaza on).
  - **Caps loop:** `lost-deck-caps.json` only grows. After changing the boundary, restart it from
    main's file, or stale caps pit the ground.
  - **Still open from before:** (b) small pokes at a footway (-368,-17) and a pedestrian bridge
    (-716,-88); (c) flat ground steps beside the north portal walls; the CSX mouths (track stops 1-2 m
    outside; CTR SE climbs 1.2 m in its last 2 m).
  - **Tools** (not in the repo): `~/Developer/undercroft-tools/` holds the stills runner
    (`shots.mjs`; `shots-live.mjs` captures the live site), and the lock-window scripts that stage
    data, take the perf lock and render.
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
