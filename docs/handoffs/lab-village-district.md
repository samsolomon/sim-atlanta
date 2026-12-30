# Lab: Buckhead Village District shop blocks

Refs #1228. Lab only; nothing is placed in City, the strip or a bake. Branch `samsolomon/lab-village-district`.

## What was already covered

The Lab had the Buckhead Theatre (with Charlie Loudermilk Park), Buckhead Library, St. Regis, Tech
Village and the Big Fish. None of the District's shop blocks was there, and no code in `web/src` or
`pipeline` names the OSM ids below. **What City draws for them was not verified**: the dev view of
the Buckhead strip was not opened.

## The models

| Model | OSM ways | Heights (all estimated) | Low / High / far triangles | Draws (near, far) | Evidence |
| --- | --- | --- | --- | --- | --- |
| `village-north` | 887935681, 887935682 | Shops 14 m, homes to 30 m, side wing 28 m (OSM: 8 levels) | 996 / 3,132 / 58 | 2, 1 | Street View and aerial |
| `village-south` | 567588633, 567588634 | Pharr Road range 22 m, arm 13 m, western shops 9 m | 493 / 1,945 / 43 | 2, 1 | Street View and aerial |
| `village-peachtree` | 268013539, 1314721516 | 9 m and 8 m | 174 / 474 / 26 | 2, 1 | Street View and aerial |

Lab counter bytes, Low / High: north 53,784 / 227,784; south 26,622 / 144,174; Peachtree
9,396 / 34,428. High is 3.1, 3.9 and 2.7 times Low. Footprints are OSM outlines simplified by hand.
No new texture: walls use the precast and brick surfaces from the library.

## Face by face

From Street View (look only, nothing saved to the repo). Every size, height, spacing and colour is
estimated by eye; nothing was measured. Many captures were soft preview tiles: they show levels, bay
counts, materials and big features, not mouldings or exact window divisions.

| Face | What the pictures show | Views |
| --- | --- | --- |
| North, Buckhead Ave, west | Cream stone: shopfronts, a cornice, one rank of tall windows between pilasters | [street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838157,-84.379513&heading=0&pitch=10&fov=85) |
| North, Buckhead Ave, middle | A restaurant under a brown timber canopy, two tiers of blue glass above | [street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838166,-84.379027&heading=0&pitch=10&fov=85) |
| North, Buckhead Ave, east | A tall arched lobby with a glass canopy, then stone; a dark metal end | [arch](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838175,-84.378486&heading=0&pitch=10&fov=85), [end](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838175,-84.378075&heading=340&pitch=10&fov=85) |
| North, N Fulton Drive | Tall dark storefronts; an arched garage mouth with small square openings above | [garage](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838689,-84.377816&heading=270&pitch=10&fov=85), [south end](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838418,-84.377848&heading=270&pitch=10&fov=85) |
| North, East Paces Ferry side | A second arched entrance, awnings, stone with windows | [street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.839230,-84.378486&heading=180&pitch=10&fov=85) |
| North, Bolling Way side | Cream stone with large dark-framed windows and dark canopies | [street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838851,-84.379405&heading=130&pitch=10&fov=85) |
| North, rounded west corner | Stone drum, tall upper windows, dark cap | [from west](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838148,-84.380087&heading=55&pitch=10&fov=75) |
| South, Pharr Road | **Five storeys**: cream stone grid west, green awnings, a narrow glass stair, red brick grid east | [west](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.837103,-84.380487&heading=0&pitch=10&fov=85), [middle](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.837084,-84.380865&heading=0&pitch=10&fov=85), [east](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.837084,-84.379913&heading=0&pitch=10&fov=85) |
| South, arm on Buckhead Ave | Three storeys, dark stone, tall shopfront, cornices | [street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838175,-84.379913&heading=190&pitch=10&fov=85) |
| South, east side | Mostly blank pale wall with a few windows | [parking](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.837878,-84.379513&heading=270&pitch=10&fov=85), [south part](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.837409,-84.379567&heading=270&pitch=10&fov=85) |
| South, western shops | Two storeys of stone, tall shop windows, dark awnings | [from north](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838184,-84.380692&heading=180&pitch=10&fov=85) |
| Peachtree, South wedge, Peachtree Road | South to north: cream stone with glazed bays; a black-painted run with sconces; a tan run with a canopy; a green blade at the south corner | [south](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838427,-84.380746&heading=125&pitch=10&fov=70), [middle](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838851,-84.380400&heading=125&pitch=10&fov=70) |
| Peachtree, North wedge, Peachtree Road | A large glazed store, then tall windows | [street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.839112,-84.380184&heading=125&pitch=10&fov=70) |
| Peachtree, Bolling Way | Two levels of windows, piers, cornice, red awnings; on the white box one wide window and a door, tall windows further north | [north wedge](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838725,-84.379503&heading=305&pitch=10&fov=75), [paseo](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838671,-84.379719&heading=295&pitch=10&fov=75) |
| Paseo screen | A patterned white screen and one display window (December 2022) | [street](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838500,-84.379827&heading=300&pitch=10&fov=70) |

