# Lab: Buckhead Village District shop blocks

Refs #1228. Lab only; nothing is placed in City, the strip or a bake. Branch `samsolomon/lab-village-district`.

## What was already covered

The Lab had the Buckhead Theatre (with Charlie Loudermilk Park), Buckhead Library, St. Regis, Tech
Village and the Big Fish. None of the District's shop blocks was there, and no code in `web/src` or
`pipeline` names the OSM ids below. **What City draws for them was not verified**: the dev view of
the Buckhead strip was not opened, and City names its shells by its own ids, not OSM's. "Lab before"
below is Lab coverage only.

## Village blocks

Footprint is the OSM outline area. Only one has a height tag, so heights are estimates.

| OSM way | Where | Footprint | Height | Lab before | Lab now |
| --- | --- | --- | --- | --- | --- |
| 887935681 | North of Buckhead Ave, Bolling Way to N Fulton Dr | 10,181 m² | podium 13 m, homes to 30 m (est.) | none | **north block** |
| 887935682 | Wing inside the north block | 909 m² | 8 levels (OSM); 28 m (est.) | none | north block |
| 567588633 | South of Buckhead Ave, to Pharr Rd | 5,983 m² | 7 m base, 13 m upper (est.) | none | **south block** |
| 567588634 | West of the south block, on Peachtree Rd | 1,462 m² | 9 m (est.) | none | south block |
| 268013539 | Wedge between Peachtree Rd and Bolling Way | 2,425 m² | 9 m (est.) | none | **Peachtree shops** |
| 1314721516 | Next wedge north | 1,309 m² | 8 m (est.) | none | Peachtree shops |
| 887935673 | Between Roswell Rd and Early St | 4,214 m² | 3 levels (OSM) | none | not modelled; outside the District bounds |
| 268013526 | "325 Pace", east of N Fulton Dr | 4,406 m² | 2 levels (OSM) | none | not modelled; outside the bounds |
| 267772928 | Buckhead Library | 1,807 m² | | Lab | unchanged |

## The models

| Model | OSM ways | Footprint source | Height source | Low / High / far triangles | Draws (near, far) | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| `village-north` | 887935681, 887935682 | OSM outlines, simplified by hand | Podium and bars: estimate by eye. Wing: OSM 8 levels, taken as 28 m | 986 / 2,808 / 58 | 2, 1 | Aerial, plus dusk photos of the west corner |
| `village-south` | 567588633, 567588634 | OSM outlines, simplified by hand | Estimate by eye; no source | 295 / 1,409 / 55 | 2, 1 | **Aerial only** |
| `village-peachtree` | 268013539, 1314721516 | OSM outlines, simplified by hand | Estimate by eye from Street View proportions | 174 / 478 / 26 | 2, 1 | **Street-level photos** (Street View, Dec 2022 and Feb 2026) and aerial |

**The south block rests on aerial imagery alone.** Nothing identified shows it from the ground; its
storeys, windows and terrace umbrellas are invented to match the District.

## Peachtree shops, face by face

From Street View. Every size, height and spacing is estimated by eye; no photo was measured.

| Face | What the photos show | Modelled |
| --- | --- | --- |
| South wedge, Peachtree Road | South to north: cream stone with wide glazed bays; a black-painted run with narrow windows, a door and sconces; a tan run with three bays and a canopy. A tall green blade at the south corner | As listed |
| South wedge, Buckhead Avenue end | Pale stone with tall paired windows | 6 bays |
| South wedge, Bolling Way | Two levels of windows, piers, a cornice, red awnings by the paseo | 7 bays, 2 awnings |
| North wedge, Peachtree Road | A large glazed store at the south end, then tall windows (then covered in landlord graphics) | 1 store, 6 windows |
| North wedge, Bolling Way | White stone, tall recessed windows under a deep blank top | 5 windows |
| North wedge, paseo side | A patterned white screen, one wide display window | Screen as a plain tone, window, door |

Parapets are plain with a thin coping. **No signage is drawn**: the photos show tenant lettering on
walls and awnings and no blank sign band, and tenant names stay off. The landlord graphics are left
out. The paseo screen is from the December 2022 tenant; the store moved in during August 2026 and no
photo of its current front was found, so that face may have changed. Sconce and canopy positions
are estimates. Night lighting (lit glass and sconces) is assumed; Street View is daytime only.

Lab counter bytes, Low / High: north 53,244 / 202,128; south 15,930 / 100,734; Peachtree
9,396 / 34,740. No new material or texture: High walls use the precast surface from the library.

## Merged with the cathedrals

`samsolomon/lab-cathedrals` (head `76f53dfa1`) is merged into this branch. The registrations in
`landmark-scene.ts` merged without conflict and both sets are kept. On the merged branch **St.
Philip High is 2,470 triangles**, not 2,858 (that was before the trim). It is 5.7 times its Low of
430, so it is **still over the 5 times limit**; 2,150 or fewer would meet it. Christ the King is
605 / 2,233 (3.7 times).

