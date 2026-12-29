# Phipps Plaza in the City strip (flag off)

28 December 2026 · Refs #1309 and #1228. Branch `samsolomon/phipps-city`. **Rendered from a scratch strip bake. The shared integration bake and pin are still the lead's, and these numbers are not from it.**

## Price, per view

Triangles and bytes are counted from the built geometry in `phipps.test.ts`. Draws and programs were measured in the scratch build, in views of Phipps and not at the join. The Lab model is in [sonnet-malls-phipps](sonnet-malls-phipps.md).

The form depends only on the camera's distance from the site centre: near inside 1.8 km, far again beyond 2.1 km. That is **not** only Phipps views. Buckhead station and Lenox Square are about 750 m from Phipps and Lenox station about 940 m, so their ordinary views load Phipps near, and the Lenox and Phipps near forms are then resident together.

| View | Phipps form | Triangles Low / High | Draws | Geometry, two copies |
|---|---|---:|---:|---:|
| Join (4.5 km), Lindbergh (3.4 km), strip-wide | far | 70 / 70 (cap 100) | +1 | 0.01 MiB |
| Phipps, Lenox Square, Buckhead station, Lenox station | near | 2,057 / 4,863 | +1 | 0.34 / 0.81 MiB |
| GA 400 mid-strip | by distance | either | +1 | either |

No new programs or textures. The 1,800 / 2,100 m radii are my estimate (a 2 m rooflight is about 3 pixels at 1.5 km), not a measurement. Whether to shrink them is the lead's call.

Join baseline goes from 1,477,901 Low / 204 draws to about 1,477,971 / 205. No credit is claimed for the removed generic shells until a bake diff measures it.

One mesh is visible at a time (`strip-landmark.ts`): far beyond 2.1 km, near inside 1.8 km. The near form is built on approach, charged to the strip ledger, and disposed on leaving; if the ledger refuses, the far form stays. It keeps the Lab's stucco and brick surfaces on City's surfaced static-landmark material. The lead wants them dropped only if a matched still at 150 m cannot tell. Night windows and the dome are a vertex-colour boost standing in for the Lab's lamp mesh. It takes shadows and casts none, like the strip's other buildings, and does not darken in rain.

## Measured in City (scratch bake, headless Studio, 8 January 2027)

- Each view adds one draw; the near form adds 2,057 Low / 4,863 High triangles and the far form 70. A few frame-to-frame differences were noise from moving things.
- Phipps's material reuses programs that 9 or more other materials also use. Total programs in these views were 82 at most on Low and 95 on High.
- The near form's ledger reservation loaded in every near view and was released in the far view.

The Lab model is unchanged: position, colour and instance hashes, triangles, draws and bytes of Phipps (Low, High, far) and Lenox match between `94eece258` and `f4ccd8c5c`. On the drawn west front the ground is 2.3 to 3.1 m under the 294 m datum.

The near form is built inside one frame, in the render traversal. In Node on the Studio it took 13.9 ms the first time and 2 to 3.4 ms after. At six times for a phone that is about 80 ms cold and 12 to 20 ms warm: worth a kit follow-up, not measured on a phone.

## For the lead to decide

1. **Life Time Parking.** In the matched view a pale 4-floor block stands where the dusk photo shows low dark restaurant buildings. Add `2b2ea352` as a seventh skipped shell and restore the Lab's restaurant wing?
2. **Far form at night.** It has no lit windows, so Phipps goes dark at the 2.1 km swap while its neighbours stay lit. Add lit bands within the 30 spare triangles? The kit is shared with Lenox.

## Stills

- [Matched to the dusk photo](../log/phipps-city/match.webp), camera `2600,-11070,122,72,300`, at 14:04, 17:52 and 21:11. Compare the Beck Group [dusk photo](https://www.beckgroup.com/?p=181096) (`PhippsPlaza_MixedUse_01`), seen 28 December 2026: the pool deck, brick piers, pale panel, dark hotel and glass office line up.
- [Around the site](../log/phipps-city/around.webp) and [the far form](../log/phipps-city/far.webp).
- No full-night photo of the group was found, so window occupancy and the glowing dome are estimates.

The dusk and night stills use the Lenox branch's warmer shared glow (`d567d19eb`, applied for the render only). This branch still has the old constant; lit panes read flat grey with it.

## Seen and not changed

- The mall's own entrance pavilion in the [2025 front photo](https://www.flickr.com/photos/arbron/54692728836/) is not in the Lab model.

## Datum

Roofs are 3DEP absolute heights (294 m NAVD88 frame), so they are not hung from a footprint corner. The pinned strip terrain was compared with the Lab ground grid on its 60 m nodes: within 0.6 m on the western rows of nodes, up to 3.3 m elsewhere. On the west side the ground is about 3 to 4 m below 294 m. City takes its mall shopfront sills from City ground in runs of 24 m or less; the Lab's block-wide sill would float about 4 m on the west front. The city ground is a 30 m sample of the pinned bake in `phipps.ts`. Two other City differences: the Lab's low restaurant wing is left out, and the parking deck stops at u −137.

## Generic footprints in leaf 0/41/26

| Overture id | What | Decision |
|---|---|---|
| cb113932 | Phipps Plaza, the 39-vertex ring | replace |
| 25008df7 | One Phipps Plaza | replace |
| a68b86e3 | Nobu Hotel | replace |
| 7100b1e3 | Life Time | replace |
| ca6c0ab9 | curved parking deck | replace with the Lab's rectangle, cut at u −137 (not the curved outline) |
| 2aa30ec9 | Nobu pickup roof | replace (inside the Nobu outline) |
| 2b2ea352 | Life Time Parking, 4 floors | keep; the Lab's restaurant wing is left out instead |
| 53b8570c | 20-floor building inside the Lab deck rectangle | keep |
| af6d8620 | Atlanta Fire Station 3 | keep |

## Open

- The six ids are in `pipeline/scripts/tile_strip_skip.json`. The lead runs one shared strip bake and pin at integration. **Deploy note:** this needs that bake, repack, pin and `web/dist` rebuild; on the old pin the model draws over the generic shells.
- `phippsCityGround` is a frozen copy of the pinned terrain, and the sill test compares the model with that copy. If the rebake moves ground in leaf 0/41/26, nothing catches it.
- `04b8cf8fd` (the staged building count) is shared pipeline; the Lenox branch does not have it, and the integration bake's staged test fails without it.
- Not checked: rain (Phipps does not darken while the strip's masses do), the join budget run, heap, a phone, the near/far switch in motion, a ground audit, and the build on the integration pin.
- Heavy runs, all under the lock, finish times on 28 December: strip-off app builds (18:15; the first found `phipps.ts` running code at module load, then 0 leaks in 45 outputs), scratch bake (18:27, stopped at the staged building count, now allowed for; 20 tests passed when resumed, 18:43), stills and counts (18:58), glow rebuild and stills (19:03). The scratch bake is deleted.
