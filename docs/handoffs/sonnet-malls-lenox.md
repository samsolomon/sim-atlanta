# Lenox Square, lab model

27 December 2026 · Refs #1228. Branch `samsolomon/sonnet-malls`. Lab only: no City placement. Open `/?view=models&v=lenox-square` (or `/models.html?v=lenox-square`) for the model and `v=lenox-square-far` for the distant form. Presets: ¾ front (from the north-west), Front (north entrance), Side, Rear, Top; add the Night and Low controls.

## Price

| Form | Triangles | Draws | Geometry bytes (incl. instance data) | Textures |
|---|---:|---:|---:|---:|
| Full, Low (ceiling 4,000 / 4 / 200 KB) | 2,935 | 3 | 181,448 | 0 |
| Full, High | 5,671 | 3 | 286,152 | 0 |
| Far (both tiers) | 60 | 1 | 3,240 | 0 |

**Running total against the 21,932 Low triangles free at the join** (this worker's models): full 2,935, far 60; cumulative 2,935 full / 60 far.

Draws are: painted shell, lamp batch, and one instanced box (roof plant, deck light poles, and on High a few illustrative parked cars). The shell and lamps use the existing `StaticLandmarkMaterial`, stucco and curtain-glass surfaces and lamp Lambert. The instanced box is an instanced Lambert with instance colour. **City check for the instanced box (headless dev build, High and `q=low`, daytime):** yes, it is the same Lambert program as City's existing instance-coloured boxes **when it carries City's four scenery clipping planes**: added to the live City scene it reused program 61 (High) or 40 (Low), which 16 unnamed instance-coloured meshes already use, and compiled nothing. Without the planes it compiled one new program. `boxInstances` sets no planes, so placement must set them.

## Sources (linked, none committed)

- Footprint and parking: [OSM way 40032321](https://www.openstreetmap.org/way/40032321) and the adjacent garage and surface-lot ways. © OpenStreetMap contributors.
- Heights: USGS 3DEP `GA_Statewide_B3_2018` ([metadata](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B3_2018/ept.json)). B2 returns nothing over this site.
- Roof colours and plan: [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3664,33.8437,-84.3590,33.8496&bboxSR=4326&imageSR=4326&size=1640,1575&format=jpg&f=image)
- Day: [north entrance](https://commons.wikimedia.org/wiki/File:Lenox_Square_entrance.jpg) and [elevated view](https://commons.wikimedia.org/wiki/File:Lenox_Square.jpg)
- Night: [from above, 2008](https://www.flickr.com/photos/spydaweb/2365995286/) (also [this one](https://www.flickr.com/photos/spydaweb/2365167133/)), [facade during fireworks](https://www.flickr.com/photos/nsaidi/2637650437/), [today's entrance with a holiday ornament, 2019](https://www.flickr.com/photos/charlespickens/49266937848/)

**Night lighting in the photos.** Parking lots and deck tops are washed in bright white floodlight. Roofs and the spine skylight are dark. Ground-floor storefronts make a continuous warm band, and the pale entrance stone is lit with its name dark against it. The model lights the storefront panes, the entrance stone and glass, a strip under each garage level and the pole heads. It does **not** wash the decks or lots in light (the lamp batch has one brightness, and lit deck strips read as a barcode), so it is darker than the photos. The only wide night views found predate the current entrance.

## What is measured and what is estimated

- Measured (3DEP medians): roof height of every block, 11 to 22 m above the 289.5 m NAVD88 datum; the spine ridge at 312.7 m; garage deck heights; the bare-earth ground grid (60 m spacing).
- Estimated from the aerial: block edges (to about 3 m), ramp slots, skylights, the octagon's 17 m radius and its crown height, the yellow walkway canopy, roof and wall colours.
- Estimated from the entrance photo by proportion: the entrance frame (26 m wide, about 20 m above its ground), its dished top and glass, letter size, the dark pavilion to the west and the screened wall to the east.
- Illustrative: roof plant positions, deck light poles, parked cars, window spacing, the number of open garage levels (3.1 m each).
- Left out: retailer signs and logos (only the mall's own name), surface lots and trees, the Westin and the towers around the site, MARTA Lenox station.

## Placement notes

Frame: `LENOX_FRAME` in `web/src/models/landmarks/lenox-square.ts` (origin 33.84636, -84.36256; +u is east 0.8746, south -0.4848). The ground falls about 20 m from north to south across the site; walls run below grade, and the lab's sloping stage (`userData.labOnly`) is not part of the model or its price. Placement needs the City terrain checked against the deck heights, the OSM mall and garage footprints suppressed, and night light on lots and decks.

Builder time: about 0.4 hours, excluding waiting.
