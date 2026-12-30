# Lab: Atlantic Yards offices · 2026-12-30 · Refs #1457 #1370

Model Lab only. Nothing is placed in City, the strip or any bake. Both buildings are finished; no
part is half-done. Code: `web/src/models/landmarks/atlantic-yards.ts` (tests beside it), registered
in `web/src/models/landmark-scene.ts`.

| Lab id | Building | OSM way |
| --- | --- | --- |
| `yards-north`, `yards-north-far` | 170 17th Street, the low block on 17th | 943416885 |
| `yards-south`, `yards-south-far` | 200 17th Street, the curved tower behind it | 1078513137 |

The addresses follow the OSM tags.

## Cost (the Lab's own counter, before shadows)

| Form | Triangles | Draws |
| --- | ---: | ---: |
| North Low / High | 735 / 1,943 | 2 / 2 |
| South Low / High | 894 / 3,512 | 2 / 2 |
| North far / South far | 110 / 122 | 1 / 1 |

- Each near form is one body mesh and one lamps mesh. No texture. High paints library brick and
  ribbed metal; Low is plain vertex colour.
- The two far forms total 232 triangles, inside the 240 the [south estimate](atlantic-deck-south.md)
  reserved. Switch at 1,150 m, as the apartments and store do.
- **Not measured:** City submissions, shadow passes, memory and programs. `low-atlantic-ne` had
  4,746 triangles spare (1,275,254 of 1,280,000). The two Low near forms are 1,629 before the
  temporary shells come out. Measure in a granted window.

## Parking base: already drawn by the deck

`createYardsGarage` is a separate export (Low 138, High 468 triangles, 2 draws), shown in the south
Lab view and left out of its count. `southernEdge` in `web/src/terrain/atlantic-deck.ts` already
draws brick garage walls on these faces, so **placement should not add it**. What Street View shows
and the deck does not: dark horizontal louvre screens between the brick piers, a steel beam under
them, and a dark ground floor with loading docks and the garage mouth on Fowler. Those are a
possible later change to the deck walls. The south Lab view is raised 15.4 m so the base is
visible above the Lab floor. The north block has no base of its own here.

## Placement notes

- Frames are `YARDS_NORTH_FRAME` and `YARDS_SOUTH_FRAME`: the way's area centroid, +x east, +z
  south, y 0 = deck top 276.25 m NAVD88.
- Use `createYardsNorth` and `createYardsSouth`, not the `...Lab` builders (those add stand-ins).
- The south office's west canopy reaches x -72, about 4 m beyond its outline. The north café canopy
  stays on the outline's south projection.
- The deck may draw its own street furniture and trees in the courtyard. The plaza, sculpture,
  steel trusses between the buildings and planting are not modelled.

## Roof survey: every height is an estimate

[Georgia B2 point cloud](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json),
April 2019, flown before these buildings stood. Inside the north footprint it has 8,144 returns
(median 264.1 m, 4 of class 6); inside the south, 9,581 (median 264.1 m, 243 of class 6). Small
class 5 (vegetation) clusters lie near 330 m over both; they are not roofs. No roof was measured.

| Level | Above deck (m) | NAVD88 (m) | Basis |
| --- | ---: | ---: | --- |
| North parapet | 23.8 | 300.05 | Ground 4.4 m glass, four ribbon floors of 4.3 m; near the mapped rise of 26 |
| North penthouse | 29.3 | 305.55 | Proportion in the west dusk aerial |
| South top floor starts | 35.6 | 311.85 | Ground 5.2 m, eight brick floors of 3.8 m |
| South parapet | 40.2 | 316.45 | OSM height 40 |
| South penthouse | 43.4 | 319.65 | Estimate |
| Parking base foot | -15.4 | 260.85 | South survey, Fowler 260.83 |

The north photos show a ground floor and four ribbon floors under a dark roof enclosure. OSM's 6
levels appears to count the roof level. Plan shapes are the OSM outlines; roof layout (penthouses,
planting, terraces, pergolas) was read by eye from Google Maps satellite view. Bay widths, window
sizes, the balcony column positions, canopy sizes and colours are all estimates.

