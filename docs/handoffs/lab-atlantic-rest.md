# Atlantic Station deck buildings: Lab models (Refs #1370)

Branch `samsolomon/lab-atlantic-rest`, cut from `origin/main` at `f9fddb398`. Lab only: nothing is
placed in City, the strip or a bake. No PR.

## What is finished

Five Lab models, each with Low, High and a distant form. None looked plain enough to leave as a
generic shell: the arena is a metal vault and the other four have strong brick or two-tone faces.

| Model (`/models.html?v=`) | OSM way | Footprint source | Height source | Low | High | Far | Draws |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `atlantic-arena` | 1078514010 | OSM, both rows | **Estimated** (photos) | 326 | 652 | 44 | 2 (far 1) |
| `atlantic-hotel` | 884897813 | OSM, both rows | **Estimated** (photos) | 940 | 2,984 | 238 | 2 (far 1) |
| `atlantic-17th-lofts` | 269542145 | OSM, `brookwood-south` | Surveyed roof | 1,272 | 3,634 | 250 | 2 (far 1) |
| `atlantic-district-lofts` | 269542149 | OSM parts, `brookwood-south` | Surveyed roofs | 1,029 | 2,787 | 187 | 2 (far 1) |
| `atlantic-market-blocks` | 269542218, 269542223 | OSM parts, `brookwood-south` | Surveyed roofs; two porches estimated | 2,147 | 6,415 | 348 | 2 (far 1) |

Footprints are the OpenStreetMap snapshots in `pipeline/prototypes/square-board/<row>/context.json`
(© OpenStreetMap contributors); "both rows" is `midtown-upper` south of z −4100 and
`brookwood-south` north of it. Small points are dropped in places. The District Lofts tall part is
split in two at x −485 for its two wall colours. "Surveyed" covers roof heights only.

Triangles are the Lab counter, before shadows. `market-blocks` is two buildings in one model (2,147 Low for both), so it is over the guide per
model but not per building. Each far form is `<id>-far`.

No company, shop or building lettering and no logos. The arena's badge plate and sign board are blank.

## Heights and what was surveyed

Georgia B2 point cloud (`https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json`,
flown 2018; NAVD88; deck top 276.25 m), read with `pipeline/scripts/king_memorial_corridor.py`'s
`ept_points` over City x −700..−300, z −4420..−4000 (428,632 points).

- **Surveyed roofs** (the three brick models). Median returns inside the footprints: 17th Street
  Lofts 302.2; District Lofts 295.4 and 281.9; Market Street blocks 300.8–300.9 main and
  304.3–304.5 upper. These agree with `web/src/terrain/atlantic-deck.ts`, which supplies the
  per-part values used. The two 4.5 m porches on the north Market Street block are estimated.
- **Arena and hotel: every height is an estimate.** The survey saw bare ground on both sites
  (median 264.5 and 264.7 m, below the deck), so both were built after it.
  - Arena: **y = 0 is 17th Street (the deck) on the north side, not the building's base.** The
    ground on the other sides is lower. From street photos, the crest is 17 m above the street and
    the east end wall is about 0.49 as tall as it is wide (52 m), so about 26 m: the mapped height,
    measured from the low ground. The walls run from y = −9 to the 7.5 m eaves and the 17 m crest.
    The base at −9 is that estimate; the 2018 ground was −11.75, before any grading. The north
    wall runs down too, hidden behind the street. The Lab stand-in shows both levels. **Placing it
    needs the deck cut or ended along the arena's east and south sides.**
  - Hotel: 5.6 m ground floor, five floors at 3.4 m, roof 22.8 m, parapet 24 m (mapped 30 m).
    The low east wing is 6 m, its mapped part height. The 24 m is above the deck. The 2018 ground
    (264.7 m) is well below it and the south-west view shows parking openings under the building,
    so the mapped 30 m may include that base. **The model stops at the deck; no base is modelled.**

### The arena's 9 m

`docs/log/lab-atlantic-rest/arena-height.webp` is a true-scale elevation of the east end with the
deck marked. The model reads the mapped 26 m as low ground to crest: 17 m above the deck and 9 m
below it. The other reading, 26 m above the deck, would put the crest 9 m higher than modelled.
This is not a measurement. The 17 m comes from one street view and the end wall's proportion
(about 0.49 × 52 m ≈ 25.5 m) from another; the base was then set at −9 so the total is exactly
the mapped 26. Treat both numbers as good to a few metres. The 2018 ground, −11.75, predates any
grading for the arena.

Also estimated: storey lines, bay spacing, window sizes, loggia rhythm, colours, canopies, doors,
roof plant, and where District Lofts turns from pink brick to cream (x −485).

Faces seen in photos: arena north, both ends and the west part of the south side; hotel north and west; 17th
Street Lofts south and west corner; District Lofts south and east; Market Street blocks east.
Every other face repeats the same grammar and is an estimate.

