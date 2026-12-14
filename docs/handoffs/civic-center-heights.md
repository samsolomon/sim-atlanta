# Civic Center heights · release 51 · 2026-12-14

Owner is the civic-center-heights worker, code at 9b6174f8c0bf967bdd8fce4270d6f5ed5bccbba8.
Coordinator review and merge approval are next. PR 2 owns the platform buildings,
girders and final supports. Keep the train axis in `city/civic-center.ts` and the
[estimated heights and sources](../data-model.md#physical-track-in-streamed-rows).
The street carries no new landmark. [West track](https://www.openstreetmap.org/way/702089817)
and [east platform](https://www.openstreetmap.org/way/764126800) give plan references.

## City evidence

Use `/?view=city&dev&mindist=20&clean&q=high&speed=0&t=2026-12-14T14:02:00-05:00&cam=407,-1422,68,56,657`.
The matched shots use southbound Red at 14:02 and southbound Gold at 22:04.
Main d8c3430c9 has the same timetable but hides the train below the freeway.
The after shots show the near track under the street. All eight were checked
at 1600 × 1000 after north-band mounted and the tree instance count settled.

| Tier | 14:02 | 22:04 |
|---|---|---|
| High | [Before](../log/civic-center/beforehigh14.jpg) · [After](../log/civic-center/afterhigh14.jpg) | [Before](../log/civic-center/beforehigh22.jpg) · [After](../log/civic-center/afterhigh22.jpg) |
| Low | [Before](../log/civic-center/beforelow14.jpg) · [After](../log/civic-center/afterlow14.jpg) | [Before](../log/civic-center/beforelow22.jpg) · [After](../log/civic-center/afterlow22.jpg) |

[Closer view on the same bearing](../log/civic-center/near.jpg) at `cam=380,-1395,68,78,166`.
West Peachtree hides most of the far-track northbound train at 14:01 from Sam’s
camera. The near train is much easier to see. This open-sided model exposes more
of it than the [real station’s window walls](https://commons.wikimedia.org/wiki/File:MARTACivicCenterStation.JPG)
allow. PR 2 will add those walls.

[South](../log/civic-center/south.jpg) at `cam=380,-1336,121,76,85`,
[north](../log/civic-center/north.jpg) at `cam=381,-1457,58,76,85`,
[side](../log/civic-center/side.jpg) at `cam=380,-1400,90,80,165`.

Sampled the running City car meshes five seconds before, at and five seconds after each
stop. Red north/south (patterns 26/28) at 14:01/14:02 and Gold north/south (11/13)
at 14:07/14:08 all berth six cars on the existing 183 m station extent. The consist
centre is near z −1382. One end extends inside the south mouth. All patterns at
908912 and 908911 have equal arrival and departure, so the timetable eases to rest
with zero seconds of dwell. The North ghost joins at z −1533.38, estimated bed about
299.55 m. Ghost platform segments remain confined to hidden track. The clip follows
north-band, independently of R16 and the east rebuild.

## Data and checks

Both cached release-50 GTFS archives match pipeline/feeds.json. Used offline railprep
build and scene with cached Overture inputs. Compared with 8176a5ac, only rail changed
in downtown/scene.json. The north-band context changes the two inferred deck profiles.
Rebake both downtown transport tiers and ground fingerprints. The local bake also
writes Brookwood South caches and the Rust scene command writes three retired binaries
that the production build omits. Unrelated cached input differences are Amtrak's
timetable, metadata dates and FRA crossing order and properties (24 records differ by
ID comparison, same 6,041 IDs). Routes and MARTA timetable match. No ID changes.
Release needs pnpm data including data:bake, a fresh web/dist build and redeployment.

Local pnpm test:release passed (25 Rust, pipeline, 2,484 web and 17 worker tests,
two web tests skipped). Both tiers passed lint:roads. The frozen 439abf84 gate covers
17th, North Peachtree and Capitol Gateway, outside this crossing.

The final support and north landing revision passed a fresh bake, type check,
136 focused web tests and matched renders. A vertical probe at x 380 reads 308.53
and 308.51 m either side of the seam (z −1299 and −1301), including the renderer's
12 cm pavement lift. The normal camera here held 97 High programs and 82 Low,
unchanged from main. See the PR for the full timed performance result and CI.

## Corrected canopy and performance evidence

Copying the prototype north-band context directly into local data skipped
`withCanopy` in `scripts/stage-square-board.mjs`. The first local captures
and benchmark omitted 1,169 High crowns (541 Low). Downtown's 897 entries
were unchanged. After normal canopy staging the entire north-band packet
matches release 50 except for the two rail deck grades. Before and after
captures had identical counts of tree mesh instances, 74,321 High and 29,156
Low across the loaded scene. Hiding the train in separate comparison frames
confirmed the car bodies and windows were visible in each after shot.

The corrected timed run on 54d9d188a passed without retries. Compared with
1198beb2b, High opener triangles went from 2,806,752 to 2,808,980 and Low
from 1,230,408 to 1,232,098. The normal High visit held 98/100 programs.
Neither sweep compiled a shader after ready. The rebase onto d8c3430c9
had one build-log conflict. Afterward the bake, type check and 81 focused
tests including connector-ground and street bridges passed. The matched
captures above use the rebased code.
