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
- **State (2026-11-30 16:00, pushed d8e7a909b, code 301a08448):** not ready to merge.
  - Done and rendered (stills `docs/log/undercroft/21-*`, `22-portal-south.jpg`): north mouth track gap;
    one corridor floor across a multi-track cut; switch tracks 15 mm apart; no doubled track at the
    headwall; aprons read the cut ground; ballast wall to wall across each NS approach; cut walls reach
    the headwalls; NS headwall wings 6.5 m; the ground behind each NS headwall filled to the deck
    (the north notch); the 1 m north recess keeps its floor at the bed.
  - Checks at 301a08448: test 384 files and build green; High audit rail ballast 2 sites (9 at c3d963b50).
  - Known: a few facets just beyond the south headwall's right wing; the -3.9/-1.3 slope west of the
    south headwall is the lidar's real level change (asked the coordinator).
  - Still open: stadium-side creases, the service wall's corner column, High-audit street sites
    (-592,-173), the (-436,-79) wall-step exception, a perf rerun on the final head.
  - Deploy: web rebuild plus `pnpm data:grade` and `pnpm data:bake`.
- **Next steps, in order** (each: fix, offline test in `covered-span.mouth.test.ts` or
  `lost-deck.transport.test.ts` that fails with the fix reverted, then one lock window, then push and
  reply to the coordinator with a BEFORE|AFTER composite):
  1. Stadium-side creases (Sam's merge bar; see still 17 in `docs/log/undercroft/`).
  2. The service wall's corner column (`service-wall-day` cam -722,-451,60,58,90).
  3. A few facets just beyond the south headwall's right wing (about x -552, z -308).
  4. High-audit street sites: asphalt worst 1.9 m at (-592,-173); Gulch mouth streets.
  5. The (-436,-79) wall-step exception in `lost-deck.transport.test.ts` (cause unknown).
  6. Perf A/B on the final head (`pnpm test:perf`, timed: take the lock), PR body update, Codex
     review (`REVIEW_CODEX_MODEL=gpt-6.2-sol`, at most 2 rounds), then the merge go goes to
     merge-batches, never `gh pr merge`.
- **Open decisions:** the -3.9/-1.3 slope west of the south headwall: real lidar level change, kept;
  asked the coordinator whether Sam wants it flattened.
- **Gotchas:**
  - Every yield change makes the staged ground patches stale: run `pnpm data:grade` (then
    `data:bake`) before `pnpm test`, or `site-cut-yields.test.ts` fails.
  - Tests mirror City's yields by hand (`covered-span.mouth.test.ts`, `lost-deck.transport.test.ts`):
    when City's call changes (`nearDecks(runs, 9, !mouth)`, `fitRecesses` before the aprons,
    `cutGround` for the aprons), change the tests the same way.
  - Yields are 5 m-grid vertices: a floor is evaluated only at vertices and ring corners, so a flat
    vs blend floor needs a ring edge between them; shared edges take the lower cut floor.
  - Probe offline first: copy the mouth test's harness into a `zz-*.test.ts`, print `area.groundAt`
    grids and ray hits on 'Freight track', delete it before committing.
  - Lock windows: `~/Developer/undercroft-tools/window.sh` (grade, bake, 8 stills, High audit,
    test, build; untimed). Edit its `w50`/`a50` names per run. `composite.mjs` with `B=<dir>
    A=<dir>` writes captioned BEFORE|AFTER images; the last stills are in `shots/a55`
    (code 301a08448). Never edit the worktree while a window's Vite runs.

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