## Arena end walls

Added after review, from Street View looked at in an Orca browser tab. Every size and position is
read by eye from these photos (about a metre either way; scaled from the 52 m end wall).

| End | Seen in photos, now modelled | Query (same base URL as below) | Imagery |
| --- | --- | --- | --- |
| East | Ribbed white metal over a 6.7 m dark ribbed lower wall; glazed entrance at the south corner under a flat canopy with a sign board; roll-up door; a single door; badge plate; one louvre; a globe lamp; terrace with stone planters and closed umbrellas | `33.7907721,-84.3951695&heading=270&pitch=8&fov=40` (and `heading=272&pitch=-2&fov=20`) | Dec 2025 |
| West | Ribbed white metal to the ground; two louvres. No doors, glazing, sign or badge seen | `33.7912038,-84.3970083&heading=135&pitch=0&fov=60` and `33.7904500,-84.3970000&heading=40&pitch=12&fov=75` | Mar 2025; Feb 2022 |
| South side, west part | Three small windows, added | `33.7904500,-84.3970000&heading=40&pitch=12&fov=75` | Feb 2022 |

Estimated or left out:

- The lamp over the roll-up door, and all night lighting (entrance doors, canopy soffit, the two
  east lamps). No night photo was found. The west end has no lamp that was seen, so it is dark.
- The terrace stands above the parking in the photos. The model puts its furniture at the wall's
  foot and models no drop, steps or railing.
- The foot of the west end is partly hidden by the parking entrance, so a low door there cannot be
  ruled out.
- The canopy lettering is left off; the board is blank. The badge is a blank chamfered plate.

Stills: `arena-east-day.webp`, `arena-east-night.webp` (the `Side` view), `arena-west-day.webp`,
`arena-west-night.webp` (the `Rear` view), and the retaken `arena-day.webp`, `arena-night.webp` and
`arena-height.webp`. The `Side` and `Rear` views of both arena entries now frame the two ends.
The east end is away from the Lab sun and renders much darker than in the photos.

## Long-side shimmer at grazing angles (fixed)

`arena-shimmer-before-after.webp`: same camera and crop, BEFORE (head 3b4262ce9) on the left, AFTER
on the right, High above and Low below.

- **Cause:** the rib strips were about a pixel wide or less on a surface seen edge-on, with no
  distance fade, so each rasterised as broken dashes. Removing the rib colour removed the pattern;
  turning shadows off did not. Widening the strips did not fix it.
- **Fix:** all rib geometry is gone. `surfaces.metal({ seam })` draws an upright 0.3 m seam every
  `seam` metres (2.6 m here) with the library's `sfJoint`, which antialiases and fades it out as a
  cell drops under about 7 px. Low takes the seams with the sun highlight off.
- **Shared shader change:** `materials/glsl.ts` and `materials/library.ts` (and a line in
  `docs/materials.md`). `seam` defaults to 0, which leaves the packed surface data and output as
  before, so the other `surfaces.metal()` users (`atlantic-yards.ts`, `tech-village.ts`) do not change.
- **Triangles:** Low 942 to 326, High 3,272 to 652, far 44 unchanged; two draws. High's vault went
  from 20 to 40 steps to stay above 1.8 times Low.
- The end walls now take the metal highlight too, so the lit west end is a warmer cream.
- **Checked:** seven camera positions at each tier in the Model Lab (the `Rear` view, then horizontal
  drags): four with the long side at or near grazing, one with it head-on and two with the west end
  nearly head-on. None has an end wall edge-on. No City or phone check: the arena is not placed.
- The dark lower wall on the east end takes the seams without the highlight.

## Photos

Street View was looked at only; nothing from it is committed. Each link is
`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=` plus the query shown.

| Subject | Query | Imagery |
| --- | --- | --- |
| Hotel, north | `33.7912668,-84.3984144&heading=180&pitch=18&fov=100` | Mar 2025 |
| Hotel, west | `33.7906822,-84.3987389&heading=90&pitch=20&fov=100` | Dec 2025 |
| Hotel, south-west | `33.7902146,-84.3984144&heading=0&pitch=20&fov=100` | Dec 2025 |
| Arena, north | `33.7912668,-84.3964025&heading=180&pitch=12&fov=100` | Mar 2025 |
| Arena, north and end | `33.7912218,-84.3958184&heading=215&pitch=12&fov=100` | Dec 2025 |
| Arena, from 17th | `33.7907721,-84.3956021&heading=270&pitch=10&fov=100` | Dec 2025 |
| Arena, east end | `33.7907721,-84.3951695&heading=270&pitch=8&fov=90` | Dec 2025 |
| 17th Street Lofts, south | `33.7916715,-84.3956237&heading=0&pitch=22&fov=100` | Mar 2025 |
| 17th Street Lofts, corner | `33.7917164,-84.3962511&heading=45&pitch=20&fov=100` | Mar 2025 |
| District Lofts, south | `33.7916715,-84.3969001&heading=0&pitch=18&fov=100` | Dec 2025 |
| District Lofts, east | `33.7915815,-84.3965972&heading=340&pitch=18&fov=100` and `33.7916265,-84.3961970&heading=290&pitch=18&fov=100` | Mar 2025 |
| Market Street, south block | `33.7926607,-84.3950397&heading=270&pitch=22&fov=100` | Dec 2025 |
| Market Street, north block | `33.7931643,-84.3950397&heading=270&pitch=22&fov=100` | Dec 2025 |

