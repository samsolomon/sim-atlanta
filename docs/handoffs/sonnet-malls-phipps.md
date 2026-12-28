# Phipps Plaza group, lab model

27 December 2026 · Refs #1228. Branch `samsolomon/sonnet-malls`. Lab only: no City placement. Open `/?view=models&v=phipps-plaza` (or `/models.html?v=phipps-plaza`); `v=phipps-plaza-far` is the distant form. It needs the shared-kit commit (`mall-kit.ts`) and the Lenox commits before it.

The group is the mall with its oval atrium dome and glass rooflights, One Phipps Plaza, the Nobu Hotel and its low restaurant wing, the fitness block with roof pools, and the curved south-west parking deck drawn as a rectangle.

## Price

| Form | Triangles | Draws | Geometry bytes (incl. instance data) | Textures |
|---|---:|---:|---:|---:|
| Full, Low (ceiling 3,500 / 4 / 180 KB) | 1,978 | 3 | 123,218 | 0 |
| Full, High | 4,898 | 3 | 295,370 | 0 |
| Far (both tiers) | 70 | 1 | 3,780 | 0 |

**Running total against the 21,932 Low triangles free at the join** (this worker's models): Lenox 2,935 + Phipps 1,978 = **4,913 full**; far forms 60 + 70 = **130**.

Draws and programs are as for Lenox: shell, lamps and one instanced box. The shell uses the stucco and brick library surfaces. No textures. **City check for the instanced box (headless dev build, High and `q=low`, daytime):** yes, it is the same Lambert program as City's existing instance-coloured boxes **when it carries City's four scenery clipping planes**: added to the live City scene it reused program 61 (High) or 40 (Low), which 16 unnamed instance-coloured meshes already use, and compiled nothing. Without the planes it compiled one new program. `boxInstances` sets no planes, so placement must set them.

## Sources (linked, none committed)

- Footprints: OSM [mall](https://www.openstreetmap.org/way/107533617), [One Phipps](https://www.openstreetmap.org/way/1182111681), [Nobu](https://www.openstreetmap.org/way/1182296476), [fitness block](https://www.openstreetmap.org/way/1182112515). © OpenStreetMap contributors.
- Mall roof heights and ground: USGS 3DEP `GA_Statewide_B3_2018`. It predates the three new buildings.
- Plan and roof colours: [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3660,33.8505,-84.3590,33.8556&bboxSR=4326&imageSR=4326&size=1540,1345&format=jpg&f=image)
- Day: [as-built construction view](https://whatnow.com/atlanta/real-estate/one-phipps-plaza-tops-out-in-buckhead/), [mall front, 2025](https://www.flickr.com/photos/arbron/54692728836/), [mall and rooflights from a distance, 2008](https://www.flickr.com/photos/spydaweb/2365987268/)
- Dusk: [Beck Group project page](https://www.beckgroup.com/?p=181096) (image `PhippsPlaza_MixedUse_01`, the three new buildings as built)
- Renderings only, used as a cross-check: [AIA Atlanta, 2019](https://aiaatl.org/?p=4678)
- Floors: One Phipps is 13 storeys ([topping-out report](https://rebusinessonline.com/simon-tops-out-365263-sf-one-phipps-plaza-office-tower-in-atlanta/))

**Night lighting.** The only as-built evening photo found is at dusk: warm windows in all three new buildings, a lit hotel sign (not modelled), lit ground floors and path lamps. **No full-night photo of this group was found.** Window occupancy, the glowing dome and the deck lights are estimates.

## What is measured and what is estimated

- Measured (3DEP): mall block roof heights (19.6 to 28.9 m above the 294 m NAVD88 datum) and ground.
- From OSM: the four footprints.
- Estimated: tower heights (One Phipps 55 m from 13 floors; Nobu 38 m and the fitness block 19 m by proportion in the dusk photo), rooflight sizes and positions (read from the aerial), the restaurant wing, the deck's outline and height, facade rhythms and colours, brick piers and the pale panel.
- Illustrative: roof plant, deck poles, parked cars.
- Left out: every sign and name, including the hotel's (operator names stay off buildings), the park, streets, surface lots, neighbouring towers.

## Placement notes

Frame: `PHIPPS_FRAME` (origin 33.853, -84.3625; +u is east 0.8241, south 0.5664). The ground steps about 12 m from the west side to the east. Placement needs that checked against City terrain (the towers' site was regraded after the lidar), the OSM footprints suppressed, and the deck outline tightened to its curve.

Builder time: about 0.2 hours, excluding waiting.
