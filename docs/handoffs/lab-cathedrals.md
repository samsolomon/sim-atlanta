# Lab: the two Peachtree cathedrals, Buckhead (Refs #1228)

Model Lab only. No City placement, no bake, no City code. No PR opened.

- Cathedral of St. Philip: `/models.html?v=st-philip` (`web/src/models/landmarks/st-philip.ts`)
- Cathedral of Christ the King: `/models.html?v=christ-the-king` (`.../christ-the-king.ts`)
- Shared parts: `.../church-kit.ts` (pointed and round windows, gables, roofs, buttresses, pinnacles),
  on top of `tower-kit.ts`.

`/?view=models&v=<id>` showed "Atlanta couldn't load" here, for the existing `st-regis` model too.
The `codex-lead` data directory named in the setup held only an empty `ga/ga` folder (no `scene/`)
when checked, so this worktree has no scene data; that is the likely cause. All checks and stills used
`/models.html`.

Both churches are finished at both tiers. **Not done: night reference photos (none found).**

## Cost (lab counter)
| Model | Tier | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|---|
| St. Philip | Low | 430 | 2 | 23,220 |
| St. Philip | High | 2,106 | 2 | 157,404 |
| Christ the King | Low | 605 | 2 | 32,670 |
| Christ the King | High | 2,233 | 2 | 167,238 |

St. Philip High is 4.9 times its Low, inside the 2 to 5 times guidance; Christ the King is 3.7 times.
The last trim took out every other aisle pinnacle, the stone surrounds of the clerestory and
ambulatory windows, the small ambulatory buttresses and the slits under the belfry openings.
The silhouette of tower, roofs, gables and apse is unchanged.

Each file also exports a one-draw far form (52 and 48 triangles), not shown in the lab.
Low is unpainted. High uses `graniteAshlar` (St. Philip), `limestone` (Christ the King) and `slate`.
No new textures or materials.

## Photos consulted
Downloaded from Wikimedia Commons to a scratch folder and viewed; none committed. All are daytime.

