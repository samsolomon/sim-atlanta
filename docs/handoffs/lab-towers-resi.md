# Four Buckhead residential towers (Model Lab)

Refs #1228. All four targets are finished in the Lab: Park Place on Peachtree, Elora at Buckhead,
2828 Peachtree and Realm. Lab only: nothing is placed in City, the strip or a bake, and no PR is open.

Before this branch, none of the four had landmark code anywhere in `web/src` (searched by name),
so each was still a generic building.

Code: `web/src/models/landmarks/{park-place-peachtree,elora,peachtree-2828,realm}.ts`, registered in
`web/src/models/landmark-scene.ts`, tests in `landmarks/resi-towers.test.ts`.

## Stills

Each sheet is High day, High night (top), Low day, Low night (bottom), from the same camera.
They are the canvas of `/models.html?v=<id>` at a 1100 × 800 window, opening view (`¾ front`).
Add `&q=low` for Low and `&night=1` for night. `/?view=models&v=<id>` opens the same model in the app.

### Park Place on Peachtree · `?v=park-place-peachtree`
![Park Place](../log/lab-towers-resi/park-place-peachtree.webp)

### Elora at Buckhead · `?v=elora`
![Elora](../log/lab-towers-resi/elora.webp)

Elora's opening view is now matched to the street photo (camera bearing 105°, near ground level).
The sheet above uses the Lab's standard sun, which is southwest, so both visible faces are in shade
and read grey. The sheet below is the same camera with the sun temporarily moved to east-southeast,
as in the photo. That sun move is not committed; only the model and the camera are.

![Elora photo-matched](../log/lab-towers-resi/elora-photo-match.webp)

### 2828 Peachtree · `?v=2828-peachtree`
![2828 Peachtree](../log/lab-towers-resi/2828-peachtree.webp)

### Realm · `?v=realm`
![Realm](../log/lab-towers-resi/realm.webp)

## Cost (the Lab's own counter)

| Model | Low triangles | Low draws | High triangles | High draws | Low / High geometry bytes |
|---|---:|---:|---:|---:|---:|
| Park Place | 1,478 | 2 | 5,088 | 2 | 79,812 / 385,056 |
| Elora | 514 | 2 | 1,584 | 2 | 27,756 / 85,536 |
| 2828 Peachtree | 1,027 | 2 | 2,269 | 2 | 55,458 / 122,526 |
| Realm | 1,296 | 2 | 3,966 | 2 | 69,984 / 214,164 |

Total: 4,315 Low and 12,907 High. Each has a far form (the shared 12-triangle box, one draw,
untried in City). No textures. High Park Place paints its fins with the library's stucco; the
other three use vertex colours only. Park Place High is above the other towers because of 40
floors of balcony edges on 12 wall runs and 8 fin flanks.

## Sources (linked, not copied; all read 2026-12-30)

Photos were downloaded to a temporary folder, viewed in this agent's own headless Chrome and not
committed. No Street View was used.

**Park Place** (2660 Peachtree Road)
- Day, elevated, taken 2025-10-25: <https://commons.wikimedia.org/wiki/File:AParkPlacePBH2510-0427.jpg>
- Day, another face (site upload 2018-06): <https://www.allatlantacondos.com/park-place-on-peachtree-buckhead-atlanta-condos>
- Day, entrance after the 2025 landscape work: <https://www.hgor.com/project/park-place-on-peachtree/>
- Outline, 40 levels, 128 m: OpenStreetMap way 406009961.

**Elora** (formerly Icon Buckhead)
- Day, the tower from the street (uploaded 2026-01), and dusk amenity decks: <https://smallwood-us.com/projects/elora-at-buckhead/>
- Day, roof terrace: <https://www.bozzuto.com/apartments-for-rent/ga/atlanta/elora-at-buckhead>
- Outline (no height or levels): OpenStreetMap way 887984158.

**2828 Peachtree**
- Day, street, taken 2010-05-21: <https://commons.wikimedia.org/wiki/File:2828_Peachtree,_Garden_Hills,_Atlanta_GA.jpg>
- Day, aerial (upload 2020-03) and sunset from the base (2017-01): <https://allatlantacondos.com/2828-peachtree-buckhead-condos-2>
- Outline, 33 levels: OpenStreetMap way 267773182.

**Realm** (3324 Peachtree Road)
- Day ×2 and dusk with the podium lit (upload 2022-09): <https://www.kawneer.com/projects/multi-family/realm-condominiums/>
- Day, the entrance front (upload 2019-03): <https://www.allatlantacondos.com/realm-buckhead-atlanta-condos>
- 113.7 m: <https://www.skyscrapercenter.com/building/realm/38885> (taken from a search summary).
- Outline: OpenStreetMap way 268403857 (its 7 levels describe the podium).

## Lighting seen, and the night gap

- **Realm** is the only one with a usable evening photo (Kawneer, dusk): garage floors evenly lit,
  the glass atrium warm, a few apartment windows lit.
