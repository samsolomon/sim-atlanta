# Thomas Taylor Memorial Skatepark and North Avenue entrance

The skatepark is in east S8. The North Avenue entrance to Historic Fourth Ward Park is a separate site in east S7. Both rows are enabled with `east=1`. The concrete footprint is the 49-vertex ring of [OSM way 182470291](https://www.openstreetmap.org/way/182470291) from the staged S8 context. It spans x 2842–2929 m and z −1231 to −1175 m. The park entrance is inside [OSM way 182470312](https://www.openstreetmap.org/way/182470312), where [the North Avenue approach](https://www.openstreetmap.org/way/182527940) meets the park. [Atlanta Beltline park profile](https://beltline.org/parks-trails/thomas-taylor-memorial-skatepark/) · [Conservancy map](https://www.h4wpc.org/map/)

## Photo references

| Site and view | Visible details |
| --- | --- |
| Skatepark, elevated approach from the trail side | Pale concrete with rounded bowls at the west end, a plaza of ledges and ramps to their east, and tall floodlights along the edges. [Atlanta Beltline, elevated photograph](https://a-us.storyblok.com/f/1020195/1650x1100/018480fded/4th-ward-skate-park-2023_1650x1100.jpg) |
| Skatepark, overhead | The oldest bowl sits north of the main plaza. The larger connected run turns east toward the narrower street section. The footpath and grass field bound the concrete on its north side. [Esri World Imagery, skatepark](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3610973746,33.7642691713,-84.3596912252,33.7650785602&bboxSR=4326&imageSR=4326&size=850,575&format=jpg&f=image) |
| Skatepark, trail-side plaza at dusk and bowls after dark | Cool white heads on tall grey poles visibly throw light across the plaza. The deep bowl has a pale coping band and shaded concave faces. The view through the broader bowl toward the street section shows light from more than one side and the street ramp silhouetted beyond the bowl. The Flickr photograph dates to the 2011 opening. [Plaza at dusk](https://storymaps.arcgis.com/stories/4d251cae190e4758b0b20293d8a01cd5) · [Deep bowl at full night](https://www.flickr.com/photos/pillar-sk8-bmx-moto/5906817758/) · [Broader bowl and street section](https://www.mapquest.com/us/georgia/historic-fourth-ward-skate-park-411714857) · [Thomas Taylor on the coping](https://www.thrashermagazine.com/articles/rip-in-peace-thomas-taylor/) |
| North Avenue entrance, North Angier corner and adjacent park path | Short black bollards flank the pedestrian entry alongside a narrow sign and low planting. The road corner has a taller streetlight. [North Angier Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.771015,-84.365007&heading=185) · [Park path Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.77103,-84.36568&heading=157) |
| North Avenue entrance, overhead and park lighting | Overhead imagery places the paths and lawn. Published dusk photography shows path and rail lighting farther south at the basin. The available dated night photographs do not show this entrance closely enough to establish its fixtures or illumination. [Esri World Imagery, north entrance](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3660729802,33.7697280498,-84.3640178387,33.7712119295&bboxSR=4326&imageSR=4326&size=850,740&format=jpg&f=image) · [HDR park gallery](https://www.hdrinc.com/portfolio/historic-fourth-ward-park) · [ASLA, basin at dusk](https://www.asla.org/getContentAsset/30be0b26-5bd1-404a-92bd-000000023999/e477a59e-1df6-4e2f-9986-20ab37342540/4thward.jpg?language=en-US) |

## Scope before the comparison

The data marks the skatepark as a pitch, which the terrain map colours green. The measured grid already contains the principal depressions. Paint the mapped footprint as concrete on both tiers. At High, resolve the two clearest transitions in the drawn terrain so their night lighting can come from the same light map as the pavement. Add only the short banks and the prominent floodlight heads that read from normal orbit. At North Avenue, keep the existing paths and add the entrance fixtures seen next to them.

**Architecture review (2026-12-09).** Keep the bowls in the shared terrain using local ground yields. Draw the ground-following bank tops from the same terrain triangles City renders and append their geometry and the North Avenue fixtures to the existing structure draw. Confirm that loading the mapped floodlights reuses an existing shader program.

**Product design review (2026-12-09).** The pale concrete and rounded transitions identify the skatepark from the trail. The green panel and black bollards mark the North Avenue path without adding an overlay or a new on-screen label. The park entrance photos establish no dedicated night-light effect.

## Model dimensions and lighting

The concrete is painted into the existing terrain map across the 1,551 m² OSM ring. On High, two locally graded bowls use profiles estimated from aerial imagery and matched to the 5 m elevation grid at their rims. The deep pocket is approximately 13 × 14 m and up to 2.4 m deep. The broader pocket is approximately 19 × 13 m and up to 1.4 m deep. The 0.48 m coping band, transition radii and flat floor proportions are visual estimates. The leftmost pocket of the longer flow section still relies on the elevation grid.

Two banks, approximately 4.1 m and 4.5 m wide and 0.75 m and 0.88 m tall, rise from the drawn ground triangles in the street section. Their positions, widths and rise are estimated. The banks share the existing structure mesh with four 8.5 m floodlight poles. The pole diameters, rectangular heads, fixture stations and 13–16 m spill radii are estimates. Pale undersides identify the light source and pools on the concrete reuse City’s night-light map, with its warmer colour grade. The trail rail reserve is outside the skatepark footprint. Exact lighting schedules and seasonal artwork were outside the available references.

The S7 detail adds five bollards and the green information panel. Their positions, the 1.06 m bollard height and 1.2 m panel width are estimates registered to the footways. The 0.28 m bollard bases sit beside the paved footway and cycleway approaches. The panel carries the photographed green-and-pale colour blocks. North Avenue uses City’s existing ambient night lighting.

## Geometry at the row level

The mounted-mesh count uses the same staged inputs with the two additions disabled and enabled. Triangle counts include the whole terrain and structure batches before camera culling.

| High mesh | Base triangles | Head triangles | Change |
| --- | ---: | ---: | ---: |
| S7 terrain | 85,764 | 85,764 | 0 |
| S7 structures | 15,729 | 15,957 | +228 |
| S8 terrain | 106,080 | 107,982 | +1,902 |
| S8 structures | 8,306 | 8,516 | +210 |

Low row geometry changes by 0 bytes in S7 and 0 bytes in S8. The same 0.5 m contact audit on each row’s assembled transport mesh counted 101 pre-existing penetrations in S7 and 222 in S8 on both tiers. The High mesh included 90 more ground-contact samples in S7 and 709 more in S8 with the model enabled. The penetration counts and worst depths were the same before and after.

## Review cameras

The High views use a static November 20, 2026 clock and 150 m orbit. S8’s floodlight fixtures and pools are High-only. The concrete footprint and coping paint also render on Low over the measured elevation grid.

The [paired stills](../log/skatepark/README.md) show both angles and the before frames. Side-by-side review against the daylight and night references confirmed the pale concrete, distinct curved transitions and separate light sources. City’s warm pools give the deep bowl a readable floor. The broad transition reads primarily by its rim between pools, with less light than in the event photographs. At North Avenue, the sign and bollards read from both approaches in daylight and as silhouettes at night.

| View | Scene camera | Daylight EST | Full night EST |
| --- | --- | --- | --- |
| S8 from the trail | `2883,-1204,270,48,150` | [14:00](http://localhost:5315/?view=city&east=1&q=high&speed=0&ui=classic&dev&slice=0&cam=2883,-1204,270,48,150&t=2026-11-20T14:00:00-05:00) | [22:00](http://localhost:5315/?view=city&east=1&q=high&speed=0&ui=classic&dev&slice=0&cam=2883,-1204,270,48,150&t=2026-11-20T22:00:00-05:00) |
| S8 from the field | `2883,-1204,20,54,150` | [14:00](http://localhost:5315/?view=city&east=1&q=high&speed=0&ui=classic&dev&slice=0&cam=2883,-1204,20,54,150&t=2026-11-20T14:00:00-05:00) | [22:00](http://localhost:5315/?view=city&east=1&q=high&speed=0&ui=classic&dev&slice=0&cam=2883,-1204,20,54,150&t=2026-11-20T22:00:00-05:00) |
| S7 from North Avenue | `2449,-1885,180,53,150` | [14:00](http://localhost:5315/?view=city&east=1&q=high&speed=0&ui=classic&dev&slice=0&cam=2449,-1885,180,53,150&t=2026-11-20T14:00:00-05:00) | [22:00](http://localhost:5315/?view=city&east=1&q=high&speed=0&ui=classic&dev&slice=0&cam=2449,-1885,180,53,150&t=2026-11-20T22:00:00-05:00) |
| S7 from the park path | `2449,-1885,300,53,150` | [14:00](http://localhost:5315/?view=city&east=1&q=high&speed=0&ui=classic&dev&slice=0&cam=2449,-1885,300,53,150&t=2026-11-20T14:00:00-05:00) | [22:00](http://localhost:5315/?view=city&east=1&q=high&speed=0&ui=classic&dev&slice=0&cam=2449,-1885,300,53,150&t=2026-11-20T22:00:00-05:00) |
