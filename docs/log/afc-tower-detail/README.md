# Atlanta Financial Center tower detail · Refs #1244 and #1228

Lab study only, 25 December 2026. Nothing here is on the map or in a production bake. Step 1 replaces the three flat blocks from the [first massing review](../ga400-register/README.md#atlanta-financial-center--first-massing-review) with stepped roofs. Sam approved this silhouette on 25 December. Step 2 adds the facade, bases, entrances and opening surrounds on top.

**Detail against the first massing:** [High](detail-high.jpg) · [Low](detail-low.jpg)

**Ground contact and night panes, before and after:** [High and Low](ground-night.jpg)

**Grid against batch:** [High and Low, day and night](fallback.jpg)

**Near view, grid on High and batch on Low:** [day and night](proposed.jpg)

## What contradicted the first massing

Heights are NAVD88 metres. Roofs are medians of [USGS 3DEP B3](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B3_2018/ept.json) returns (2018), read from the two cached windows centred at (2240, −10240) and (2240, −10400).

| Part | First massing | Measured or seen | Returns | Built |
|---|---:|---|---:|---:|
| East Tower core roof | 386.1 | 376.8 north of the ridge, 375.8 south | 1,009 and 698 | 376.8 |
| East Tower end shoulders | 386.1 | 370.8 both ends | 461 and 433 | 370.8 |
| East Tower glass ridge | none | No returns in a strip about 7 m wide across the core. Photos show a pointed glass ridge there | 0 | tip 383.9, **estimated** |
| North Tower main roof | 354.6 | 347.8 | 3,402 | 347.8 |
| North Tower penthouse | none | 353.5, with small parts to 356.2 | 1,047 | 353.5 |
| South Tower main roof | 354.6 | 347.9 | 4,300 | 347.8 |
| South Tower penthouse | none | 353.7, with small parts to 356.2 | 1,134 | 353.5 |
| Bridge, East to North | none | roof 355.1 | 422 | 355.0 |
| Bridge, East to South | none | roof 354.9 | 736 | 355.0 |
| East Tower low lobes | none | 347.6, slightly outside the OSM ring | 97 west, 246 north | 347.6 |
| South Tower north atrium | 354.6 | sloped glass, about 310 at the outer edge rising to 317.5 at the tower wall, 10 m deep | 222 | 310.2 to 317.5 |

The approved 82.5 m and 51 m tops (386.1 and 354.6) stay as maximums. Nothing built exceeds them. The bridge roofs belong to the East Tower. The penthouse parts above 354.6 are left out. A 0.55 m coping sits on every flat roof, as before; its height is estimated.

The openings, lid, exclusion volumes and channel axes are unchanged. No photo contradicts an opening width or top. The channel sweep still gives 0.544 and 0.556 m under cover, 0.908 / 0.710 and 0.816 / 0.644 m at the mouths, and 1.287 and 1.365 m for the highway envelopes.

## Bridge clearances

Both undersides are at 335.7, **estimated**. The bridge face shows about eleven glazing rows below its parapet in the Rough Draft and Wikimedia photos. A row is taken as 1.85 m, also **estimated**: about eight and a half rows fit the 15.8 m between the measured shoulder roof (370.8) and bridge roof (355.0). Counting exactly eight would make a row 1.98 m and put the undersides near 334. The error is about one row, or 2 m. The survey has no returns from the undersides.

| Bridge | Directly below | Clearance, **estimated**, ±2 m |
|---|---|---:|
| East to North | Deck at 301.4, median of 410 B3 returns within 6 m | about 34 m |
| East to North | No road or rail. The nearest opening edge, GA 400 38987108, is 6.5 m away in plan | n/a |
| East to South | Deck at 301.4, median of 1,755 B3 returns within 6 m | about 34 m |
| East to South | A 4 m² corner over GA 400 197122533, under the lid, with the road at 290.9 to 291.0 | about 45 m |

The lab lid is drawn at the assumed 303.6 floor, so the visible gap in the study is about 32 m, with the same estimated underside. The two MARTA tracks are at least 15 m away in plan.

## Step 2: what was added

| Feature | Evidence | Built | Estimated |
|---|---|---|---|
| Curtain wall | Dark square grid on mirror glass in every photo | Library `curtainGlass`, with negative strength so the mullions are darker than the glass | 1.5 m pane width. 1.85 m row height, from a photo count between two measured roofs |
| Facet tone | Neighbouring facets reflect bright sky or dark towers | Fixed tone per facet direction, lighter towards the top | All of it. It is not a reflection |
| Copings | Thin dark metal edge on every roof | Dark sides, pale roof, on the existing coping block | 0.55 m height |
| East and North bases | Pale concrete with two rows of recessed windows. The panel below the ridge is blank | Library `precast`, 303.4 to 310.5 | Top, scaled from the dusk photo. Bay counts and window sizes |
| Courtyard entrance | Tall lobby glass between concrete piers, a concrete beam, a glazed band, then the slope | Six bays on the South Tower's north side | Bay count, 1.8 m piers, canopy height. Courtyard ground is 295.9 to 296.3 in the survey |
| North mouths | Pale lintel, deeper beam above, planter hedge on the edge | Beam face and hedges. The hedges wear the lawn paint and turn with the season and snow in City. The lintel is unchanged | Beam and hedge heights |
| South mouths | Open garage decks that turn the corner | Dark deck bands continued along both sides, High only | Deck spacing, from the first massing |
| Tunnel light | Amber lamp line on one wall | Lamp line and a fading amber glow inside the clipped recess, night only | Position and brightness |

The openings themselves did not move. Everything new sits on, above or behind faces that already bounded them. The glow is drawn on the existing recess back.

**Night.** The dusk photos show warm broken office bands, a brighter lobby and amber near grade. The model repeats that pattern with fixed pseudo-random runs, so individual lit windows are illustrative. The 2018 tunnel photos show amber lamps. [Atlanta News First](https://www.atlantanewsfirst.com/2023/12/12/buckheads-tunnel-darkness-begins-seeing-light/) reported in December 2023 that new tunnel lights were being tested, and I found no photo of their colour. The rail mouths stay dark except for the existing marker, because no photo shows them lit.

**Left out.** No street-level lobby on the Peachtree side is modelled, because no photo shows one clearly. The amber street pavilion in the Transwestern photo stands over the MARTA tracks at about (2236, −10390), with a flat 307.2 roof. It belongs to the station, not to this building. No tenant signs are modelled. The courtyard lawn, trees and retaining walls are site work and were not in this job.

## Estimated dimensions

- **Ridge profile.** Width 7 m is the gap in the core returns. The tip is 82.5 m above the measured 301.4 deck, which puts it at 383.9. Scaling from the measured roofs, the Transwestern photo gives about 382 and the Wikimedia photo about 385. The 378.4 eave and the level ridge line are read from photos.
- **Bridge undersides**, as above.
- **Gap under the East to South bridge.** The sky seen there is real open air. Its width is estimated, because the outlines are good to about 1 m.
- **Outlines** of the lobes, bridges and penthouses are fitted by eye to the returns, to about 1 m. The returns sit 1 to 3 m off the OSM rings in places. The rings were kept.
- **Lobe east**, a 4 × 7 m block, has 77 returns and is not clear in any photo.

## Sources

Photos are linked and never committed.

| Source | Angle | Light | What it showed |
|---|---|---|---|
| [Transwestern photo, Business Journals](https://media.bizj.us/view/img/10301026/atlanta-financial-center-transwestern%2A1200xx3844-2170-0-280.jpg) | Street level from Peachtree Road, looking east | Dusk. Warm broken office bands, amber at the street pavilion and lamps | Ridge, core, shoulders, lobes, both bridges |
| [Rough Draft Atlanta, 2018, towers](https://i0.wp.com/roughdraftatlanta.com/wp-content/uploads/2018/09/atlanta-financial-center.jpg) | Peachtree side, looking up | Day, partly cloudy | Glazing grid, dark copings, open air under both bridges, concrete base |
| [Rough Draft Atlanta, 2018, tunnel](https://i0.wp.com/roughdraftatlanta.com/wp-content/uploads/2018/09/tunnel.jpg) | North portal from GA 400 southbound | Day. One amber lamp line on the left wall inside | Concrete lintel and planter over the opening, base, bridge underside |
| [Rough Draft Atlanta, 2018, fans](https://i0.wp.com/roughdraftatlanta.com/wp-content/uploads/2018/09/exhaust-fans.jpg) | Inside the southbound tunnel | Amber lamps | Deep roof beams, ribbed walls, lamp line |
| [400S Buckhead Underpass, Wikimedia Commons](https://upload.wikimedia.org/wikipedia/commons/4/4e/400S_Buckhead_Underpass.JPG) | From the north on GA 400 | Day, overcast | Ridge running back over the core, steps, bridge |
| [REBusinessOnline](https://rebusinessonline.com/wp-content/uploads/2025/07/Atlanta-Financial-Center_Buckhead.jpg) | Peachtree side, straight on | Day | Symmetry of the steps, lobes and bridges |
| [Jim Duckworth, 2010](https://atlantaphotos.com/pub/media/catalog/product/cache/64d562ec91fada5fdc7268d2d12ac1d2/j/d/jd_buckheadskylinenorthmartastation.jpg) | From the north over the MARTA station | Low sun | Ridge and steps, dark mouths |
| [Perkins+Will courtyard](https://perkinswill.com/project/atlanta-financial-center/) | Courtyard, looking to the East and South Towers | Dusk. White lobby light, warm office bands, amber tree lights | South Tower atrium slope and colonnade, East Tower concrete base |
| [Google Street View](https://www.google.com/maps/@33.8451604,-84.3656442,3a,80y,325h,102t) | South portal from GA 400 | Day | Garage over the mouth, pale bands with dark gaps |
| [Newmark, APEX Atlanta](https://www.nmrk.com/insights/press-releases/newmark-announces-launch-of-apex-atlanta-a-rebranded-class-a-office-campus-in-atlantas-buckhead-submarket) | Peachtree side | Dusk rendering | A proposed renovation. **Not used**: it is not built |

I found no reliable full-night photo of the towers or a close night view of either portal. The dusk photos are the best evidence, so the night treatment is estimated.

## Ground contact

- **Courtyard.** The drawn ground stood about 2.5 m above the foot of the west lobby glass. A `GroundYield` now holds the court at the surveyed 296 m for 3 m in front of the glass, then eases back to the existing ground over another 3 m. A closed concrete retaining wall covers the step at the west end, and that bay is solid. The ground behind the wall falls from 299.6 to 298.0, so its top slopes from 300.1 to 298.5 and stays 0.3 to 0.6 m above it. The last bay needs no yield, because the ground there is already at court level.
- **North Tower.** The ground along the base reaches 301.8 and the lowest window sill is at 304.5, so no glass ran into it. The ragged line was plain concrete meeting the slope. A plinth in four level courses now covers it. The course heights are estimated. The grass still meets the plinth in an uneven line, on concrete only.
- **Check.** The road study runs these on both terrain tiers, and each one fails without its fix:
  - Every lobby and base window sill is above the drawn ground.
  - The court is level at 296 m up to all its edges. This fails if the ground yield is removed.
  - The court's front and east edges meet the ground without a step above 5 cm. This one checks only the easing: untouched ground is already continuous, so it would pass with no yield at all.
  - The step along the whole west edge stands inside the retaining wall and below its top.
  - The wall is solid from its upper side, and its foot is below ground along its full length.
- `pnpm audit:ground` runs only against the City, so it has not covered this building.

**The atrium glass.** It has no floor of its own. Its three outer walls stand on the tower base, which runs down past the drawn ground. A test follows all three walls from the ground to the glass on both terrain tiers.

## Night panes

**In City (29 December 2026)** the glass also carries the strip buildings' office windows after dark. See [the City handoff](../../handoffs/financial-center-city.md). The lab is unchanged.

Each lit group is one glazing row on a 3.7 m floor: 1.55 m of light in a 1.85 m row. The earlier panes were 3.34 m tall. That was one floor, but it filled two rows of the grid, so it read as two. Treating one row as window and one as spandrel is estimated.

| Panes wide | High grid | High batch | Low batch |
|---|---:|---:|---:|
| 1 | 46 | 39 | 22 |
| 2 | 98 | 73 | 38 |
| 3 | 97 | 104 | 34 |
| 4 | 88 | 0 | 24 |

A pane is 1.5 m wide, so groups of two to four are 2.7 to 5.7 m of light. Groups in the batch finish stay between the modelled mullions, which are three panes apart on High. The five warm tones are unchanged. Which panes are lit is illustrative.

**Unlit panes match the wall.** In the batch finish a pane stays in the wall draw by day, so it now takes the exact colour of the wall behind it, with the same normal and material. Only its light changes. A test compares every pane with its wall at both tiers. In the grid finish the panes are hidden until dark, then switch on together. It must reach all six tall panes over the court entrance, which stand on the atrium glass, and only the eight ends of the marker lamps may stand clear of a wall.

## Two finishes

| | `finish=grid` | `finish=batch` |
|---|---|---|
| Glazing grid | Library shader, every 1.5 m pane and 1.85 m row | Modelled lines every 4.5 m (High) or 6 m (Low), and every second floor, 7.4 m |
| Concrete panel joints and lift lines | Yes | Dropped |
| City landmark batch | Cannot join: the batcher skips shader-hooked materials | Joins |
| Extra landmark draws, counted with the City's own batcher | One by day, two after dark. One more when shadows refresh, not counted in the test | None beside a neighbour it can join |

The batch form costs nothing only if it shares a 500 m cell with another landmark of the same material class. Alone in its cell it is one draw.

**Decided for placement: batch is the base form on both tiers. On High the grid replaces it only near the towers.** The rule below is for the placement job. None of it is built.

### Placement rule

| | Show the grid | Go back to batch |
|---|---|---|
| Tier | High only | Always on Low |
| Camera to the complex's bounding box | 1,500 m or less | More than 1,800 m |
| Ground point the camera looks at, to the same box | 1,200 m or less | More than 1,500 m |
| Strip selection, held plus pending | Leaves room for 3 more draws under 220 | Over 220 with the grid counted |
| `near/r16` in the strip ledger | Neither held nor pending | Held or pending |

All conditions must hold to show the grid. Any one is enough to drop it. The distances are estimates to tune in the City:

- **Why these distances.** The library starts fading a 1.5 m pane at about 7 pixels, near 1 km on a 1,800-pixel-high High view, and loses it at 2 pixels, near 3.5 km. At 1,500 m the grid is already partly faded, which softens the swap.
- **Why it stays clear of the peak.** Selection was 98 to 104 draws at every replay stop within 3.2 km of the towers, and first rose above that at 3.8 km. The replay did not vary the orbit distance there, so the draw and `near/r16` conditions are the real guard. The distances only keep it from being tested often.
- **What it reserves.** Three draws: the grid, its lit panes after dark, and a shadow refresh. Take all three before the swap, even by day.
- **Dropping it.** If R16 asks for room, the grid gives up its draws first. R16 never waits for it.

**The swap.** Exactly one form draws in any frame, in both the colour and shadow passes.

1. Build and upload the grid hidden, with its ledger ticket granted. The batch form keeps drawing.
2. In one frame, before drawing, hide the batch form and show the grid. Mark the shadow map dirty.
3. Going back is the same in reverse. Release the grid's ticket and memory only after a batch frame has drawn.
4. If the grid fails to load, or its ticket is refused, stay on batch.

The landmark batcher merges the towers into one mesh with their neighbours, so it cannot hide them alone today. Placement must either give the towers their own batch draw or teach the batcher to skip their range. Leaving the merged copy under the grid would draw both.

**Checks to pass, at 14:00 and 22:00 and in between at dusk:**

- Move the camera from 2,000 m to 1,300 m and back, and count forms every frame. Exactly one is visible in each pass, never zero or two.
- Hold and jitter the camera between 1,500 and 1,800 m for 10 seconds. The form does not change.
- Compare the frame before and after each swap at a fixed camera. The outline must match exactly. Only the facade may change, with no sky or ground showing through.
- Repeat the outline check at night. The lit pattern will jump, because High grid lights different groups from High batch. Make them share one pattern first, or accept the jump on a still.
- Run the R16 replay with the towers placed. Selection stays at or under 220, no R16 request is refused because of the grid, and High programs do not rise.

**Programs: the grid should add none.** Its material settings and shader key match the City's painted landmarks (`…|surfaces-high`), and its lit panes use a plain vertex-colour material. Both keys are already in the program list from a High City run on 24 December. High reads 96 of 100 on the replay route. The placed towers have not been run in the City, so the count still needs checking.

### What one more High draw costs

All figures are from the offline Buckhead study with no stations, rail or landmarks placed yet.

| | Measured | Limit | Spare | Source |
|---|---:|---:|---:|---|
| High selection draws, peak reservation | 220 | 220 | **0** | [savings replay](../i285-tile-savings/README.md), limit in `web/scripts/tiles/strip.mjs:124` |
| High selection draws, settled beside the towers | 104 | 220 | 116 | Route trace, stop (2200, −10500) |
| High scene draws, worst stop | 401 | 475 | 74 | Same replay, `high` in `web/src/core/perf-budget.json` |
| High programs | 96 | 100 | 4 | Same |
| Low selection draws, peak reservation | 218 | 220 | 2 | Same replay |
| Low scene draws, worst stop | 325 | 435 | 110 | Same, `low` in `perf-budget.json` |

`web/scripts/tiles/admission.mjs` allows High 380 selection draws, but the strip lowers it to 220. The scene limits were set for the default view, and Buckhead has no entry of its own. The 401 is a daytime figure at (1250, −4900), over 5 km from the towers.

So the grid does not fit High everywhere. Its peak comes while tiles load around the R16 boundary, 4 to 5 km south of the towers. Beside the towers there is room, which is what the placement rule uses.

### Can an existing shared material carry the grid?

Not today, without a draw, a new program or a different look:

- **Material library** (`web/src/materials/paint.ts`). This is the grid shown here. City landmarks already use the same double-sided shader, so it adds no new shader key, but each painted landmark draws alone. `excluded()` in `landmark-batch.ts` returns `hooked` for it.
- **Landmark batch.** By day it uses plain vertex colour. At night it uses the shared facade shader with its window patterns switched off (`plain: true`).
- **Facade shader** (`web/src/materials/facade.ts`). Style 2 is a 1.5 by 3.8 m curtain wall drawn with the generic buildings. It replaces the wall colour with its own glass and picks its own lit windows, so the facet tones and this night pattern would go.
- **Modelled lines.** The full 1.5 by 1.85 m grid would total 8,207 triangles on High, 1,867 over the reserve.

## Triangles

| | Shell | Approaches | Total | Reserve | Geometry bytes |
|---|---:|---:|---:|---:|---:|
| First massing, both tiers | 2,380 | 1,980 | 4,360 | 6,340 | |
| Silhouette, both tiers | 2,658 | 1,980 | 4,638 | 6,340 | |
| **Grid, High (near the towers)** | 3,743 | 1,980 | **5,723** | 6,340 | 734,076 |
| Grid, Low | 3,193 | 1,980 | 5,173 | 6,340 | 671,700 |
| **Batch, High (base)** | 4,287 | 1,980 | 6,267 | 6,340 | 676,836 |
| **Batch, Low (base)** | 3,843 | 1,980 | **5,823** | 6,340 | 628,884 |

Only one form draws at a time. The grid leaves 617 triangles on High, and batch leaves 73 on High and 517 on Low. Each form alone fits the 760,800 bytes the savings replay charges for the complex. Near the towers High holds both, 1,410,912 bytes, so the grid needs its own ticket. The bytes are one copy of the arrays.

Low drops the lower row of base windows, the lobby canopy lines, the garage side bands and about half of the lit panes. The shell counts include the lit panes. The court yield re-cuts the terrain and is not counted here. There are no new textures or library materials.

The lab uses a small shadow bias for both finishes, because the City's double-sided landmark material showed shadow stripes on the roofs in the lab's light. Check the roofs in the City before a bake.

The lab does not run the City's ink pass. Check the thin pieces for black lines at 150 m before a bake: the lobby canopy bars, lamp line and hedges.

## Reproduction

Run the dev server from the [GA 400 study](../../../pipeline/prototypes/ga400/README.md) and open `?site=afc&tier=high` or `low`. Add `&finish=batch` for the fallback; the default is `finish=grid`. The context and portal cameras are in the first massing review. The courtyard view is `roadRender(night,false,212,68,112,'court')`. Original PNGs, controls, capture scripts and the LiDAR measuring scripts are kept on the Studio under `reports/afc-tower-detail/`.
