# Lenox Square in the City strip

28 December 2026 · Refs #1228, #1309. Branch `samsolomon/lenox-square-city`. Strip only, so visitors see no change. **In progress:** the mount waits for the shared strip-landmark kit and skip list on `samsolomon/phipps-city`.

## Price per view (accepted)

| Form | Low triangles | High triangles | Draws |
| --- | ---: | ---: | ---: |
| Near | 3,267 | 7,027 | 2 (1 with the shared kit) |
| Far | 60 | 60 | 1 |

Both forms together hold about 480 KB on Low and 1,030 KB on High, CPU and GPU copies. No textures. No new programs expected, not yet checked in a browser. Re-measure after the move to the shared kit.

## Where it stands

The building is near scene x 2,500–2,960, z −10,580 to −10,010 (origin 2684.8, −10281.1). The 3,100–3,300 box in the first brief is Resurgens Plaza and Salesforce Tower.

Six generic shells to skip, by Overture id. All sit in strip leaf 0/41/27.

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

## Not checked

No build, bake, render, stills, strip-off scan or browser program count yet (heavy-run hold).