Checks on the merged branch: `vitest run src/models src/materials` 29 files, 275 tests passed;
`tsc --noEmit` clean.

## Stills

In `docs/log/lab-village-district/`. Start the dev server and open `/models.html?v=<id>`.

| Stills | Model | Camera |
| --- | --- | --- |
| `north-day.webp`, `north-night.webp` | `village-north` | position (-150, 45, 92), target (-35, 9, 20), field of view 40 |
| `south-day.webp`, `south-night.webp` | `village-south` | the '¾ front' preset |
| `peachtree-day.webp`, `peachtree-night.webp` | `village-peachtree` | position (-112, 24, -22), target (-25, 1, 21), field of view 42: the Peachtree Road face |
| `peachtree-bolling-day.webp`, `peachtree-bolling-night.webp` | `village-peachtree` | position (76, 20, 62), target (6, 3, 8), field of view 40: the Bolling Way faces |

## Build log

2026-12-30. Three blocks of Buckhead Village District are in the Model Lab: the north block with its
round glass-lantern corner, the two-storey south block, and the wedge of shops on Peachtree Road.
Together they cost 1,455 triangles on Low and 4,695 on High, two draws each. The surprise was how
little public photography shows these shops in daylight from the street: the corner came from two
dusk photos by the lighting designer, and the other roofs from federal aerial imagery. The
first Peachtree wedge was a blank white box drawn from one rendering; street photos showed three
differently finished runs of shopfront on Peachtree Road alone.

## Sources (viewed 30 December 2026; none committed)

- Dusk, the north block's rounded west corner from the southwest:
  [Fisher Marantz Stone, photo 1](https://www.fmsp.com/wp-content/uploads/2020/07/1-7.jpg) and
  [photo 3](https://www.fmsp.com/wp-content/uploads/2020/07/3-7.jpg), from the
  [project page](https://www.fmsp.com/projects/buckhead-atlanta/) (uploaded 2020; capture date not shown).
- Dusk, shops with a roof terrace and footbridge:
  [photo 2](https://www.fmsp.com/wp-content/uploads/2020/07/2-7.jpg) and
  [photo 4](https://www.fmsp.com/wp-content/uploads/2020/07/4-5.jpg).
- Overhead, daytime: USGS NAIP Plus imagery (public domain),
  [this extent](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox=-84.3815,33.8372,-84.3781,33.8406&bboxSR=4326&imageSR=3857&size=1000,1200&format=jpg&f=image).
- Peachtree shops, Google Street View (look only, none saved to the repo):
  Peachtree Road [south end](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838427,-84.380746&heading=125&pitch=8&fov=70), [middle](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838851,-84.3804&heading=125&pitch=8&fov=70),
  [north wedge](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.839112,-84.380184&heading=125&pitch=8&fov=70) (all captured February 2026);
  Bolling Way [north wedge](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838725,-84.379503&heading=305&pitch=8&fov=70) and [paseo](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.83865,-84.37983&heading=300&pitch=8&fov=70)
  (December 2022); [south wedge](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.83838,-84.38004&heading=290&pitch=8&fov=70) and
  [Buckhead Avenue end](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.838094,-84.380357&heading=0&pitch=8&fov=70) (capture date not noted).
- The store now in the north wedge:
  [move into the former Dior space](https://www.atlantamagazine.com/style/jeffrey-returns-to-atlanta-august-2-at-buckhead-village-district/).
- Outlines and street names: OpenStreetMap.
- [District article](https://en.wikipedia.org/wiki/Buckhead_Village_District) for bounds and dates.

**Gaps.** Street View loads in an Orca browser tab; the earlier "no panorama" result came from a
headless browser and was wrong. It was used for the Peachtree shops only. The north and south blocks
still have no daytime street photo checked against them, and the south block none at all. There is no
night photo of the Peachtree shops.

## Estimated

- Every height, storey height, bay spacing and window size.
- Colours: cream precast (white on the north wedge; black and tan runs on Peachtree Road), dark
  frames, blue-grey glass.
- Peachtree bay counts and widths, read by eye from the Street View pictures.
- The corner: a 6.2 m radius, 18 m drum with a glass lantern and cone topping out at 24 m. Shape
  from the dusk photos, size by eye.
- South block terrace umbrellas, after the terrace photo, whose position is not identified.
- The north block's homes as two bars on the podium and one wing from the ground, and its pool deck, from the overhead image.
- The square grid on the Peachtree roofs, visible from the air, is left out: at street angles the
  outline pass broke it into dots.

## Lighting

In the dusk photos: warm shopfronts, a cool blue lantern and upper glass, sconces on the piers,
lamp posts and strings of lights in the trees. Modelled: lit shop glass and a share of upper
windows. Left out: sconces, lamps, tree lights and every sign.

## Placing later

Plans are in metres from 33.8395, -84.380 (x east, z south); `VILLAGE_ORIGINS` gives each model's
centre. Leave out the generic shells for the six modelled ways. Ground is flat in the Lab.
