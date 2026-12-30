# Lab: four Buckhead office towers (Refs #1228)

Model Lab only. **No City, strip or bake placement.** All four are built and have day and night stills.

Code: `web/src/models/landmarks/buckhead-offices.ts` (with its test), registered in `landmark-scene.ts`.
Branch `samsolomon/lab-towers-office`.

None of the four had a Lab model. In the opt-in strip pipeline, Resurgens already has measured massing of
its own ([resurgens.md](resurgens.md)). I found no custom handling for the other three.

## Cost

Counts from `createLandmarkScene` (`measureLandmark`). Draws are body and lit panes, plus Tower Place's strips.

| Tower | Low tris | High tris | Draws | Low bytes | High bytes |
|---|---:|---:|---:|---:|---:|
| Atlanta Plaza | 1,078 | 2,636 | 2 | 58,212 | 142,344 |
| Tower Place 100 | 592 | 1,338 | 3 (1 batched) | 31,968 | 72,252 |
| Monarch Tower | 1,094 | 2,660 | 2 | 59,076 | 195,192 |
| Resurgens Plaza | 824 | 2,628 | 2 | 44,496 | 190,104 |

Far forms are the shared 12-triangle box (one draw). The box is not turned to the tower's axis, and has no Lab view.
No new textures. All four Low forms are now under the 60,000-byte ceiling the condominium towers keep, and
the test checks it. High Monarch and Resurgens stone uses the library's `surfaces.stucco()`.

What Low gave up to get there (Monarch was 84,990 bytes, Resurgens 96,672):
- Both: the stucco grain (about 22 KB on Monarch and 25 KB on Resurgens). It is too fine to see at Low distances,
  and the wall colour is the same.
- Resurgens, about a further 27 KB: each parking level is one long opening instead of bay-by-bay openings.
- Monarch, to stay under after the northeast face was redrawn: stone windows are 4 bay-widths apart rather than
  3.2, the base has fewer lobby openings, there are no windows on the recessed floors behind the loggia, and the
  loggia has 8 piers against High's 12.

**Tower Place's green strips work in City's static batch.** They are their own mesh with a green emissive
colour and no shader hook. A test runs `batchLandmarks` on the tower at both tiers: body, warm lamps and
strips merge into one lit-wall draw, by day and by night, with nothing skipped, and the strips' glow range stays
green after the night switch and `sync()`. The Lab does not batch, so it
shows **three draws** for this tower.

**Only the unit test covers this.** The Lab has no hook that runs City's batch (its only callers are
`city/city.ts` and `terrain/model.ts`, and nothing here is placed). The test calls the real `batchLandmarks`
but renders nothing. City uses the sliced `buildLandmarkBatches` with distance levels of detail, then board
clipping; none of that was tried. The strips also take one of the 24 glow runs that a cell's lit-wall group
allows (`FACADE_GLOW_RUNS`), so a crowded cell could overflow into extra draws.

**Before any placement:** check the program count for the stucco paint, and that run limit.

## Heights

USGS 3DEP Georgia Statewide 2018 (B2 for Tower Place, B3 for the others), read with the repo's `ept_points`.
Metres above the median ground returns near each tower. "Published" is the #1228 table.

| Tower | Published | Measured (median of the returns at each level) | Model top | Ground, NAVD88 |
|---|---:|---|---:|---:|
| Atlanta Plaza | 130 | roof 126.2, plant 129.9, highest 130.6 | 130 (roof 126) | 285.8 |
| Tower Place 100 | 122 | roof 114.6, plant 121.8, highest 123.5 | 123.5 (roof 114) | 297.2 |
| Monarch Tower | 118 | main roof 109.7, crown 115.5, steps 101.8 and 88.3 | 118 | 293.5 |
| Resurgens Plaza | 108 | roof 96.7 (379.2 NAVD88), room 102.5, wings 41.4 | 103 | 282.5 |

- Monarch's last 2.5 m is a mast added to reach the published height (estimate).
- Resurgens has isolated returns up to 117.5 m. I left them out as likely aerials, not confirmed.

## Plans

