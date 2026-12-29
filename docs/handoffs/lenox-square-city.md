# Lenox Square in the City strip

28 December 2026 · Refs #1228, #1309. Branch `samsolomon/lenox-square-city`. Strip only, so visitors see no change. Mounted on the shared strip-landmark kit (`39cd0afd2`): `web/src/city/tiles/lenox-square.ts`, registered in `strip-landmarks.ts`. Near inside 1,800 m, far past 2,100 m.

## Price per view

| Form | Low triangles | High triangles | Draws | Bytes, CPU and GPU (Low / High) |
| --- | ---: | ---: | ---: | ---: |
| Near | 3,267 | 7,027 | 1 | 568 KB / 1.22 MB |
| Far | 60 | 60 | 1 | 10 KB |

Only one form draws. The far form stays charged with the strip; the near form is charged on approach. No textures, no new programs: at matched stops the program count ends at 82 Low and 95 High with and without the landmark. Ledger at the 420 m stop: 100 draws and 777,561 triangles Low, 104 and 889,336 High; at 2.6 km: 95 and 656,199, 95 and 676,999.

## Where it stands

The building is near scene x 2,500–2,960, z −10,580 to −10,010 (origin 2684.8, −10281.1). The 3,100–3,300 box in the first brief is Resurgens Plaza and Salesforce Tower.

Six generic shells are listed in `pipeline/scripts/tile_strip_skip.json`. All sit in strip leaf 0/41/27. The list takes effect at the next shared bake and pin; an older pin draws the shells through the model.

| Shell | Id | Inside the model |
| --- | --- | ---: |
| Lenox Square | `cc35c42c-cfe4-490a-b652-87183881c45e` | 95% |
| D1 parking | `bec4ab76-0421-46f1-97ef-5d2d7d00831f` | 95% |
| D2 parking | `f7d37e9d-6de6-4280-85ab-32f25a1c4637` | 95% |
| D3A parking | `d60684a8-f327-4ed8-8e03-1fcfb8cb4350` | 100% |
| D3B parking | `93a4d56c-48f5-4ca6-afe6-2f756f3fa61f` | 96% |
| South-east block | `58963ae1-7343-4529-aea9-b79d5e0b1466` | 88% |

Buckhead Tower (`7a5756c9`, 29% inside) stays. The Lab's lower east deck reaches about 20 m into it, hidden inside the tower.

## Datum

Roofs and decks stay at their surveyed NAVD88 heights (`LENOX_FRAME.datumNavd88`, 289.5 m). Block walls run 0.8 m below the Lab ground, which covers the baked 5 m strip ground, sharp and coarse, where it sat up to 0.65 m under the Lab's 60 m grid. At the north entrance the source terrain is within 0.35 m of the Lab ground.

## Found on the way

`boxInstances` in `mall-kit.ts` says "five-sided box" but its splice leaves three faces (top and both ±x sides). Lenox and Phipps fittings are open on two sides in the Lab. The kit is unchanged here; the placed form draws whole five-sided boxes.

## Night

Under City's blue night light the kit's first glow colour, `[4.2, 2.9, 1.5]`, drew lit panes flat grey. The shared `GLOW` is now `[20, 9, 2.2]` (own commit, `d567d19eb`), which changes every strip landmark. [Phipps before and after](../log/lenox-square-city/03-phipps-glow.jpg), same camera, built from `04b8cf8fd`: panes that were grey are warm, nothing washes out. Its rotunda stripes now glow amber; the Phipps owner should judge that.

## Stills and references

[Entrance, day and night](../log/lenox-square-city/01-entrance.jpg), beside [the Commons entrance photo](https://commons.wikimedia.org/wiki/File:Lenox_Square_entrance.jpg) and [the 2019 night entrance](https://www.flickr.com/photos/charlespickens/49266937848/). Camera `2611,-10468,209,72,170`. [Whole site and far form](../log/lenox-square-city/02-site.jpg), beside [the elevated view](https://commons.wikimedia.org/wiki/File:Lenox_Square.jpg) and [the night view from above, 2008](https://www.flickr.com/photos/spydaweb/2365995286/). Clock 14:04 and 21:11 EST, 8 January 2027.

Night gaps: the photos show parking decks and lots washed in white floodlight; the model lights only panes, the entrance and lamp heads, so it reads much darker. No wide night photo of the current entrance was found. The roof skylight stays dark.

## How the stills were made

A camera-test build over the `strip-next/resurgens` pin, not rebaked, so the six generic shells are still in that packet. They sit inside and under the model and do not show in these views. After the shared bake, check the same cameras again.

Perf lock jobs, untimed, EST, end times (queue time included): strip-off build 18:11 (found one leak, the spec's top-level projection call, since moved) and 18:22; stills 18:35; glow and no-landmark renders 18:56; Phipps before and after 19:00; entrance stills 19:01; final type check, strip-tile and mall tests (152 passed, 5 skipped) and strip-off scan (0 leaks) on the final code.

## Not checked

- No phone or timed run.
- The join budget scripts have not been run. The far form adds one draw and 60 triangles to `shared`.
- The model casts no shadow (the kit's choice), as the generic shells did not.
- The shared strip bake with the skip list.