## Sources (links only, nothing copied)

Day:

- [HPA, the architect](https://hparchitecture.com/atlantic-yards/), photos by Garey Gomez, taken
  2022-09-14: the north face across 17th, an aerial from the east, the plaza looking west.
- [Uzun+Case](https://uzuncase.com/projects/atlantic-yards/), photo by Franklin Espino, undated:
  the east face with the parking base.
- [PAC-CLAD](https://pac-clad.com/?p=26135), article 2023-01-12: the north block and its roof
  enclosure during construction.
- [New South Construction](https://newsouthconstruction.com/project/atlantic-yards/), 2022-07-05.
- Street View, March 2025:
  [north face](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911319,-84.3941419&heading=180&pitch=20&fov=100),
  [from the west](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7912,-84.3948&heading=130&pitch=20&fov=90),
  [from the bridge](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911,-84.3934&heading=235&pitch=20&fov=90),
  [under the bridge](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911702,-84.3927724&heading=244&pitch=10&fov=100),
  [from 16th](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7901067,-84.3945853&heading=0&pitch=20&fov=100).
- Street View, January 2025, the parking base:
  [Fowler](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7908171,-84.3932333&heading=270&pitch=15&fov=100),
  [loading docks](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7904664,-84.3932333&heading=300&pitch=20&fov=100).
- [Satellite view of the roofs](https://www.google.com/maps/@33.79075,-84.39440,110a,35y,0h,0t/data=!3m1!1e3), undated.

Evening:

- HPA, same page: the courtyard (19:30), the north terrace (19:39) and an aerial from the west
  (19:47), all 2022-09-14.

**Night gap:** no photo taken in full dark was found. Those three are dusk.

## Lighting

At dusk the photos show warm office interiors, unevenly by floor, a warmly lit ground floor, wall
lights washing the north roof enclosure, sconces on the south brick piers and small downlights in
the balconies. Estimated in the model: the lit share (about 30% of upper panes, 65% of ground
glazing), the warm colour and its strength. The pier sconces and planter lights are not modelled.
The far forms light only a few short runs, noticeably sparser than the near forms.

No company lettering or logo is modelled. Both buildings carry signs in the photos.

## Stills

`docs/log/lab-yards-offices/`, captured from the Lab's canvas, clear sky. URL:
`/models.html?v=<id>&tier=<high|low>&clean`, plus `&night=1`, then the named View button.

| File | Id, tier, view |
| --- | --- |
| `north-day.webp`, `north-night.webp` | `yards-north`, High, ¾ front (matched) |
| `north-rear.webp` | `yards-north`, High, Rear (sunlit south side) |
| `south-day.webp`, `south-night.webp` | `yards-south`, High, ¾ front (matched) |
| `south-rear.webp` | `yards-south`, High, Rear (sunlit south side) |
| `north-low.webp`, `south-low.webp` | Low, ¾ front |
| `north-far.webp`, `south-far.webp` | far forms, ¾ front |

Camera position → target (field of view 34°), Lab metres:

- North ¾ front `(-115, 68, -132) → (3, 12, 0)`; Rear `(95, 62, 140) → (0, 12, 0)`.
- South ¾ front `(165, 100, -180) → (-4, 26, 0)`; Rear `(-155, 95, 175) → (-4, 26, 0)`.

In the Lab the 17th Street faces are in shade, so brick and glass read darker there than in the
Rear views.

## Build log

Atlantic Station's two newest office blocks had been two plain shells: the state's point cloud was
flown in April 2019, before either stood, so there was not one roof return to measure. Photos did
the work instead. The north block turned out to be four ribbons of dark glass between brick bands
with rounded corners; the south one a brick grid ten floors tall that sweeps along a curve and ends
in a glass wall hung on diagonal rods. Together they cost 1,629 triangles on Low and 5,455 on High,
in two draws each, and 232 from far away. The surprise was Low: window panes standing 4 cm proud of
the brick drew a dashed ink line along every floor. Setting them flush fixed it.
