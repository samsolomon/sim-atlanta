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
- **State (2026-11-30 23:00, Sonnet session, code 2a12910d3, main bb35e981a merged):** not ready to merge.
  - **Done and rendered** (stills `docs/log/undercroft/23-stadium-wall.jpg`, `24-stadium-face.jpg`,
    at 04bdbfd44): the stadium side is one wall from z -305 to -515, grid agreeing (steps 1 and 2).
    High audit then equalled 301a08448 on every downtown street, ballast and bridge-approach layer.
  - **Done, tested offline, NOT rendered:** wall steps get their own vertices (`crisp` yields: the
    shading teeth, probably also step 3's facets); `joinWalls` (step 5, the (-436,-79) exception is
    gone); Codex r1's P2: clipping roads at walls shifted `arterials.json`'s road indices and 135
    arterial runs lost their cars (fixed; run 528, Mitchell Street SW, still drops: an edge wall
    crosses the street near (-668, 9), a 6 m step in a real street; look at it in the render).
  - **Step 4 (open, diagnosed):** the High-audit street sites are bridge decks pierced by raised
    nodes, not yields: COP Dr junction (-591,-174) by 1.7 m, service decks under the Gulch garage
    near (-263,-287) by 2.2 m, a footway (-368,-17) by 1.6 m. `lost-deck.transport.test.ts` case 1
    misses them (it samples only round each node). Capping the ground under every deck sample did
    not converge in 6 passes (deck landings seat on the ground and follow it down) and rewrote walls
    near the south portal, so it was reverted. A fix has to act on the deck seating or lower only
    the drawn ground after the walls are traced.
- **Next steps, in order:**
  1. Render window (`window2.sh`: before/after for `crisp` and `joinWalls`, stadium, portals vs
     `shots/a55`, step 4 sites, Mitchell Street, High audit). Composites with `composite.py`.
  2. Fix what the render shows; decide step 4 with the coordinator if it shows.
  3. Perf A/B on the final head against origin/main (`pnpm test:perf`, timed: take the lock), PR
     body update, Codex round 2 (`REVIEW_CODEX_MODEL=gpt-6.2-sol`, the last round), then send the
     coordinator the head; the merge go goes to merge-batches, never `gh pr merge`.
  - Deploy: web rebuild plus `pnpm data:grade` and `pnpm data:bake`.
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
    as `snapped`, where `lostDeckWalls` widens its flat bands past a cell's diagonal).
  - Probe offline first: copy the mouth test's harness into a `zz-*.test.ts`, print `area.groundAt`
    grids and ray hits, delete it before committing.
  - Tools in `~/Developer/undercroft-tools/`: `shots.mjs`, `composite.py` (PIL, no Chrome),
    `composite.mjs`, `window.sh`; latest portal stills `shots/a55`, stadium `shots/st-after`.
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