St. Philip (south and south-west apse end, east nave side, tower close-ups):
- 2025-06-11: [St. Philip 01](https://commons.wikimedia.org/wiki/File:St._Philip_-_Atlanta_01.jpg),
  [02](https://commons.wikimedia.org/wiki/File:St._Philip_-_Atlanta_02.jpg),
  [03](https://commons.wikimedia.org/wiki/File:St._Philip_-_Atlanta_03.jpg),
  [04](https://commons.wikimedia.org/wiki/File:St._Philip_-_Atlanta_04.jpg),
  [05](https://commons.wikimedia.org/wiki/File:St._Philip_-_Atlanta_05.jpg),
  [06](https://commons.wikimedia.org/wiki/File:St._Philip_-_Atlanta_06.jpg)
- 2013-12-11: [Buckhead GA](https://commons.wikimedia.org/wiki/File:Episcopal_Cathedral_of_Saint_Philip,_Buckhead_GA.jpg)
- 2022-10-07: [Atlanta 1](https://commons.wikimedia.org/wiki/File:Episcopal_Cathedral_of_Saint_Philip,_Atlanta_1.jpg),
  [Atlanta 3](https://commons.wikimedia.org/wiki/File:Episcopal_Cathedral_of_Saint_Philip,_Atlanta_3.jpg)

Christ the King (south front, west side along Peachtree):
- 2025-06-11: [front 01](https://commons.wikimedia.org/wiki/File:Christ_the_King_-_Atlanta_01.jpg),
  [front 04](https://commons.wikimedia.org/wiki/File:Christ_the_King_-_Atlanta_04.jpg),
  [side 05](https://commons.wikimedia.org/wiki/File:Christ_the_King_-_Atlanta_05.jpg),
  [statue 06](https://commons.wikimedia.org/wiki/File:Christ_the_King_-_Atlanta_06.jpg),
  [door 08](https://commons.wikimedia.org/wiki/File:Christ_the_King_-_Atlanta_08.jpg),
  [turret 10](https://commons.wikimedia.org/wiki/File:Christ_the_King_-_Atlanta_10.jpg)
- 2005-08-02: [west front](https://commons.wikimedia.org/wiki/File:Cathedral_Of_Christ_the_King_in_Atlanta.jpg) (Commons' title)
- 2022-10-07: [from Peachtree](https://commons.wikimedia.org/wiki/File:Cathedral_of_Christ_the_King,_Atlanta.jpg)

Plan and history: OSM ways 267773373 and 267773212; USGS NAIP Plus aerials
([USGS imagery service](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer), date not recorded);
[SAH Archipedia, St. Philip](https://sah-archipedia.org/buildings/GA-01-121-0079) (apse faces south);
[Wikipedia, Christ the King](https://en.wikipedia.org/wiki/Cathedral_of_Christ_the_King_(Atlanta))
(1937 to 1939, French Gothic, Indiana limestone). No Street View was used.

## Lighting
- **Gap:** no night exterior of either building was found: web searches (including Christmas Eve and
  Easter Vigil queries) and Flickr's text search for "... atlanta night" showed interiors and unrelated
  pictures. Flickr tag feeds showed none either. This was a short search, not proof none exists. Social
  media and review-site galleries were not searched.
- By day the photos show lanterns beside St. Philip's east door, and lamp posts and door lanterns at
  Christ the King. Whether or how they are lit at night was not seen.
- So the night render is **estimated**: a warm amber glow in part of the windows and in those lanterns.
  No floodlighting of stone or tower is modelled. Please treat night as unverified.

## Dimensions (heights from photo proportions; plan checked against an OSM and aerial overlay; all estimates)
St. Philip:
- Tower 13 × 13 m, parapet 40 m, pinnacles 44 m. No published height was found.
- Nave ridge 24 m, clerestory eave 17.5 m, aisle eave 9 m, nave and aisles 19 m wide.
- Transepts 35.6 m end to end; the church runs 47 m north and 21 m south of the tower centre.
- The overlay supports the nave end, transept width and apse end to within a few metres. The tower's
  own position inside the crossing could not be confirmed from the aerial (roofs and relief lean).

Christ the King:
- Nave 15 m wide, 48 m long, ridge 23 m, eave 17.5 m.
- Front gable 26 m, turret crosses 34 m, church floor 4.5 m above the lower door.
- Transept gables 19 m across, 12 m long.

## Frames (for a later placement)
- `PHILIP_FRAME`: origin [-24.6, 69] m east/south of the campus outline's centroid (the outline is
  the whole campus). +z south. Origin is the crossing tower.
- `CHRIST_FRAME`: origin [-4, 2] m from the church outline's centroid, +z south. **Approximate:** the
  aerial and OSM disagree by a few metres; check before placing.
- Both sit flat at y = 0. St. Philip stands on a hill and Christ the King's front steps down to the
  street, so both need terrain work.

## Simplified or left out
- St. Philip: only the church. Halls, chapel, atrium, 2004 wing, garden walls and signs are not modelled.
  Tracery is mullions and discs; the sloped caps over the aisle are short pinnacles.
- Christ the King: only the church and a simple low east range. School and other buildings are not
  modelled. The rose is seven discs, the statue a two-box figure under a canopy, no carving. The north
  end and east side had no photo and are guessed.

## Stills (`docs/log/lab-cathedrals/`, webp, 1180 × 777)
Preset views are the lab's view buttons; night is the lab's Night button (same camera as day); Low is
`&tier=low`. Custom cameras are position → target, metres, with vertical field of view.

| Still | Model | Camera |
|---|---|---|
| `philip-day`, `philip-night`, `philip-low` | st-philip | ¾ front |
| `philip-day-southwest` (compare Buckhead GA) | st-philip | (-40,5,66) → (-3,19,0), 46° |
| `philip-day-east` (compare St. Philip 02) | st-philip | (52,3,-66) → (2,15,-18), 48° |
| `king-day`, `king-night`, `king-low` | christ-the-king | ¾ front |
| `king-day-front` (compare front 01) | christ-the-king | Front |
| `king-day-west` (compare side 05) | christ-the-king | (-58,3,-22) → (0,12,2), 46° |

## Checks
`vitest run src/models src/materials`: 264 passed. `tsc --noEmit`: clean (both on the code committed
here). The last render, test and type-check run was under the perf lock (untimed); earlier short runs
were not. No perf or timed runs.

## Build log
Buckhead's two cathedrals now stand in the Model Lab. St. Philip is a tan stone cross with a 44 m
crossing tower, 430 triangles from far and 2,106 up close; Christ the King, about 300 m south, is pale
limestone with twin 34 m turrets, a rose and a double stair, at 605 and 2,233. Each is two draws. The
surprise was the arches: the first curve flattened at the crown and quietly turned both Gothic churches
Romanesque. Neither building had a night photograph we could find, so their lit windows are an estimate.
