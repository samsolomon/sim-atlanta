# Phipps Plaza in the City strip (flag off)

28 December 2026 · Refs #1309 and #1228. Branch `samsolomon/phipps-city`. **Rendered from a scratch strip bake. The shared integration bake and pin are still the lead's, and these numbers are not from it.**

## Price, per view

Triangles and bytes are counted from the built geometry in `phipps.test.ts`. Draws and programs were measured in the scratch build, in views of Phipps and not at the join. The Lab model is in [sonnet-malls-phipps](sonnet-malls-phipps.md).

The form depends only on the camera's distance from the site centre: near inside 1.8 km, far again beyond 2.1 km. That is **not** only Phipps views. Buckhead station and Lenox Square are about 750 m from Phipps and Lenox station about 940 m, so their ordinary views load Phipps near, and the Lenox and Phipps near forms are then resident together.

| View | Phipps form | Triangles Low / High | Draws | Geometry, two copies |
|---|---|---:|---:|---:|
| Join (4.5 km), Lindbergh (3.4 km), strip-wide | far | 96 / 96 (cap 100) | +1 | 0.02 MiB |
| Phipps, Lenox Square, Buckhead station, Lenox station | near | 2,104 / 4,924 | +1 | 0.35 / 0.82 MiB |
| GA 400 mid-strip | by distance | either | +1 | either |

No new programs or textures. The 1,800 / 2,100 m radii are my estimate (a 2 m rooflight is about 3 pixels at 1.5 km), not a measurement. Whether to shrink them is the lead's call.

Join baseline goes from 1,477,901 Low / 204 draws to about 1,477,971 / 205. No credit is claimed for the removed generic shells until a bake diff measures it.

One mesh is visible at a time (`strip-landmark.ts`): far beyond 2.1 km, near inside 1.8 km. The near form is built on approach, charged to the strip ledger, and disposed on leaving; if the ledger refuses, the far form stays. It keeps the Lab's stucco and brick surfaces on City's surfaced static-landmark material. The lead wants them dropped only if a matched still at 150 m cannot tell. Night windows and the dome are a vertex-colour boost standing in for the Lab's lamp mesh. It takes shadows and casts none, like the strip's other buildings, and does not darken in rain.

## Measured in City (scratch bake, headless Studio, 8 January 2027)

- Each view adds one draw; the near form holds 2,104 Low / 4,924 High triangles and the far form 96. Phipps's material reuses programs that other materials already use; total programs in these views were 82 at most on Low and 96 on High (one view; ceiling 100).
- The near form's ledger reservation loaded in near views and was released in far views.
- There were two scratch bakes (the second for the seventh shell); both are deleted or will be with this session's scratch folder. **The integration bake and pin are the lead's and are open.**

## Stills

- [Matched to the dusk photo](../log/phipps-city/match.webp), camera `2600,-11070,122,72,300`, 14:04 and 21:11, both tiers. Compare the Beck Group [dusk photo](https://www.beckgroup.com/?p=181096) (`PhippsPlaza_MixedUse_01`), seen 28 December 2026.
- [Street level](../log/phipps-city/street.webp): west, restaurant wing, south, north, east and hotel. No door or shopfront was seen floating or buried. The pale strip across the east view is a neighbouring roof in the foreground.
- [Across the swap](../log/phipps-city/swap.webp), 1,750 m (near) and 2,150 m (far).
- No full-night photo of the group was found, so window occupancy and the glowing dome are estimates.

The night stills use `d567d19eb`'s warmer shared glow, applied for the render only; this branch still has the old constant, with which lit panes read flat grey. It was not on origin when this was written.

## Coordinator answers, applied

- `2b2ea352` (Life Time Parking) is a seventh skipped shell and the Lab's restaurant wing is back. In City only it has warmer walls and a lit glass band, because the Lab's near-black read as a blank block.
- The far form has one lit band per tower face and a lit rotunda patch (96 triangles). It no longer goes dark at the swap, but it is visibly dimmer than the near form, which has many windows; matching it needs more than the 100-triangle cap.

## Seen and not changed

- The mall's own entrance pavilion in the [2025 front photo](https://www.flickr.com/photos/arbron/54692728836/) is not in the Lab model.
- The hotel's shaded side is nearly black by day.

## Datum

Roofs are 3DEP absolute heights (294 m NAVD88 frame), so they are not hung from a footprint corner. The pinned strip terrain was compared with the Lab ground grid on its 60 m nodes: within 0.6 m on the western rows of nodes, up to 3.3 m elsewhere. On the west side the ground is about 3 to 4 m below 294 m. City takes its mall shopfront sills from City ground in runs of 24 m or less; the Lab's block-wide sill would float about 4 m on the west front. The city ground is a 30 m sample of the pinned bake in `phipps.ts`. One other City difference: the parking deck stops at u −137.

## Generic footprints in leaf 0/41/26

| Overture id | What | Decision |
|---|---|---|
| cb113932 | Phipps Plaza, the 39-vertex ring | replace |
| 25008df7 | One Phipps Plaza | replace |
| a68b86e3 | Nobu Hotel | replace |
| 7100b1e3 | Life Time | replace |
| ca6c0ab9 | curved parking deck | replace with the Lab's rectangle, cut at u −137 (not the curved outline) |
| 2aa30ec9 | Nobu pickup roof | replace (inside the Nobu outline) |
| 2b2ea352 | Life Time Parking, 4 floors | replace (coordinator, 28 December); the Lab's restaurant wing stands there |
| 53b8570c | 20-floor building inside the Lab deck rectangle | keep |
| af6d8620 | Atlanta Fire Station 3 | keep |

## Open

- The seven ids are in `pipeline/scripts/tile_strip_skip.json`. The lead runs one shared strip bake and pin at integration. **Deploy note:** this needs that bake, repack, pin and `web/dist` rebuild; on the old pin the model draws over the generic shells.
- `phippsCityGround` is a copy of the pinned terrain (`phipps-ground.json`). `test_tile_strip.py` now holds it to each bake's leaf 0/41/26 within 0.3 m, so a rebake that moves that ground fails the staged tests.
- `04b8cf8fd` (the staged building count) is shared pipeline; the Lenox branch does not have it, and the integration bake's staged test fails without it.
- **Open:** night lighting across the near/far swap (1.8 to 2.1 km) on the integration pin, with the shared glow merged. It waits on the lead's bake.
- Not checked: rain (Phipps does not darken while the strip's masses do), the join budget run, heap, a phone, the near/far switch in motion, a ground audit, and the build on the integration pin.
- Heavy runs, all under the lock, finish times on 28 December: strip-off app builds (18:15; the first found `phipps.ts` running code at module load, then 0 leaks in 45 outputs), scratch bake (18:27, stopped at the staged building count, now allowed for; 20 tests passed when resumed, 18:43), stills and counts (18:58), glow rebuild and stills (19:03), tests, second bake and first retry (about 19:25 to 19:45), then tests, tsc (314 passed, 5 skipped), strip-off (0 leaks in 45 outputs) and final stills. The staged strip tests (21, including the new ground check) passed on the second bake; only the Lab model file changed after it.
