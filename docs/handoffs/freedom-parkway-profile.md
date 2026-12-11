# Freedom Parkway profile

Integration owner `freedom-profile`. Branch `freedom-parkway-profile`, a release 46 candidate. Do not merge without the coordinator's go.

Sam's two release 45 marks (the step under the bridge at the S7/S8 seam, and the humped overpass) are fixed. Causes, the profile, grades, sources and estimates: [`docs/freedom-parkway.md`](../freedom-parkway.md). Every deck holds 5% or less (measured maximum 4.5%), checked every 2 m on High and Low by `freedom-parkway.test.ts`.

This replaces the 10% ground landing of [release 45's repair](freedom-parkway-ramp.md): the lidar shows the road level at 304–305 m there, so the fork no longer comes down to the park. No bridge outside this interchange changes.

## Sam's cameras

The link in the report opens at bearing 38°; both screenshots were orbited from it. Solved from landmarks:

- hump-2: `cam=3025,-1210,156,75,368`
- hump-1: `cam=3034,-1223,268,72,357`

## For Sam to decide

- The concrete lid over the Parkway west of the fork is not drawn. That stretch reads as a viaduct on piers.

## Release

No map packet to restage. Run `pnpm data:grade` and `pnpm data:bake`, then rebuild.
