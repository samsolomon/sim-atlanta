# MLK link ramp: the steep jump in the lane opening

Branch `mlk-link-ramp`. Aimed at release 51, not blocking it. The coordinator owns the merge.

## Cause

The MLK southbound ramp is at MLK's level where it meets the street (lidar 312.9-313.4 m in
`ramp-register.json`). Its deck was drawn 2.5 m into way 755543583. The last 4.5 m, OSM
1278959969, is tagged `bridge` because it sits on the MLK deck, so City gave it an inferred deck
that started on the trench floor (304.9 m) and climbed to the MLK deck. That was the dark slab.
#980 then left an opening in the abutment face for it, and one at Piedmont for the Baker exit
(38974051). Both lanes arrive on the approach, not under it. Cars had the same fault: an
unconnected motorway samples bare ground, so they dived to 304.9 m at MLK and 291.2 m at
Piedmont.

## Fix

`ONTO_STREET` in `terrain/ramp-decks.ts` names the three ways. Their unprofiled runs become
ground runs with `atStreetGrade`, so nothing is meshed for them (the approach and deck already
pave the footprint). A car on one rides the deck or approach (`city/road-height.ts`). The
abutment face no longer opens for them (`terrain/bridge-approaches.ts`). `transport.ts` and
`city/stream/` are not touched. Shared file: `transport-data.ts` (one new field).

## Checked

- Built geometry against main, both tiers: 78 transport triangles gone at MLK, 12 face
  triangles added at each of MLK and Piedmont, nothing else.
- Car heights on the two traffic routes: MLK 312.6-313.4 m (was 304.9-313.1), Piedmont
  300.6-300.7 m (was 291.2-300.5).
- The crossing gate's sites (17th, Peachtree, Capitol) have no changed geometry.

Three tests fail on this Studio with release50's data on main too: `ground-bake.test.ts`
(Midtown row, both tiers), `row-rail.contract.test.ts`, `terrain-rail.test.ts`.

## Deploy

`pnpm data:bake` and a rebuild. No `pnpm data`.

## Lint

`pnpm lint:roads` (browser, downtown board, from the `--json` runs; head `0b06e66de`, base
`58f47b640`):

| | openM | bridgeOpenM |
|---|---|---|
| main 58f47b640, Low | 640 | 1632 |
| this PR without the exemption (`&lintraw`), Low | 644 | 1636 |
| this PR with the exemption, Low | 640 | 1632 |
| this PR with the exemption, High | 640 | 1632 |

The 4 m was three cells (547, 604), (548, 603), (549, 603) at y -10.46 on the MLK deck's
south-west edge. That edge meets the approach fill flush and the lint reads bare terrain, so
it is open in main already (two sites of 11 and 9 cells); the old slab hid the middle three
and paving the ramp with the street unmasked them. `terrain/open-exemptions.ts` exempts exactly
those cells (a test pins the list, so it cannot grow quietly) and no budget moves. Seeing the
approach fill in the lint would be the real fix: it is a board-wide change (offline openM 699
to 487) and is in the coordinator's backlog. The edit to `city.ts` is one dev-hook line
(`?lintraw` measures without the exemption).

## Pictures

Seven captioned BEFORE | AFTER composites in `docs/log/mlk-link-ramp/` (before = main
`58f47b640`, after = this branch; Chrome headless, Metal, clock pinned, `speed=0.001`, cameras
named on each):

- the MLK southbound ride, two offsets: the lane opening in the abutment face is closed;
- a low orbit (`cam=550,603,20,72,150`): the dark rectangle under the deck is gone;
- two more orbits (`250` bearing, and a steep one): unchanged apart from two tiny ticks on the
  deck line. The steep one shows a dark notch under the deck's corner (trench lanes seen past
  the corner) in both frames: not from this change, not fixed here;
- the MLK and Piedmont abutments from the trench floor with the dev camera: the openings are
  closed, and the pale wedge seen through Piedmont's opening is gone.

The Piedmont orbit frame (`cam=876,-875,45,50,150`) landed inside a tower and shows nothing; it
is not used, so Piedmont's evidence is the trench-floor pair.

## Not checked

Nothing was driven in the browser beyond the stills: no live traffic view of cars on the ramp
(heights were measured on the routes instead). Chrome frames include the app chrome; `&clean`
only hides the controls card.
