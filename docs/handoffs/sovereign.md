# 3344 Peachtree · Sovereign

Refs #1228. The Sovereign builder owns this lab study. Open `/models.html?v=sovereign` or `/?view=models&model=sovereign`. Add `&night=1` or select Night for full night. Select Low or add `&tier=low` to inspect the lighter geometry. City placement awaits the strip packet format.

## Matched stills

[3344 Peachtree and the Sovereign residences](../log/sovereign/01.webp) · [Peachtree entrance and pavilion, 150 m orbit](../log/sovereign/02.webp) · [Crown and balconies, 150 m orbit](../log/sovereign/03.webp). Each sheet keeps its camera fixed through daylight and full night.

| Photograph | Matching Model Lab angle |
| --- | --- |
| [Simply Buckhead's northwest elevation, daylight](https://i0.wp.com/simplybuckhead.com/wp-content/uploads/2019/10/Sovereign-1.jpg) | [Northwest gallery and shoulder, daylight](../log/sovereign/04.webp) |
| [Eugene's northwest view from Buckhead Grand, blue hour](https://www.flickr.com/photos/eugeneb/6156305311/) | [Same gallery and shoulder, full night](../log/sovereign/04.webp) |

The standalone **Rear** preset approximates the photographer's northwest bearing and elevated sightline. The photographs show dark horizontal balcony slabs inside a recessed slot, flanked by blue glass piers and a shallow upswept screen. The previous model had a flat window grid across that face. The revised gallery is physically recessed, with 19 slab noses and individual rooms behind them. The lower curtain wall reads as ribbons, with a few planted silhouettes and a low guard at the shoulder. I estimated the opening at about 40–45% of the apparent width across the upper face in the photographs, and modelled the opening about 24 m wide and 2.5 m deep. The photos establish the band rhythm and overall contrast. The point cloud constrains the crest and shoulder elevations, without resolving the gallery's floor geometry. Reflections of nearby buildings and the bright green patches in the dusk image are absent from the lab. Full night uses warm occupied rooms and a dark crown, consistent with the distant full-night photo, while the blue-hour photo shows more reflected sky on the glass.

## Survey and references

The 2018 USGS 3DEP point cloud gives about 305.2 m NAVD88 at the Peachtree sidewalk and roof returns up to 498.9 m. The model uses 193.6 m (635 ft). OSM maps 193.6 m and Simply Buckhead quotes 635 ft. The 665 ft (203 m) in the issue is about 9 m above the roof estimate. The sampled south shoulder clusters from 408.5 to 412 m (103–107 m above the entrance). A broad smaller volume rises behind the 184 m band and the curved top screen reaches the peak. The OSM and point-cloud extents are about 66 m east to west and 104 m north to south including the street pavilion. The model starts in local metres from City (2124, −10350). [USGS point cloud metadata](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) · [OSM volume](https://www.openstreetmap.org/way/536661728) · [OSM footprint](https://www.openstreetmap.org/way/536833872) · [Simply Buckhead interview with architect Gil Garrison](https://simplybuckhead.com/stone-steel-glass-and-light/)

- **Daylight, two elevations.** Architect Magazine's aerial shows the long balcony bands and tall rounded glass crest over the bowed office skirt. The opposite side in Simply Buckhead has a darker recessed stack and a separate pale vertical edge. The lobby glazing and support columns sit behind the lifted skirt at the Peachtree entrance. Widths of the upright edges, balcony depths, facade rhythm and roof equipment are estimates from those views. The developer counts 50 storeys and places the residences above level 27. The model groups levels at the plinth and mechanical floors rather than reconstructing every level. [Aerial](https://www.architectmagazine.com/project-gallery/smallwood-reynolds-stewart-stewart/) · [Opposite facade](https://i0.wp.com/simplybuckhead.com/wp-content/uploads/2019/10/Sovereign-1.jpg) · [Developer photos and architect’s description of the street approach](https://www.regentpartners.com/app/uploads/2018/03/3344-Peachtrees-forever-type-of-architecture.pdf#page=1)
- **Dusk and full night.** Eugene’s blue-hour photograph from Buckhead Grand shows scattered residential windows behind dark balcony bands and broader warm groups at the office and amenity levels. SeeIt360’s skyline shows the upper profile mostly dark with sparse warm rooms, behind the much brighter Terminus 100. The model leaves the crown dark, adds a lit strip on the club shoulder and lights some lobby panes. Occupancy, lighting intensity and the current fixture settings are illustrative. [Buckhead Grand at blue hour](https://www.flickr.com/photos/eugeneb/6156305311/) · [SeeIt360 full-night skyline](https://www.seeit360.com/high-resolution-photography/buckhead-skyline-night)

## Placement estimate

| Tier | Body + lamps triangles | Geometry bytes | Draws before shadow passes | Added program classes / textures |
| --- | ---: | ---: | ---: | ---: |
| Low | 4,591 | 592,572 (0.57 MiB) | 2 | 0 / 0 |
| High | 7,095 | 913,356 (0.87 MiB) | 2 | 0 / 0 |

Unbatched upper estimate before generic mass removal. Allow two more submissions and the same triangle count again if both meshes draw in shadows. The procedural paint and Lambert lamps use existing City material classes. The Low geometry is 0.27% of the City’s 210 MiB ceiling. Applied to the strip's 98 / 208 MiB, 1.5M / 5.5M triangle and 220 draw ceilings, raw geometry is 0.58% / 0.42%, triangles are 0.31% / 0.13%, and the two submissions are 0.91% of draws. The High City program baseline is 98 of 100. The Low heap ceilings are 370 MiB after GC and 400 MiB peak. Replacement credits, heap and shader residency await the placed packet.

The branch starts at origin/main independently of Terminus. Once both lab entries are present, keep both imports and both entries in `web/src/models/landmark-scene.ts` and retain both build-log sections. The Models view uses a web rebuild.
