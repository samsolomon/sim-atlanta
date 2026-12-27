# Armour Yard repair shop and storage fan

27 December 2026 · Refs #1228. The Armour Shop builder owns the lab fixture and the Studio lead owns integration. Open `/models.html?v=armour-shop` or `/?view=models&model=armour-shop`. Select **Front** for the buffer ends, **Night** or `&night=1` for full night, and **Low** or `&tier=low` for the lighter geometry.

## Daylight and full-night comparisons

The fan control is the corrected shop with its seven approaches. The shop control is a generic extrusion of the same footprint. Each comparison holds the camera and lighting fixed. The lab cameras approximate the public bearings and elevations. [Camera targets, directions, distances, lenses and geometry counts](../log/armour-shop/cameras.json)

| Sheet | Photo reference |
|---|---|
| [Level B storage fan, 540 m](../log/armour-shop/00-level-b-fan-540m.webp) and [Low](../log/armour-shop/06-low-level-b-fan-540m.webp) | [Google Street View from the east, November 2019](https://railfanguides.us/ga/atl/map2/MARTAArmourShops104.jpg) · [East yard at night, May 2017](https://www.flickr.com/photos/nabobswims/34809310331/) |
| [East doors, 150 m](../log/armour-shop/01-east-doors-150m.webp) and [Low](../log/armour-shop/04-low-doors-150m.webp) | [I-85 public approach, April 2021](https://railfanguides.us/ga/atl/map2/MARTAArmourShops103.jpg) · [East yard night exterior](https://www.flickr.com/photos/nabobswims/34809310331/) |
| [East shop and yard, 540 m](../log/armour-shop/02-east-yard-540m.webp) and [Low](../log/armour-shop/05-low-yard-540m.webp) | [East yard from the public approach](https://railfanguides.us/ga/atl/map2/MARTAArmourShops104.jpg) · [Same side at night](https://www.flickr.com/photos/nabobswims/34809310331/) |
| [Roof and control bridge, 540 m](../log/armour-shop/03-aerial-540m.webp) | [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3745,33.8126,-84.3673,33.8154&bboxSR=4326&imageSR=4326&size=1600,850&format=jpg&f=image) · [Alternate aerial and Piedmont approach](https://railfanguides.us/ga/atl/map2/#Sights) |

The night photo shows a continuous pale clerestory, bright interior door reveals, lit ground-floor bays and cool white yard floods. The model lights reveals, window panels and eight mast lenses in the existing Lambert lamp batch. Its stage lighting stands in for spill from the floodlights. The Piedmont public approach shows the west annex and retaining edge. Direct ground photography from Plasamour and full-night imagery of the west facade were limited. [Piedmont Street View](https://railfanguides.us/ga/atl/map2/MARTAArmourShops105.jpg) · [Plasamour approach](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.81325,-84.37316&heading=69)

## Measured, estimated and illustrative

- The archived OSM footprint spans 246.5 × 139.1 m in City x/z. The shop frame uses City origin (1863, −6691) and positive x axis (0.9883464, 0.1522215). Six roads run about 139.7 m through the main hall and a recessed seventh runs 72.9 m. The model preserves their fourteen mapped threshold centres. [Shop footprint](https://www.openstreetmap.org/way/269192469) · [First passage](https://www.openstreetmap.org/way/905901881) · [Recessed passage](https://www.openstreetmap.org/way/905901887)
- USGS B2 lidar gives a ground median of 249.6 m NAVD88 from 18,156 nearby class-2 returns. East gallery roof returns cluster at 260.3 m, the south ridge around 269.2 m, and control-tower returns around 265 m. Roof seams, riser depths, 4.65 × 5.15 m door clearances, truss members, vents and precise lighting are estimates. Cool precast and the green standing-seam treatment use existing library surfaces. [3DEP B2 metadata](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) · [MARTA’s Armour Shop interior](https://itsmarta.com/uploadedFiles/More/Board_of_Directors/Summary%20OPSS%2011212024.pdf#page=17)
- Level B includes eight adjacent storage roads, the ninth east end on the outer spine, all seven shop roads and the two scissor connections. Exact OSM IDs and chord data are in the [storage fixture](../../web/src/models/landmarks/armour-yard-plan.ts) and [shop fixture](../../web/src/models/landmarks/armour-shop-plan.ts). Both detailed CQ400 consists and all seven simpler consists are illustrative fixed stock. The orange bumpers, four 15–17 m masts, vehicle placement and stage ground are estimated from the aerial and public views.

## Isolated lab prices

| Part | Low triangles / bytes / draws | High triangles / bytes / draws |
|---|---:|---:|
| Repair shop and door lights | 1,246 / 90,852 / 2 | 2,086 / 152,532 / 2 |
| Four floodlight masts | 208 / 15,840 / 0 additional | 208 / 15,840 / 0 additional |
| Shop roads and Level B fan, including both aprons and stops | 8,930 / 482,220 / 1 | 26,972 / 1,456,488 / 1 |
| Seven simplified six-car sets | 840 / 45,360 / 0 additional | 840 / 45,360 / 0 additional |
| Two detailed six-car sets | 28,048 / 672,000 / 12 | 28,048 / 672,000 / 12 |
| **Level B total** | **39,272 / 1,306,272 / 15** | **58,154 / 2,342,220 / 15** |

Prices count unique geometry buffers and visible submissions before shadow passes. The two shared CQ400 shapes, existing surface and lamp variants, and existing rail batches add zero shader classes or textures. The High lab mesh is 2,657,780 B under its 5 MB geometry target. The thin yard ties and single ballast tops give up the close rail model’s shoulder and dense sleeper detail beyond the shop and R16. Simplified cars preserve cap colour and window bands and omit end fittings, lit interiors and roof equipment.

The separate **Low far form** measures **7,306 triangles, 422,700 B and three draws**. Its rail, orange stop and stock batch is 5,852 triangles and 316,008 B. It preserves gauge, the mapped chords and the same seam vertices, drops discrete ties, and reduces all nine sets to 1,080 triangles and 58,320 B of shells. These are the costs of building that form alone. The normal Lab entry loads the detailed selection for the chosen tier.

## Rail join and placement

The lab tests compare all six terminal rail and ballast vertices with the archived fitted R16 lead on High, Low and the Low far form, and check the grade at the terminal centre. The end is City (1440.19, −6500) and 259.7072 m NAVD88 at the ballast. The lead joins way 429222724 with its original tangent and sleeper phase. Its lab grade flattens into the yard over 420 m. Both diamonds remain crossings in the topology check. The existing main-line switch at 4283507014 stays on R16. [R16 turnout](armour-marta-turnout.md) · [Shared-section checks](armour-seams.md)

Future placement needs a terrain-triangle carve and 0.25 m full-width clearance sweep, including the fourteen door sills and the control-bridge underpass. Check matched views looking both ways across the seam and repeat byte residency and draw tests on both tiers after the strip paint and measured-spare gates. Scope here is the Model Lab, with a web rebuild to serve it.