Capture dates shown on the sharp views were December 2022 (Bolling Way) and February 2026
(Peachtree Road); the soft views showed no date.

## Judgement calls and what is still unknown

- **The paseo screen may be out of date.** The store moved into that unit in
  [August 2026](https://www.atlantamagazine.com/style/jeffrey-returns-to-atlanta-august-2-at-buckhead-village-district/);
  no street photo after the move was found, and the
  [district's rendering](https://buckheadvillagedistrict.com/wp-content/uploads/2026/03/ExteriorPaseo_250917-copy-1.webp)
  shows a plainer white front with a glazed corner.
- The homes above the north shops (bars, their heights and window grid) rest on aerial imagery.
- The side wing's brick base and glass could not be tied to it with certainty; only a brick plinth
  was added.
- The south arm's height is uncertain: the Buckhead Avenue end shows three storeys, the blank east
  wall looks taller. The entrance piece stepping down at the east end of Pharr Road is left out.
- The terrace umbrellas of the first version had no located photo and are gone.
- Faces not seen: the south range's north side and west end, and parts of the north block facing
  the wing. They repeat the neighbouring pattern.
- **No signage is drawn**: the pictures show tenant lettering only, and tenant names stay off.

## Lighting

Night is assumed: Street View is daytime. The two dusk photos of the north block's west corner and
the terrace show warm shopfronts, a cool upper lantern and sconces. Modelled: lit shop glass, part
of the upper windows, the glass stair and the Peachtree sconces. No lamps, tree lights or signs.

## Merged with the cathedrals

`samsolomon/lab-cathedrals` (head `76f53dfa1`) is merged into this branch. The registrations in
`landmark-scene.ts` merged without conflict and both sets are kept. On the merged branch St.
Philip is 430 Low / 2,106 High (4.9 times), trimmed from 2,470 after the merge. Christ the King is
605 / 2,233 (3.7 times).

Checks on the merged branch: `vitest run src/models src/materials` 29 files, 275 tests passed;
`tsc --noEmit` clean.

## Stills

In `docs/log/lab-village-district/`. Start the dev server and open `/models.html?v=<id>`; each has a
`-day.webp` and `-night.webp`.

| Stills | Model | Camera position, target, field of view |
| --- | --- | --- |
| `north-*` | `village-north` | (-115, 42, 150), (-12, 11, 20), 40 |
| `north-rear-*` | `village-north` | (135, 55, -125), (5, 11, -5), 40 |
| `south-*` | `village-south` | (-105, 40, 155), (-8, 9, 20), 40 |
| `south-rear-*` | `village-south` | (120, 50, -110), (0, 8, 5), 40 |
| `peachtree-*` | `village-peachtree` | (-112, 24, -22), (-25, 1, 21), 42 |
| `peachtree-bolling-*` | `village-peachtree` | (76, 20, 62), (6, 3, 8), 40 |

## Build log

2026-12-30. Three blocks of Buckhead Village District are in the Model Lab, together 1,663 triangles
on Low and 5,551 on High, two draws each. The surprise came from street photos: the south block,
drawn at first from the air as two storeys of shops, is a five-storey brick and stone range on Pharr
Road, and a wedge drawn as a blank white box has three differently finished shopfronts on Peachtree
Road alone. Aerial imagery gives an outline, not a building.

## Other sources

- Dusk: Fisher Marantz Stone [photo 1](https://www.fmsp.com/wp-content/uploads/2020/07/1-7.jpg),
  [photo 2](https://www.fmsp.com/wp-content/uploads/2020/07/2-7.jpg),
  [photo 3](https://www.fmsp.com/wp-content/uploads/2020/07/3-7.jpg) and
  [photo 4](https://www.fmsp.com/wp-content/uploads/2020/07/4-5.jpg), from the
  [project page](https://www.fmsp.com/projects/buckhead-atlanta/) (uploaded 2020; capture date not shown).
- Overhead: USGS NAIP Plus imagery,
  [this extent](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox=-84.3815,33.8372,-84.3781,33.8406&bboxSR=4326&imageSR=3857&size=1000,1200&format=jpg&f=image).
- Outlines and street names: OpenStreetMap. Bounds and dates:
  [District article](https://en.wikipedia.org/wiki/Buckhead_Village_District).

## Placing later

Plans are in metres from 33.8395, -84.380 (x east, z south); `VILLAGE_ORIGINS` gives each model's
centre. Leave out the generic shells for the six modelled ways. Ground is flat in the Lab.
