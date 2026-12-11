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

## Budgets

Studio, `d62278a6e` against `origin/main` `8b7e17f4d`, `pnpm test:perf` entries in one timed window. No new draws, programs or textures.

| | Base | Head | Asked |
|---|---:|---:|---:|
| High night board draws | 478 | 478 | ≤478 |
| High night board draws, `east=1` | 482 | 482 | ≤486 |
| Programs, default / board | 95 / 93 | 95 / 93 | 95 / 93 |
| Low east walk peak heap | 350 MiB | 350 MiB | ≤351 MiB |
| Low east walk geometry, end / peak | 173.6 / 174.6 MiB | 173.6 / 174.6 MiB | <190 MiB |

The Low walk never builds S7 or S8, so it checks the shared code, not the interchange's own geometry.

## Release

No map packet to restage. Run `pnpm data:grade` and `pnpm data:bake`, then rebuild.
