# Terminus

Refs #1228. The Terminus builder owns this lab study. Open `/models.html?v=terminus` or `/?view=models&model=terminus`. Add `&night=1` for full night and `&tier=low` to preview the lower-detail mesh. The views use the Model Lab’s ink and grade. City placement awaits the strip packet format.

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

| Tier | Body + lamps triangles | Geometry bytes | Draws before shadow passes | Added program classes / textures |
| --- | ---: | ---: | ---: | ---: |
| Low | 5,842 | 755,472 (0.72 MiB) | 2 | 0 / 0 |
| High | 9,182 | 1,190,880 (1.14 MiB) | 2 | 0 / 0 |

This is the full unbatched model, before fixture removal or any strip merging. If both meshes draw in the shadow map, allow two more shadow submissions and another 5,842 or 9,182 submitted triangles. The body uses the existing procedural stucco shell and the lamps use the existing Lambert landmark material. Their program classes and texture bytes match existing City materials. If placed, the raw geometry is 0.34% of the 210 MiB Low City ceiling and 0.74% Low / 0.55% High of the strip's 98 / 208 MiB selection ceilings. Scene triangles are 0.39% / 0.17% of the strip's 1.5M / 5.5M and the two draws are 0.91% of 220. High City starts at 98 of 100 programs. Low City heap allowances are 370 MiB after GC and 400 MiB peak. Runtime heap, replacement credits and shader residency need the placed packet to verify. A future placement should omit the replaced generic volumes and keep the condo above its separately drawn podium.

Lab code ships with a web rebuild. The study introduces no City data or request.