- [Atlanta Plaza, way 536676279](https://www.openstreetmap.org/way/536676279): the footprint source, recorded in
  code as `ATLANTA_PLAZA_OSM`. OSM names it after its main tenant. **Match by this id, never by name:** the way
  named "Atlanta Plaza" ([268515314](https://www.openstreetmap.org/way/268515314)) is a building about 8 m tall.
  The model was already measured and drawn from 536676279.
- [Tower Place 100, way 536713883](https://www.openstreetmap.org/way/536713883)
- [Monarch Tower, way 536701525](https://www.openstreetmap.org/way/536701525)
- [Resurgens Plaza, way 536676282](https://www.openstreetmap.org/way/536676282)

Outlines are simplified. Each model is centred on the mean of its OSM outline's corners, +x east, +z south.

## Photographs (links only, nothing committed; all viewed 2026-12-30)

Capture dates of the photographs are not stated unless noted.

**Atlanta Plaza**
- Day, aerial and street: [LoopNet listing](https://www.loopnet.com/Listing/950-E-Paces-Ferry-Rd-NE-Atlanta-GA/25850648/), [building site](https://salesforcetoweratl.com/).
- Night: **gap.** I saw only a small dusk thumbnail in image search, pointing to
  [this media page](https://www.salesforce.com/news/media-collection/salesforce-tower-atlanta/).

**Tower Place 100**
- Day: [LoopNet](https://www.loopnet.com/Listing/3340-Peachtree-Rd-NE-Atlanta-GA/30345899/),
  [Cityfeet](https://www.cityfeet.com/cont/listing/3340-peachtree-rd-ne-atlanta-ga-30326/cs30345899),
  [Skyscraper Center](https://www.skyscrapercenter.com/building/tower-place-100/5363).
- Dusk and night: [Regent Partners](https://www.regentpartners.com/property/tower-place-100/) (mentions
  "signature green exterior lighting"), and thumbnails from
  [this drone post](https://www.reddit.com/r/drones/comments/vkd8r5/buckhead_atlanta_summer_nights_skyline_4k_drone/),
  [this night view](https://www.reddit.com/r/Atlanta/comments/5qlruf/night_view_from_buckhead/) and
  [this pin](https://www.pinterest.com/pin/buckhead-atlanta-ga-city-skyline-at-night--176836722844962086/).
  That the green-striped tower in them is this one is my inference. Whether the lights are on today is unverified.

**Monarch Tower**
- Day, two angles: [Highwoods](https://www.highwoods.com/find-your-space/detail/monarch-tower);
  [Skyscraper Center](https://www.skyscrapercenter.com/building/monarch-tower/5368).
- Night: **gap**, none found. The night look is an estimate.

A second pass for a view of Monarch's other face (2026-12-30) used the Highwoods gallery, the Skyscraper Center
thumbnail and Google Street View (looked at only). Every usable photo shows the same long glazed face.

**Monarch's northeast face, redrawn from the [Highwoods](https://www.highwoods.com/find-your-space/detail/monarch-tower)
gallery** (day still beside it: [`monarch-tower-day.webp`](../log/lab-towers-office/monarch-tower-day.webp), shaded,
matched by eye to the gallery's aerial view): bowed ribbon glazing across about four fifths of the length, two
floors of stone windows above it, a loggia with its cornice running nearly the whole face, and two open stone
frames at the northwest end. The photographs show the arrangement; widths, heights, the bow's depth and the
pier counts are estimates by eye.

**Resurgens Plaza**
- Day aerial: [Zeller](https://zeller.us/portfolios/resurgensplaza/).
- Dusk, two views: [investment summary, page 2](https://platform.reverecre.com/api/project-file/26a12c2d-f4ac-47ec-b8ed-383c06dc8351/Investment%20Summary_Resurgens%20Plaza.pdf#page=2).

## Lighting seen and modelled

- Atlanta Plaza: scattered warm windows and a lit lobby band (estimate).
- Tower Place: vertical green strips (as in the night views), scattered windows, lit lobby. Strip count,
  spacing and the 24 m start height are estimates.
- Monarch: scattered windows and a thin lit line on the crown (both estimates).
- Resurgens: warm orange light on the piers above the podium, under the top cornice and at the foot, scattered
  offices. Spacing and heights of the uplights are estimates.

## Estimated, not measured

Bay and floor pitch, window sizes, colours, Tower Place's saw teeth (8 per face, 1.3 m, High only) and dark
slits and notches, Monarch's glazing, loggia, end frames and base, Resurgens's parking openings, centre bays and
setback heights, the High-only window mullions, sills and podium pier strips on the stone towers, and Atlanta Plaza's five 5.4 m steps (their 4 m drop follows the survey).

Left out: Atlanta Plaza's 17 m podium and the MARTA bridge, Tower Place's plaza and low buildings, Resurgens's
arched entrance and lettered sign, and all tenant names and logos.

## Stills

In `docs/log/lab-towers-office/`, High by day and night plus a Low day/night pair for each:
`<id>-day.webp`, `<id>-night.webp`, `<id>-low.webp`, and `monarch-tower-side.webp`. All four towers use the
Lab's one shared sun. **Monarch has two day stills:**
- `monarch-tower-side.webp`, the **Side** view: the southwest face, in sun. **Lit, but not photo-matched:** I
  found no photograph of this face, so what is drawn on it is assumed.
- `monarch-tower-day.webp`, the opening view: matched by eye to the photographs, on the northeast face, and **in
  shade**. The shared sun sits south-southwest, so moving the camera cannot light that face.

Rendered at 1200 × 900, cropped to
the stage. URL `/models.html?v=<id>`, adding `&night=1` and `&q=low`.

| id | Camera: bearing, tilt, range (× height) |
|---|---|
| `atlanta-plaza` | 115°, 0.45, 2.5 |
| `tower-place-100` | 200°, 0.5, 2.4 |
| `monarch-tower` | 100°, 0.55, 2.6 |
| `resurgens-plaza` | 165°, 0.6, 2.8 |

The camera angles are matched to the photographs by eye. The Lab's night is very dark, so unlit walls barely
show. City renders were not made, because nothing is placed.

## Build log

Four more Buckhead towers moved from plain boxes to Lab models, and the laser survey did the hard part. The
2018 roof returns put Atlanta Plaza's roof at 125.5 m and showed its south end falling in steps about 4 m at a
time, a stair that the map outline draws as one diagonal. They also showed that the map way actually named
"Atlanta Plaza" is only about 8 m tall; the 32-floor tower is filed under its tenant's name. Tower Place 100
had the other surprise: by day it is an eight-sided glass prism, but night photos show green lines running up
it. All four cost 592 to 1,094 triangles on Low and 1,338 to 2,660 on High.

## Is Atlanta Plaza the same building as Salesforce Tower?

**Yes. It is one building; nothing I found distinguishes a separate Salesforce Tower.**

- **Address:** 950 East Paces Ferry Road NE (leasing listings). OSM tags the way 960.
- **OSM:** [way 536676279](https://www.openstreetmap.org/way/536676279), tagged `name=Salesforce Tower`,
  `wikipedia=en:Atlanta Plaza`, `height=130`, 32 levels. Both Lab branches use this way.
- **Footprint:** about 77 × 39 m along its own axes (long side bearing about 147°), 2,610 m².
- **Height:** the 2018 USGS 3DEP survey, main roof median 125.5 m (modelled 126, plant to 130). OSM's 130 agrees.
- **Photos matched** (viewed only): [LoopNet aerial](https://images1.loopnet.com/i2/19_Igo9c1sWQOkK999sO-Xho9OvVIgEHpIZU79n-yPE/116/950-E-Paces-Ferry-Rd-NE-Atlanta-GA-Primary-Photo-1-LargeHighDefinition.jpg),
  which shows the Salesforce sign on the tower, and [LoopNet street view](https://images1.loopnet.com/i2/BA-cm5lrU80uoe05gJ8Ea-xKLjZ4eV76owdomF_c0cM/116/950-E-Paces-Ferry-Rd-NE-Atlanta-GA-Building-Photo-27-LargeHighDefinition.jpg),
  which shows the stepped end bays beside Resurgens Plaza.
  [Listing](https://www.loopnet.com/Listing/950-E-Paces-Ferry-Rd-NE-Atlanta-GA/25850648/).
- "Atlanta Plaza" is the older name. The separate OSM way still named Atlanta Plaza (268515314) is about 8 m tall.

**Why the two models look different:** the drawing, not the building. Mine is mid-blue glass with a fine grid and a
stepped end. `lab-large-plain` draws dark banded glass, a sloped crown and a dark base
([side by side](https://github.com/samsolomon/sim-atlanta/blob/samsolomon/lab-large-plain/docs/log/lab-large-plain/salesforce-compare.webp)).
In the aerial photo the glass is much darker than mine, so theirs is closer on colour. In the street photo it
mirrors the sky and looks light.

## Left undone

- **Atlanta Plaza was modelled twice.** `lab-large-plain` also built way 536676279, as Salesforce Tower. One of
  the two should be chosen before placement.
- Monarch's southeast end has tall window strips in the photographs; the model keeps the regular stone windows.
- Monarch's southwest face has no photo reference.
- Tower Place's strips have been batched only in a unit test, never rendered through City's batch.
- The stills of Atlanta Plaza, Resurgens High and Tower Place by day are from before this round; those renders
  did not change.

## Checks

The four appear in both `/models.html` and `/?view=models`. `cd web && npx vitest run src/models` (227 tests) and `pnpm --filter web exec tsc --noEmit`. No timed job, no `test:perf`.
