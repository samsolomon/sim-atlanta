# Armour Yard repair shop

27 December 2026 · Refs #1228. The Armour Shop builder owns the offline fixture and the Studio lead owns integration. Open `/models.html?v=armour-shop` or `/?view=models&model=armour-shop`. Select **Night** or add `&night=1`. Select **Low** or add `&tier=low`. This stage models the shell, control bridge and seven mapped shop-road approaches.

## Matched views

The control is a generic extrusion of the same footprint. The rails, camera, lighting and lab settings are identical for each before and after pair. [Camera targets, directions, distances, lenses and geometry counts](../log/armour-shop/cameras.json)

| Sheet | Photo reference |
|---|---|
| [East doors, 150 m](../log/armour-shop/01-east-doors-150m.webp) | [I-85 public approach, April 2021](https://railfanguides.us/ga/atl/map2/MARTAArmourShops103.jpg) · [East yard after dark, May 2017](https://www.flickr.com/photos/nabobswims/34809310331/) |
| [East yard, 540 m](../log/armour-shop/02-east-yard-540m.webp) | [Day from the east yard end](https://railfanguides.us/ga/atl/map2/MARTAArmourShops104.jpg) · [Same side at night](https://www.flickr.com/photos/nabobswims/34809310331/) |
| [Roof and control bridge, 540 m](../log/armour-shop/03-aerial-540m.webp) | [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3745,33.8126,-84.3673,33.8154&bboxSR=4326&imageSR=4326&size=1600,850&format=jpg&f=image) · [Alternate aerial and Piedmont approach](https://railfanguides.us/ga/atl/map2/#Sights) |
| Low [150 m](../log/armour-shop/04-low-doors-150m.webp) and [540 m](../log/armour-shop/05-low-yard-540m.webp) | [Daylight door reference](https://railfanguides.us/ga/atl/map2/MARTAArmourShops103.jpg) · [East yard at full night](https://www.flickr.com/photos/nabobswims/34809310331/) |

The lab cameras approximate the public bearings and elevations. The aerial is daylight. The night oblique shows the warm clerestory bands, selected room and bay lights, and very bright cool yard floods. The lab models the warm panes with the existing Lambert emissive batch. Its existing stage lighting stands in for the floodlights and does not establish their exact aiming or intensity. Direct ground photography from the Plasamour approach was limited. The Piedmont side shows the west annex and retaining edge. Direct full-night imagery of that elevation was unavailable. [Piedmont Street View](https://railfanguides.us/ga/atl/map2/MARTAArmourShops105.jpg) · [Plasamour public approach](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.81325,-84.37316&heading=69)

## Survey and placement

- The frozen OSM footprint spans 246.5 × 139.1 m in City x/z. Its shop-aligned frame has origin City (1863, −6691) and positive x axis (0.9883464, 0.1522215). Six passages run 139.7 m under the main hall and the recessed seventh runs 72.9 m. Each passage crosses both facades at the mapped centre line. [OpenStreetMap footprint](https://www.openstreetmap.org/way/269192469) · [First passage](https://www.openstreetmap.org/way/905901881) · [Recessed passage](https://www.openstreetmap.org/way/905901887) · [Ladder](https://www.openstreetmap.org/way/429222751)
- The 2018 USGS B2 cloud gives 249.6 m NAVD88 as the median of 18,156 nearby class-2 ground returns. The east gallery roof reads about 260.3 m, the south ridge about 269.2 m, and control-tower returns reach about 265 m. The roof and tower geometry use these levels. Roof seams, riser depths, 4.65 m by 5.15 m door clearances, truss members, vents and the distribution of lit panes are visual estimates. The green seams use the existing aged-copper pattern as a colour and seam treatment. The body also uses the existing precast pattern. [3DEP B2 metadata](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) · [MARTA interior evidence](https://itsmarta.com/uploadedFiles/More/Board_of_Directors/Summary%20OPSS%2011212024.pdf#page=17)
- Openings, aprons and rail levels are flat in the lab. At placement register both sides to sampled ground and the inferred railhead grade, then audit ballast, shoulders, door sills and the bridge clearance. Carry R16 way 429222724 through its pinned (1440.19, −6500) end section and fit the yard ladder beyond. Keep the fitted turnout at node 4283507014. Test identical terminal rail and ballast vertices on both tiers plus full-width clearance at 0.25 m. [R16 turnout](armour-marta-turnout.md) · [Armour seams](armour-seams.md)
- The wider yard needs a separate review after Sam sees the shed. The proposed High geometry cap is about 5 MB including the two sets. The current High shell and approaches plus 672,000 B of shared stock leave 3,130,460 B. Keep individual ties and close sections at the shop and R16. Beyond them keep the surveyed double rail lines and endpoint sections, simplify chords and thin ties. At long range a Low estimate for the 6,626 m level-B yard is about 5,800 rail, turnout, stop and lamp triangles, roughly 0.31 MB for a separate far buffer. That estimate allows six strip triangles per 15 m, plus the near allowances at junctions and ends. A draw-range reduction alone leaves the full allocation resident. Reprice the real mesh and confirm the paint and measured-spare gates before any City placement.

## Isolated lab cost

| Tier | Shell and light triangles / bytes / draws | Approaches triangles / bytes / draws | Combined |
|---|---:|---:|---:|
| Low | 1,190 / 87,828 / 2 | 3,820 / 206,280 / 1 | 5,010 / 294,108 / 3 |
| High | 2,030 / 149,508 / 2 | 19,408 / 1,048,032 / 1 | 21,438 / 1,197,540 / 3 |

The shell fits the 1,800 / 4,500 triangle and 97,200 / 243,000 B allowances. Prices count buffers and draws before shadows. Added shader classes and textures are zero. The standalone and embedded Models views were verified with staged GA data and the existing lab controls. A web rebuild serves the lab entry.
