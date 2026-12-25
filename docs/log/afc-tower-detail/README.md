# Atlanta Financial Center tower detail · Refs #1244 and #1228

Lab study only, 25 December 2026. Nothing here is on the map or in a production bake. Step 1 replaces the three flat blocks from the [first massing review](../ga400-register/README.md#atlanta-financial-center--first-massing-review) with stepped roofs. Sam approved this silhouette on 25 December. Step 2 adds the facade, bases, entrances and opening surrounds on top.

**Step 2:** [High, before and after](detail-high.jpg) · [Low, before and after](detail-low.jpg)

**Step 1:** [High, before and after](silhouette-high.jpg) · [Low, before and after](silhouette-low.jpg)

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

Both undersides are at 335.7, **estimated**. The bridge face shows about eleven glazing rows below its parapet in the Rough Draft and Wikimedia photos. A row is 1.85 m, from the eight rows between the measured shoulder and bridge roofs. The error is about one row, or 2 m. The survey has no returns from the undersides.

| Bridge | Directly below | Clearance |
|---|---|---:|
| East to North | Deck at 301.4, median of 410 B3 returns within 6 m | 34.3 m |
| East to North | No road or rail. The nearest opening edge, GA 400 38987108, is 6.5 m away in plan | n/a |
| East to South | Deck at 301.4, median of 1,755 B3 returns within 6 m | 34.3 m |
| East to South | A 4 m² corner over GA 400 197122533, under the lid, with the road at 290.9 to 291.0 | 44.7 m |

The lab lid is drawn at the assumed 303.6 floor, so the visible gap in the study is 32.1 m. The two MARTA tracks are at least 15 m away in plan.

## Step 2: what was added

| Feature | Evidence | Built | Estimated |
|---|---|---|---|
| Curtain wall | Dark square grid on mirror glass in every photo | Library `curtainGlass`, with negative strength so the mullions are darker than the glass | 1.5 m pane width. The 1.85 m row height is derived from the measured roofs |
| Facet tone | Neighbouring facets reflect bright sky or dark towers | Fixed tone per facet direction, lighter towards the top | All of it. It is not a reflection |
| Copings | Thin dark metal edge on every roof | Dark sides, pale roof, on the existing coping block | 0.55 m height |
| East and North bases | Pale concrete with two rows of recessed windows. The panel below the ridge is blank | Library `precast`, 303.4 to 310.5 | Top, scaled from the dusk photo. Bay counts and window sizes |
| Courtyard entrance | Tall lobby glass between concrete piers, a concrete beam, a glazed band, then the slope | Six bays on the South Tower's north side | Bay count, 1.8 m piers, canopy height. Courtyard ground is about 296 in the survey |
| North mouths | Pale lintel, deeper beam above, planter hedge on the edge | Beam face and hedges. The lintel is unchanged | Beam and hedge heights |
| South mouths | Open garage decks that turn the corner | Dark deck bands continued along both sides, High only | Deck spacing, from the first massing |
| Tunnel light | Amber lamp line on one wall | Lamp line and a fading amber glow inside the clipped recess, night only | Position and brightness |

The openings themselves did not move. Everything new sits on, above or behind faces that already bounded them. The glow is drawn on the existing recess back.

**Night.** The dusk photos show warm broken office bands, a brighter lobby and amber near grade. The model repeats that pattern with fixed pseudo-random runs, so individual lit windows are illustrative. The 2018 tunnel photos show amber lamps. [Atlanta News First](https://www.atlantanewsfirst.com/2023/12/12/buckheads-tunnel-darkness-begins-seeing-light/) reported in December 2023 that new tunnel lights were being tested, and I found no photo of their colour. The rail mouths stay dark except for the existing marker, because no photo shows them lit.

**Left out.** No street-level lobby on the Peachtree side is modelled, because no photo shows one clearly. The amber street pavilion in the Transwestern photo stands over the MARTA tracks at about (2236, −10390), with a flat 307.2 roof. It belongs to the station, not to this building. No tenant signs are modelled. The courtyard lawn, trees and retaining walls are site work and were not in this job.

## Estimated dimensions

- **Ridge profile.** Width 7 m is the gap in the core returns. The tip is 82.5 m above the measured 301.4 deck, which puts it at 383.9. Scaling from the measured roofs, the Transwestern photo gives about 382 and the Wikimedia photo about 385. The 378.4 eave and the level ridge line are read from photos.
- **Bridge undersides**, as above.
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

## Triangles

| | Shell | Approaches | Total | Reserve |
|---|---:|---:|---:|---:|
| First massing, both tiers | 2,380 | 1,980 | 4,360 | 6,340 |
| Step 1, silhouette, both tiers | 2,658 | 1,980 | 4,638 | 6,340 |
| Step 2, detail, High | 3,660 | 1,980 | 5,640 | 6,340 |
| Step 2, detail, Low | 3,262 | 1,980 | 5,242 | 6,340 |

Low drops the lower row of base windows, the lobby canopy lines, the garage side bands and about half of the lit office bands. The shell counts include the night-only triangles.

Draw calls and compiled program counts match the first massing in the context and north views at both tiers, day and night. There are no new textures and no new library materials. 

**Open for production: the glazing grid costs a draw.** The lab shell uses the shared library shader for the mullion grid, concrete panels and lift lines. The City's landmark batcher (`web/src/materials/landmark-batch.ts`) skips any material with a shader hook, so this shell could not join the plain vertex-colour batch. High has no free draw at its peak. Before a bake, choose one:

- Drop the shader. The stepped shape, facet tones, bases, windows and night bands stay, and the grid, panel joints and lift lines go. It then fits the plain batch.
- Keep the shader and fund one draw. City landmarks already use this shader program, so it should not add one. That needs a check in the City.

The lab does not run the City's ink pass. Check the thin pieces for black lines at 150 m before a bake: the lobby canopy bars, lamp line and hedges.

## Reproduction

Run the dev server from the [GA 400 study](../../../pipeline/prototypes/ga400/README.md) and open `?site=afc&tier=high` or `low`. The context and portal cameras are in the first massing review. The courtyard view is `roadRender(night,false,212,68,112,'court')`. Original PNGs, controls, capture scripts and the LiDAR measuring scripts are kept on the Studio under `reports/afc-tower-detail/`.
