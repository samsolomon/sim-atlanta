# Lenox Square in the City strip

28 December 2026 · Refs #1228, #1309. Branch `samsolomon/lenox-square-city`. Strip only, so visitors see no change except the skylight glow in the Models view (below). Mounted on the shared strip-landmark kit (`39cd0afd2`): `web/src/city/tiles/lenox-square.ts`, registered in `strip-landmarks.ts`. Near inside 1,800 m, far past 2,100 m.

## Price per view

| Form | Low triangles | High triangles | Draws | Bytes, CPU and GPU (Low / High) |
| --- | ---: | ---: | ---: | ---: |
| Near | 3,519 | 7,439 | 1 | 612 KB / 1.29 MB |
| Far | 70 | 70 | 1 | 12 KB |

Only one form draws. The far form stays charged with the strip; the near form is charged on approach. No textures. The program count ends at 82 Low and 95 High both with and without the landmark; program keys were not compared, and counts at one stop varied by up to 5 between runs. Ledger at the 420 m stop: 100 draws and 777,561 triangles Low, 104 and 889,336 High; at 2.6 km: 95 and 656,199, 95 and 676,999.

The west block below added 168 triangles on Low, 256 on High and 10 at distance, and the reservations rose to 3,600 / 7,500 triangles and 640 / 1,344 KB. The ledger figures and program counts above were measured before it. Since the price was accepted, the mall alone rose from about 480 KB to 568 KB on Low and from 1,030 KB to 1.22 MB on High (the merged mesh is unindexed). In the join view Lenox is its far form: +70 triangles and +1 draw now, a net triangle saving after the bake (not remeasured with the seventh shell). The near form is resident within 1.8 km of the model origin: the Lenox views, and by distance probably Phipps and Buckhead station views too.

## Where it stands

The building is near scene x 2,500–2,960, z −10,580 to −10,010 (origin 2684.8, −10281.1). The 3,100–3,300 box in the first brief is Resurgens Plaza and Salesforce Tower.

Seven generic shells are listed in `pipeline/scripts/tile_strip_skip.json`. All sit in strip leaf 0/41/27. The list takes effect at the next shared bake and pin; an older pin draws the shells through the model. Phipps's entry is not in this list; its PR adds it.

| Shell | Id | Inside the model |
| --- | --- | ---: |
| Lenox Square | `cc35c42c-cfe4-490a-b652-87183881c45e` | 95% |
| D1 parking | `bec4ab76-0421-46f1-97ef-5d2d7d00831f` | 95% |
| D2 parking | `f7d37e9d-6de6-4280-85ab-32f25a1c4637` | 95% |
| D3A parking | `d60684a8-f327-4ed8-8e03-1fcfb8cb4350` | 100% |
| D3B parking | `93a4d56c-48f5-4ca6-afe6-2f756f3fa61f` | 96% |
| South-east block | `58963ae1-7343-4529-aea9-b79d5e0b1466` | 88% |
| West block (restaurant) | `c9c4221b-aa95-4d50-b3a8-e5391cee5c78` | replaced by its own walls |

Buckhead Tower (`7a5756c9`, 29% inside) stays. The Lab's lower east deck reaches about 20 m into it, hidden inside the tower.

## The block west of the entrance

`web/src/city/tiles/lenox-west-block.ts` replaces the bare 6.4 m red shell (OSM records no height, so the bake used its default). It is merged into the Lenox mesh: no new draw, material or program, and it stays out of the Lab model and the switch-off build. One box stands for it at distance. It has a dark glazed front under a flat canopy and two window bands on the Peachtree side, weathered timber walls, and an open patio with an ochre roof edge, steel posts and a low planter wall north of the footprint. No tenant sign.

