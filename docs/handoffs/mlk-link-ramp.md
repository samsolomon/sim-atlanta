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
