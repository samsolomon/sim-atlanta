# Terminus

Refs #1228. The Terminus builder owns this lab study. Open `/models.html?v=terminus` or `/?view=models&model=terminus`. Add `&night=1` for full night and `&tier=low` to preview the lower-detail mesh. The views use the Model Lab’s ink and grade. City placement awaits the strip packet format.

## Terminus 100 curtain wall

The Low-tier sheets put the same camera on the original Model Lab wall and the fin revision at daylight and full night. The camera targets (5.5, 73, 92) in the tower frame. At 540 and 1,600 m, the direction from that target is the normalized vector (1, −0.10, 0.075) with a 26° vertical field of view. At 150 m it is (1, −0.34, 0.075) normalized with a 64° field of view. The captures use a 760 × 640 px viewport with ink enabled.

| Matched Model Lab sheet | Daylight photo | Night photo |
| --- | --- | --- |
| [540 m, main comparison](../log/terminus-fins/01-540m.webp) | [CBB Terminus 001](https://cbbld.com/wp-content/uploads/2018/12/Terminus_001_small.jpg) | [CBB Terminus 007 at blue hour](https://cbbld.com/wp-content/uploads/2018/12/Terminus_007_small.jpg) |
| [150 m, fin and lobby detail](../log/terminus-fins/02-150m.webp) | [Peachtree Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.84409,-84.37162&heading=39&pitch=13) | [CBB Terminus 007 at blue hour](https://cbbld.com/wp-content/uploads/2018/12/Terminus_007_small.jpg) |
| [1,600 m, district scale](../log/terminus-fins/03-1600m.webp) | [CBB Terminus 001](https://cbbld.com/wp-content/uploads/2018/12/Terminus_001_small.jpg) | [SeeIt360 skyline at full night, opposite angle](https://www.seeit360.com/high-resolution-photography/buckhead-skyline-night) |

[High-tier comparison at 150 m](../log/terminus-fins/04-high-150m.webp) uses the same camera as the Low sheet and includes an enlarged daylight crop of the 68 m join. Across a 16° orbit sampled at 13 angles each at 150 and 540 m, the front-facing fins held as continuous pale lines in daylight. Along the narrow return, individual edges stepped across pixels as it came into view. At full night, the fins receded into the dark glazing while the one-storey lights and diagonal held their shape. The existing mechanical screen's fine frit showed pixel stipple at 540 m.

I counted **15 broad pale fins** across the unobstructed upright face in CBB Terminus 001, excluding corner trim and the fine mullions between them. The lab uses **15 per face on both tiers**, extrapolating the count onto all four faces. Street View shows the pronounced verticals above the storefronts. JAMCo's angle shows warm light in the lobby and projecting entrance, the lantern and the inset shoulder, with scattered office lights. CBB's near-matching blue-hour angle shows that same warm shoulder and diagonal against dark blue glazing. The full-night skyline confirms the warm crown and scattered rooms, but I found no full-night exterior from the near-square CBB angle. [JAMCo corner photograph](https://jamco-inc.com/wp-content/uploads/2023/07/Terminus-100.jpg)

| Curtain-wall dimension | Basis |
| --- | --- |
| 49.0 × 48.6 m outside plan | Measured from the mapped outline in the lab's street frame. |
| 15 fins on the CBB face | Counted in daylight. Same count estimated for the other faces. |
| 3.04–3.06 m bay pitch and about 1.9 m clear glass | Model dimensions derived from the mapped span and photo count, with estimated fin width. |
| 1.15 m fin face and 0.02 m projection ahead of glass | Model estimates. The photo gives roughly 0.8–1.2 m from the wider bands near the middle of the face. |
| 0.65 m fin start, 8 m lobby top, 4 m office floor | Model estimates from the storefront and paired floor bands. |
| 68 m diagonal toe and 1.45 m trim | Photo estimates, using the survey and ratios below. |
| 117.3 m inset roof and 147.9 m crest | Measured point-cloud return clusters relative to the 309.7 m sidewalk datum. |

The glass spans two floors on High and up to four on Low, with slight colour variation between spans. Each lit office occupies one floor on either tier. The inset's horizontal bands keep their original geometry and colours. Short orbit sequences at each of the three distances checked both lighting states. A 0.90 m prototype pulsed at 1,600 m in daylight. At 1.15 m, the sampled wall patch varied by about two levels on an 8-bit scale over six frames. The far fins are close to one pixel wide and individual edges still move between pixels. Check the pale fins again under City daylight after placement, where the sun and ambient light differ from the lab.

## Matched stills

[Peachtree and Piedmont, the three towers](../log/terminus/01.webp) · [10 Terminus Place and garage, 150 m orbit](../log/terminus/03.webp). The before column is a height-matched massing study.

| Photograph | Matching Model Lab angle |
| --- | --- |
| [CBB daylight, Terminus 001](https://cbbld.com/wp-content/uploads/2018/12/Terminus_001_small.jpg) | [Peachtree frontage, daylight](../log/terminus/02.webp) |
| [CBB twilight crown, Terminus 007](https://cbbld.com/wp-content/uploads/2018/12/Terminus_007_small.jpg) | [Same frontage, full night](../log/terminus/02.webp) |

The standalone **Front** preset views the east wing nearly square-on. Its camera and lens stay fixed from daylight to full night. The dusk photograph is a tighter crop. The photographs show the glass box in front of the leaning screen, with a roof and a bright band immediately below it. From the street the other upright panes read as blue glass with occasional room lights. The model lights the sloped screen and broad diagonal trim, gives the chamfered box its own dark flat roof and a warm upper band, and shows a sparse sample of office lights on the upright wings.

On Terminus 001, the slope reaches its low tip about 433 px below the inset roof. Farther down the same face the visible double-floor bands repeat at about 72 px. The point cloud's corresponding façade return bands repeat at roughly 8.2 m. Scaling from the 117.3 m upper glass cluster puts the tip at about **68 m**, roughly 54% down from the 147.9 m crest. LiDAR resolves the high diagonal crest and the near-horizontal 426–427 m NAVD88 roofs. It does not reliably isolate the bottom of the trim from adjacent horizontal facade returns, so 68 m is a photo estimate. A 13 px apparent trim span against about 428 px of curtain wall gives about 1.5 m against its 49 m mapped width. The model uses 1.45 m. Box setbacks and chamfers, trim section and pane pitch are estimates.

## Survey and references

The plans follow © OpenStreetMap contributors. I sampled the 2018 USGS 3DEP point cloud through the repo's `ept_points` helper. The measurement uses class 2 returns beside the mapped rings for sidewalk elevation and dense clusters of roof returns inside them. Heights and secondary dimensions are estimates. The lab uses 309.7 m NAVD88 as a common datum. The local plan frame starts at City (1843, −10153) m with a Peachtree-aligned u-axis (0.9148, −0.4039). Street and finished-floor grades still need to be reconciled in the placement branch. [USGS point cloud metadata](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) · [100 footprint](https://www.openstreetmap.org/way/220383254) · [200 footprint](https://www.openstreetmap.org/way/220384159) · [10 footprint](https://www.openstreetmap.org/way/220384158)

| Tower | Survey estimate | Model |
| --- | --- | --- |
| Terminus 100 | 457.6 m crown and 426–427 m upper glass above 309.7 m sidewalk, about 148 m total | 49 × 49 m outline, 147.9 m above lab datum. OSM tags 110 m. |
| Terminus 200 | 421.5 m cap above about 307 m street, about 115 m total | 63 × 38 m outline, 111.8 m above lab datum, entry grade about 2.5 m below it. |
| 10 Terminus Place | 417.7 m roof edge above about 309 m sidewalk, about 109 m total. Broad garage returns at 350.5 m. | About 32 × 58 m tower on the west and roughly 57 × 94 m overall. 108 m roof edge and 41 m deck above lab datum. OSM tags 125.4 m. |

- **100, street and crown.** CBB's Aker Zvonkovic photographs from below and across Peachtree show blue-grey vision glass, pale mullions, and a narrow diagonal returning down the tall faces. The crown photograph at blue hour shows a warm, broadly even lantern, a narrow gold diagonal and scattered occupied rooms. SeeIt360’s full-night skyline from the opposite side also shows a broad lit strip around the upper shoulder. The lab represents the shoulder and diagonal as simplified glowing panes. CBB describes different 3000 K sources inside the screened mechanical and tenant zones. The model approximates the fold, fin pitch and light intensity. The office window pattern is illustrative. [CBB gallery](https://cbbld.com/project/terminus-100/) · [Daylight street view](https://cbbld.com/wp-content/uploads/2018/12/Terminus_001_small.jpg) · [Dusk crown detail](https://cbbld.com/wp-content/uploads/2018/12/Terminus_007_small.jpg) · [IES field photographs and lighting description](https://iesnyc.org/images/downloads/Lumen_2009/lumen2009_terminus100.pdf#page=1) · [Full-night skyline](https://www.seeit360.com/high-resolution-photography/buckhead-skyline-night)
- **200, plaza and elevated angle.** The engineer's aerial photos show an offset glazed cap, a dark reveal on the plaza face and a pale horizontal canopy. The site plan establishes the curved plaza and private drive. The visible lobby panes, glazing divisions and cap setback are estimates. I found no reliable full-night exterior showing this cap, so its glass stays dark and the occupied office bays and entrance light are illustrative. [Structural engineer's gallery](https://www.bddeng.com/project/terminus-200/) · [Elevated plaza view](https://www.bddeng.com/wp-content/uploads/2021/12/finalpostoakterminus2713010-CROPPED.jpg) · [Site plan](https://livablebuckhead.com/wp-content/uploads/2025/01/3333-piedmont-road-drc-spi12-lbi.pdf#page=9)
- **10, Piedmont and amenity deck.** Daylight close-ups show pale vertical fins and dark recessed openings in the parking block and blue residential glazing above it. The architect's twilight deck photo shows warm recessed downlights under the projecting pavilion roof and blue light in the water. The model lights the pavilion glazing. Pool geometry, window occupancy, balcony lengths and garage openings are estimates. I found no reliable full-night exterior showing the residential roof. [Piedmont street gallery](https://spaceintown.com/developments/10-terminus) · [Architect's amenity deck and twilight exterior](https://www.dudapaine.com/featured-projects/urban-living/10-terminus/) · [Twilight deck photo](https://www.dudapaine.com/wp-content/uploads/2022/11/10-Terminus-Place.Pool-Twilight1-980x1268.jpg)

## Placement estimate

| Tier | Triangles before → after | Geometry bytes before → after | Draws before shadow passes | Added program classes / textures |
| --- | ---: | ---: | ---: | ---: |
| Low | 5,842 → 5,794 | 755,472 → 746,952 | 2 | 0 / 0 |
| High | 9,182 → 8,750 | 1,190,880 → 1,133,448 | 2 | 0 / 0 |

This is the full unbatched model, before fixture removal or any strip merging. If both meshes draw in the shadow map, allow two more shadow submissions and another 5,794 or 8,750 submitted triangles. The body uses the existing procedural stucco shell and the lamps use the existing Lambert landmark material. Their program classes and texture bytes match existing City materials. If placed, the raw geometry is 0.34% of the 210 MiB Low City ceiling and 0.73% Low / 0.52% High of the strip's 98 / 208 MiB selection ceilings. Scene triangles are 0.39% / 0.16% of the strip's 1.5M / 5.5M and the two draws are 0.91% of 220. High City starts at 98 of 100 programs. Low City heap allowances are 370 MiB after GC and 400 MiB peak. Runtime heap, replacement credits and shader residency need the placed packet to verify. A future placement should omit the replaced generic volumes and keep the condo above its separately drawn podium.

Lab code ships with a web rebuild. The study introduces no City data or request.