References (Street View, looked at and not copied): [Peachtree side, October 2018](https://www.google.com/maps/@?api=1&map_action=pano&pano=10D7CAuJ3jQ3_SMFA3TX0A&heading=40), [northwest corner, February 2021](https://www.google.com/maps/@?api=1&map_action=pano&pano=J399DIvopj8J3DaKSDofYg&heading=85), [patio, September 2024](https://www.google.com/maps/@?api=1&map_action=pano&pano=Wz_wEAq9c-TNt6cVMkx4Zw&heading=165). The patio's position is from [Google's aerial](https://www.google.com/maps/@33.84766,-84.36385,57m/data=!3m1!1e3) (© 2026 Airbus, Vexcel; capture date not shown).

Estimated: every height (tall front 8.8 m, rear 7 m, glazing 4.4 m, patio roof 4.3 m above a floor at 295.5 m NAVD88), the patio's size, and the lit glass at night. No night exterior photo was found.

[The block, day and night, High and Low](../log/lenox-square-city/08-west-block.jpg). These are over the old pin, so the old red shell (`c9c4221b`, in the skip list) still shows as a red patch on the walls until the bake; the distance is City's 150 m limit. At night the two glazed bands light on the Peachtree side. The patio reads dark: its lit back wall sits 10 m under the roof and did not show from any camera tried, so it has not been seen rendering.

After those stills, patio lamps were added: warm pendants at the roof's front edge and table lamps 3 m behind it (5 lamps on Low, 9 on High), in the lit set of the same mesh. No added draw or program; +84 triangles and 15 KB on Low, +156 and 27 KB on High. No night photo, so they are illustrative. Over bake 1's second pin (`repin2`) they show as small warm points under the roof, not a wash; the patio stays much dimmer than the mall front. [High](../log/lenox-square-city/09-after-bake-high.jpg), [Low](../log/lenox-square-city/10-after-bake-low.jpg), day and night. These are check stills: the final look waits for the parked cars (#1410) and the stations (#1399).

## Datum

The datum is the surveyed 289.5 m NAVD88, not a height sampled from terrain at run time: this is my reading of the shared datum rule, checked against the source lidar ground in front of the entrance (295.4–295.6 m over a 3 × 3 patch, 1 m 3DEP; the model meets it at 295.4–295.5 m) and the baked ground, and the lead can overrule it. Roofs and decks stay at their surveyed NAVD88 heights (`LENOX_FRAME.datumNavd88`, 289.5 m). Block walls run 0.8 m below the Lab ground, which covers the baked 5 m strip ground, sharp and coarse, where it sat up to 0.65 m under the Lab's 60 m grid. At the north entrance the source terrain is within 0.35 m of the Lab ground.

## Found on the way

`boxInstances` in `mall-kit.ts` says "five-sided box" but its splice leaves three faces (top and both ±x sides). Lenox and Phipps fittings are open on two sides in the Lab. The kit is unchanged here; the placed form draws whole five-sided boxes.

## Night

Under City's blue night light the kit's first glow colour, `[4.2, 2.9, 1.5]`, drew lit panes flat grey. The shared `GLOW` is now `[20, 9, 2.2]` (own commit, `d567d19eb`), which changes every strip landmark. [Phipps before and after](../log/lenox-square-city/03-phipps-glow.jpg), same camera, built from `04b8cf8fd`: panes that were grey are warm, nothing washes out. Its rotunda stripes now glow amber; the Phipps owner should judge that.

The spine skylight's thin glazing bars are in the lit set, so it glows faintly: [night from 900 and 450 m](../log/lenox-square-city/04-skylight-night.jpg), sparser on Low. No extra triangles or draws. The 2008 aerial shows the skylight dark, so this glow is illustrative (the coordinator's call).

## Dusk

[The entrance at 17:55](../log/lenox-square-city/06-entrance-dusk.jpg), both tiers, same camera. Nothing clips to white and the name reads, but the entrance stone and glass merge into one flat, saturated amber, on Low most of all, where only the fewer mullions separate them. The kit sends every lit face to one colour. A per-face strength or keeping each face's own tint would mend it; that is a shared-kit change, not made here.

## Public Models view

The skylight change is in the shared Lab builder, so it also shows in the Models view that visitors can open (`/?view=models&v=lenox-square`, Night on), unlike the rest of this branch. [Both tiers](../log/lenox-square-city/07-models-night.jpg): the bars read as thin dotted lines, dimmer than the entrance. It takes effect with a `web/dist` rebuild and deploy.

## Street-level joins

[Four sides at 150 to 200 m](../log/lenox-square-city/05-street-joins.jpg), High, day. No wall, deck or the entrance floats over the ground. The entrance glass starts up to about 0.9 m below grade, which does not show. The model has no other doors. The pale ledges at wall foots are the old shells (see below). 150 m is City's closest orbit.

## Stills and references

[Entrance, day and night](../log/lenox-square-city/01-entrance.jpg), beside [the Commons entrance photo](https://commons.wikimedia.org/wiki/File:Lenox_Square_entrance.jpg) and [the 2019 night entrance](https://www.flickr.com/photos/charlespickens/49266937848/). Camera `2611,-10468,209,72,170`. [Whole site and far form](../log/lenox-square-city/02-site.jpg), beside [the elevated view](https://commons.wikimedia.org/wiki/File:Lenox_Square.jpg) and [the night view from above, 2008](https://www.flickr.com/photos/spydaweb/2365995286/). Clock 14:04 and 21:11 EST, 8 January 2027.

Night gaps: the photos show parking decks and lots washed in white floodlight; the model lights only panes, the entrance and lamp heads, so it reads much darker. No wide night photo of the current entrance was found. The entrance stone reads amber where the photos show pale stone.

## How the stills were made

A camera-test build over the `strip-next/resurgens` pin, not rebaked, so the generic shells are still in that packet. Parts of them do show: the pale ledge along the foot of the north wall and the low slab beside the portal fit the generic mall shell, whose top is about 1 m above the ground there. Some slabs may be neighbours that stay (the block west of the entrance then still a generic shell); this was not isolated. **Re-shoot the same cameras after the shared bake.**

Perf lock jobs, untimed, EST, end times (queue time included): strip-off build 18:11 (found one leak, the spec's top-level projection call, since moved) and 18:22; stills 18:35; glow and no-landmark renders 18:56; Phipps before and after 19:00; entrance stills 19:01; final type check, strip-tile and mall tests (152 passed, 5 skipped) and strip-off scan (0 leaks) on the final code.

Checks on `f6a091d99` (2026-12-29, untimed): type check clean; 22 test files, 157 passed and 5 skipped; `test_tile_skip` 2 passed; strip-off scan 45 outputs, 0 leaks.

## Release steps (also for the PR body)

1. The shared strip bake and new pin, with the skip list. Until then an old pin draws the seven shells through the model.
2. `pnpm data:bake`, then `pnpm build`, then deploy. The downtown transport assets need the rebake: a `web/dist` built over the old ones has a stale fingerprint, and City then rebuilds downtown streets in the browser, even with the strip off.

## To check after the bake (also for the PR body)

- `/?view=city&clean&cam=2611,-10468,209,72,170`, Low and High, day (`t=2027-01-08T14:04:00-05:00`) and night (`21:11`): the old shell is gone and the patio and entrance meet the ground.
- `/?view=city&clean&cam=2560,-10420,75,66,150` and `cam=2560,-10438,145,62,150`: the west block and its patio, same tiers and times.
- `STRIP_WORLD=<fresh world> python -m unittest discover -s pipeline/scripts -p test_tile_strip.py`: the building total allows for the skipped shells, and no roof covers a point inside any of the seven. Tried on the old pin (fails), on a copy with the seven removed (passes) and on a copy that swaps one back in for another building (fails).

## After the bake (2026-12-29, `repin2` pin, main `b6860ca42` plus the lamps)

- At the entrance, west and patio cameras, Low and High, day and night: the old shells and the red patch are gone, no ground-colour notice showed, and I saw no gap under the patio or the entrance at 150 to 170 m.
- `test_tile_strip.py` on the fresh world: 27 passed, 1 skipped (run it with a Python that has PIL).
- `join-budget.mjs`: all eight rows passed. Highest Low peak 100,240,954 B of 102,760,448 (R16), High 194,851,642 B. Its routes are south of the mall, so it does not load the Lenox near form.
- Type check clean; 35 test files, 337 passed and 5 skipped; strip-off scan 45 outputs, 0 leaks.

## Not checked

- No phone or timed run.
- The model casts no shadow (the kit's choice), as the generic shells did not.
- The patio's lit back wall in a render.
