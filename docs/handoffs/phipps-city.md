# Phipps Plaza in the City strip (flag off)

28 December 2026 · Refs #1309 and #1228. Branch `samsolomon/phipps-city`. **Code, focused tests and the strip-off scan. No strip bake or City render yet.**

## Price, per view

Triangles and bytes are counted from the built geometry in `phipps.test.ts`. Draws and programs are estimates until a measured run. The Lab model is in [sonnet-malls-phipps](sonnet-malls-phipps.md).

| View | Form | Triangles Low / High | Draws | New programs / textures | Geometry, two copies |
|---|---|---:|---:|---|---:|
| Join, and any view beyond the near radius | far | 70 / 70 (cap 100) | +1 | 0 / 0 (estimate) | 0.01 MiB |
| Phipps, inside the near radius | near | 2,057 / 4,863 | +1 | 0 / 0 (estimate) | 0.34 / 0.81 MiB |

Join baseline goes from 1,477,901 Low / 204 draws to about 1,477,971 / 205. No credit is claimed for the removed generic shells until a bake diff measures it.

One mesh is visible at a time (`strip-landmark.ts`): far beyond 2.1 km, near inside 1.8 km. The near form is built on approach, charged to the strip ledger, and disposed on leaving; if the ledger refuses, the far form stays. It keeps the Lab's stucco and brick surfaces on City's surfaced static-landmark material. The lead wants them dropped only if a matched still at 150 m cannot tell. Night windows and the dome are a vertex-colour boost standing in for the Lab's lamp mesh. It takes shadows and casts none, like the strip's other buildings, and does not darken in rain.

## Datum

Roofs are 3DEP absolute heights (294 m NAVD88 frame), so they are not hung from a footprint corner. The pinned strip terrain was compared with the Lab ground grid on its 60 m nodes: within 0.6 m on the western rows of nodes, up to 3.3 m elsewhere. On the west side the ground is about 3 to 4 m below 294 m. City takes its mall shopfront sills from City ground in runs of 24 m or less; the Lab's block-wide sill would float about 4 m on the west front. The city ground is a 30 m sample of the pinned bake in `phipps.ts`. Two other City differences: the Lab's low restaurant wing is left out, and the parking deck stops at u −137.

## Generic footprints in leaf 0/41/26

| Overture id | What | Decision |
|---|---|---|
| cb113932 | Phipps Plaza, the 39-vertex ring | replace |
| 25008df7 | One Phipps Plaza | replace |
| a68b86e3 | Nobu Hotel | replace |
| 7100b1e3 | Life Time | replace |
| ca6c0ab9 | curved parking deck | replace; trim the Lab rectangle to this outline |
| 2aa30ec9 | Nobu pickup roof | replace (inside the Nobu outline) |
| 2b2ea352 | Life Time Parking, 4 floors | keep; the Lab's restaurant wing is left out instead |
| 53b8570c | 20-floor building inside the Lab deck rectangle | keep |
| af6d8620 | Atlanta Fire Station 3 | keep |

## Open

- The six ids are in `pipeline/scripts/tile_strip_skip.json`. The lead runs one shared strip bake and pin at integration. **Deploy note:** this needs that bake, repack, pin and `web/dist` rebuild; on the old pin the model draws over the generic shells.
- Not checked: any City render (day, night, near/far switch, z-fighting, the wing and tower neighbours), the night glow strength, program and draw counts, the join budget run, stills beside photos.
- Heavy runs on 28 December: two `CHECK_STRIP_OFF=1` app builds under the lock, seconds each. The first found `phipps.ts` running code at module load (one leak); the second passed with 0 leaks in 45 outputs.