Other pages, viewed 30 December 2026:

- [Urbanize Atlanta, 9 August 2021](https://atlanta.urbanize.city/post/overtime-elite-basketball-sports-facility-atlantic-station):
  the arena's end wall going up, which fits its absence from the 2018 survey.
- [Bisnow, 4 December 2026](https://www.bisnow.com/news/atlanta/commercial-real-estate/atlanta-dream-gets-practice-home-at-atlantic-station):
  the arena's end wall and dark base (a Google Maps image). Its "erected in 2015" does not fit
  the 2021 article or the survey.

### Night: district-level only

No night photo found singles out any of these five buildings.
[Bing image results for the district at night](https://www.bing.com/images/search?q=Atlantic+Station+Atlanta+17th+Street+at+night)
(thumbnails) show brick blocks under warm street lamps with lit shopfronts and scattered upper
windows. [Wikimedia Commons, Atlantic Station](https://commons.wikimedia.org/wiki/Category:Atlantic_Station)
has night views of the office towers, not of these. So all night lighting is estimated:

- Lofts and Market Street: about three shopfronts in four lit, about one upper window in four.
- Hotel: about seven ground windows in ten, about one room in four, a canopy soffit, slim wall
  lamps.
- Arena: lit doors and canopy soffits on 17th Street and small wall lamps. The vault is dark;
  it may well be lit in reality.

The models have no street lamp wash, so they read darker than the district photos.

## Stills

`docs/log/lab-atlantic-rest/`, 1500×900 viewport clipped to the canvas, the `¾ front` view (camera
`pos`/`target` in `web/src/models/landmark-scene.ts`), High. Night adds `&night=1`.

| Model | Day | Night | URL |
| --- | --- | --- | --- |
| Arena | `arena-day.webp` | `arena-night.webp` | `/models.html?v=atlantic-arena` |
| Hotel | `hotel-day.webp` | `hotel-night.webp` | `/models.html?v=atlantic-hotel` |
| 17th Street Lofts | `17th-day.webp` | `17th-night.webp` | `/models.html?v=atlantic-17th-lofts` |
| District Lofts | `district-day.webp` | `district-night.webp` | `/models.html?v=atlantic-district-lofts` |
| Market Street | `market-day.webp` | `market-night.webp` | `/models.html?v=atlantic-market-blocks` |

## Merged branch

`samsolomon/lab-yards-combined` at `c70fbaeaa` is merged in (`693e94c74`). The only conflict was
the registry in `web/src/models/landmark-scene.ts`; both sides' entries and imports are kept, and
there is one `createYardsGarage`. The Yards models are described in their own handoffs.

## Checks

- After the merge and the arena ends, `vitest run src/models`: 277 passed in 23 files. The test's
  own Low ceiling for the arena is now 1,000 (it is 326).
- On this branch's two Atlantic test files before the merge: 59 passed.
  The closed-walls test was run against the earlier gap (walls under 5 m dropped from the far
  forms) and failed 3 cases, as it should.
- `tsc --noEmit`: clean.
- Not run: the full suite, `test:perf`, any City render.

## Before placing any of these

- They are not matched to City light; the Lab leaves shaded faces darker than the photos.
- The arena's side lamps are small enough that some ink dark at a grazing angle. The frames from
  before the seam fix show the same.
- `arena-height.webp` predates the seam fix: same outline and heights, drawn with the old rib strips.
- The hotel has no base below the deck (see above).
- The loggia and window rhythm is regular, not surveyed bay by bay.
- The hotel straddles the row seam at z −4100.
- The Market Street far form leaves out the two 4.5 m porches.

## Build log

Atlantic Station's deck had five buildings still drawing as plain blocks. The Georgia point cloud
settled three of them: its 2018 flight gives the lofts and Market Street roofs to the decimetre.
It also showed why the other two had no roof, because it saw only bare ground where the arena and
the hotel now stand. The arena looked far shorter than its mapped 26 m from the pavement, about
17. Both were right: the street is a deck, and the east end of the building runs 9 m further down.
The arena is a metal vault, and its standing ribs turned into ink speckles
until they became flush stripes of a darker grey. Those stripes still
shimmered at a grazing angle, so they are now seams in the metal material that fade out by pixel
footprint. Five models cost 5,714 triangles at Low and
16,472 at High, two draws each, with distant forms of 44 to 348.