- **Park Place, 2828 Peachtree, Elora: no reliable night photo of the tower.** 2828 has a sunset
  view with no interior lights visible. Elora's dusk pictures show its decks, not the facade.
  Aerial night footage of Buckhead (<https://www.axiomimages.com/aerial-stock-footage/view/AX41_048>
  and neighbouring clips) shows none of the four identifiably.
- All window patterns, lit fractions, the lit lobbies and the warm colour are estimates.

## Dimensions

| Model | Height used | Source of height | Estimated |
|---|---|---|---|
| Park Place | 128 m to the fin tips | OSM 128 m, 40 levels | Roof 121.5 m, penthouse, fin width (60 % of the 19 m wing end), flared head from 108 m, balcony depth, porte-cochère |
| Elora | 128 m to the blade tip | CTBUH: 128 m to tip, 35 floors (<https://www.skyscrapercenter.com/building/icon-buckhead/30370>, listed as Icon Buckhead, read 2026-12-30) | Slab 44 × 19 m turned 30°, podium 14 m, roof 116 m, both blades |
| 2828 Peachtree | 128 m to the spire tip | Published 127.9 m, 33 floors | Tower 30 × 32 m, podium 20 m, roof 114 m, pyramids, bowed balconies, stair bay |
| Realm | 114 m | CTBUH 113.7 m, 29 floors | Slab 50 × 22 m and its place on the outline, podium 30 m, bow, pylons, atrium |

## Compass directions, origins and overhangs

Model axes are metres east (+x) and south (+z) of the model origin, with no rotation to apply at
placement. Bearings are degrees clockwise from north, the direction a face looks. "Checked" means
matched against OpenStreetMap surroundings or a photograph; it is not a survey.

| Model (OSM way) | Model origin (lat, lon) | Faces and features | How checked | Overhang past the outline |
|---|---|---|---|---|
| Park Place (406009961) | 33.827464, -84.388162 | Flat faces 0 / 90 / 180 / 270°; wing ends on the diagonals. Porte-cochère and lit lobby on the **east** face | OSM drives 33-38 m east-south-east of centre; Peachtree Road is east. Elevated photo agrees | Porte-cochère 7.1 m (ground). Fins 1.8 m (they stand proud of the wall) |
| Elora (887984158) | 33.848675, -84.366987 | Balcony faces 150° and 330°; white ends 60° (tall blade) and 240° (low blade) | In the street photo the balconies are left of the blade end, with the Atlanta Financial Center (OSM, south) behind on the left | 0.4 m (parapet and bands). The slab sits 2.5 m west and 3.5 m north of the origin |
| 2828 Peachtree (267773182) | 33.833038, -84.385347 | Faces 36.5 / 126.5 / 216.5 / 306.5°. Stair bay on the 126.5° podium face; bowed balcony on 126.5°; pool terrace side south-west | Aerial photo with The Concorde (OSM, north-north-west) behind on the left; Peachtree Road is east-south-east | Stair bay 3.9 m, ground to 19 m |
| Realm (268403857) | 33.845788, -84.369309 | Entrance court, atrium and bowed glass face 212°; back 32°; white end pylons 122° and 302° | The outline is a court between two equal wings facing 212°, as in the entrance photo | Atrium and canopy up to 8.8 m into the court at ground; 5.3 m at atrium roof height |

Estimated or not checked: the bowed balcony on 2828's 306.5° face is assumed (only the 126.5° one
was seen). Which of Realm's sides is the Peachtree-facing front in the dusk photo was not settled:
Peachtree Road runs south and east of the building, and the court faces Highland Drive.

## Open points before any City placement

- Realm's atrium and Park Place's porte-cochère stand outside their outlines; check them against
  the drives and pavements in the bake.
- 2828's OSM way is tagged `building=house`, so check how the bake classes it.
- `landmark-scene.ts` gained four entries and a small `wideViews` helper (Realm's podium is wider
  than it is tall), so expect a merge conflict with other Lab branches.
- A search of the other fetched `lab-*` branches for these four OSM way ids found no duplicate.
- Park Place's opening view looks north (from 180°), which shows the lit fins; the `Rear` button
  shows the east entrance.

## Checks

`cd web && npx vitest run src/models` (230 passed, 2026-12-30) and `npx tsc --noEmit -p .` (clean), on the
final head. The new test that casts a ray at every lit pane fails on 2828 if the panes are moved
back behind the curtain wall (a bug the night still caught). Not run: `test:perf`, `pnpm test`,
`pnpm review`.

## Build log

2026-12-30: Four Buckhead residential towers left the box stage in the Model Lab. The photographs
gave each one a single strong idea: Park Place's four windowless concrete fins that widen at the
top, Elora's white blade with a triangle cut out of it, 2828's blue curtain wall under five small
glass pyramids, and Realm's glass slab clamped between two white pylons above a punched-window
garage. All four cost 4,315 triangles on Low and two draws each. The surprise was at night: 2828
looked right by day and had a completely dark shaft after sunset, because its lit panes sat 2 cm
behind the glass that was meant to carry them.
