# Atlantic Station deck buildings: Lab models (Refs #1370)

Branch `samsolomon/lab-atlantic-rest`, cut from `origin/main` at `f9fddb398`. Lab only: nothing is
placed in City, the strip or a bake. No PR.

## What is finished

Five Lab models, each with Low, High and a distant form. None looked plain enough to leave as a
generic shell: the arena is a metal vault and the other four have strong brick or two-tone faces.

| Model (`/models.html?v=`) | OSM way | Low | High | Far | Draws |
| --- | --- | --- | --- | --- | --- |
| `atlantic-arena` | 1078514010 | 784 | 2,868 | 42 | 2 (far 1) |
| `atlantic-hotel` | 884897813 | 940 | 2,984 | 238 | 2 (far 1) |
| `atlantic-17th-lofts` | 269542145 | 1,596 | 3,634 | 250 | 2 (far 1) |
| `atlantic-district-lofts` | 269542149 | 1,243 | 2,787 | 158 | 2 (far 1) |
| `atlantic-market-blocks` | 269542218 + 269542223 | 2,147 | 6,415 | 348 | 2 (far 1) |

Triangles are the Lab counter, before shadows. `17th-lofts` Low is over the 1,500 guide by 96.
`market-blocks` is two buildings in one model (2,147 Low for both), so it is over the guide per
model but not per building. Each far form is `<id>-far`.

No company, shop or building lettering and no logos. The arena's badge plate is blank.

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
  - Arena: side walls 7.5 m, crest 17 m, by eye from the street views below. The map's 26 m is
    far too tall against the trees, doors and lamps beside it.
  - Hotel: 5.6 m ground floor, five floors at 3.4 m, roof 22.8 m, parapet 24 m (mapped 30 m).
    The low east wing is 6 m, its mapped part height.

Also estimated: storey lines, bay spacing, window sizes, loggia rhythm, colours, canopies, doors,
roof plant, and where District Lofts turns from pink brick to cream (x −485).

Photographed faces only: arena north, east and part of the sides; hotel north and west; 17th
Street Lofts south and west corner; District Lofts south and east; Market Street blocks east.
Every other face repeats the same grammar and is an estimate.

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

## Checks

- `vitest` on `atlantic-rest.test.ts` and `landmark-scene.test.ts`: 57 passed.
  The closed-walls test was run against the earlier gap (walls under 5 m dropped from the far
  forms) and failed 3 cases, as it should.
- `tsc --noEmit`: clean.
- Not run: the full suite, `test:perf`, any City render.

## Before placing any of these

- They are not matched to City light; the Lab leaves shaded faces darker than the photos.
- The arena roof ribs can speckle faintly at a grazing angle (`Side` view).
- The loggia and window rhythm is regular, not surveyed bay by bay.
- The hotel straddles the row seam at z −4100.
- The Market Street far form leaves out the two porches.
- `landmark-scene.ts` is also edited by `samsolomon/lab-yards-garage`; expect a merge conflict in
  the registry.

## Build log

Atlantic Station's deck had five buildings still drawing as plain blocks. The Georgia point cloud
settled three of them: its 2018 flight gives the lofts and Market Street roofs to the decimetre.
It also showed why the other two had no roof, because it saw only bare ground where the arena and
the hotel now stand. Their heights come from street photos, which put the arena's crest near 17 m
where the map says 26. The arena is a metal vault, and its standing ribs turned into ink speckles
until they became flush stripes of a darker grey. Five models cost 6,710 triangles at Low and
18,688 at High, two draws each, with distant forms of 42 to 348.
