# Park Tavern and the southeast corner of Piedmont Park

500 10th Street NE, OSM way [181972288](https://www.openstreetmap.org/way/181972288), east row S5.
City drew it as a 13.2 m red-brick block with a flat roof. It is a low stone cottage with a tile
roof and a bell tower, a long red-roofed hall, a white tent over the patio, a screened pavilion on
the park side, and a fenced lawn. `web/src/city/park-tavern.ts` draws all of it into the row's
building mesh, on High and Low.

No photograph is committed. Every link below is reference only.

## Sources

| What it shows | Source |
| --- | --- |
| Roof plan, tent, lawn, covers | [USGS NAIP Plus imagery](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer) (public domain) |
| 10th Street side: tile roof, tower, flat covers, board fence | [Street View, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.781782,-84.369292&heading=345&pitch=10&fov=75) |
| From the west on 10th: long red roof, clerestory, white tent | [Street View, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.781782,-84.369660&heading=50&pitch=8&fov=70) |
| Drive side: tower and cottage | [Street View, January 2020](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.782142,-84.368881&heading=250&pitch=8&fov=80) |
| Entrance from the 10th and Monroe corner | [Street View, August 2019](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.781890,-84.369076&heading=320&pitch=8&fov=90) |
| Park side: screened pavilion, path, lawn | [Street View, May 2015](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.782430,-84.369800&heading=110&pitch=8&fov=90) |
| Inside the screened patio: timber posts, metal roof | [Venue photo](https://www.parktavern.com/wp-content/uploads/2024/10/outdoor-dining-sunset-atlanta1.jpg) |
| Inside the tent at night (event) | [Venue photo](https://www.parktavern.com/wp-content/uploads/2025/02/DSC_0311-Enhanced-NR-scaled.jpg) |
| **Night**, drive face at dusk | [Visitor photo](https://media-cdn.tripadvisor.com/media/photo-s/16/63/02/cf/park-tavern-restaurant.jpg) on [Tripadvisor](https://www.tripadvisor.com/Restaurant_Review-g60898-d478131-Reviews-Park_Tavern-Atlanta_Georgia.html) |
| **Night**, park side | [Visitor photo](https://s3-media0.fl.yelpcdn.com/bphoto/6uEaZ3AoeFQEF_B7v3AKdA/l.jpg) on [Yelp](https://www.yelp.com/biz/park-tavern-atlanta) |
| Night, hall and pavilion during an event | [Venue gallery photo](https://www.parktavern.com/wp-content/uploads/2024/10/private-events-at-park-tavern-in-atl6.jpg) |

## Lighting seen, and what City lights

| Seen | Photo |
| --- | --- |
| Belfry lit warm white, a lantern each side of the door, warm cottage windows, a warm wash on the drive-face stone and tower foot | dusk, drive face (above) |
| Belfry lit amber, lit pavilion openings, a line of lights along the pavilion eaves, a lit tall band on the hall (purple, event colour) | night, park side (above) |
| Icicle lights along the inside of the pavilion eaves | [venue holiday photo](https://www.parktavern.com/wp-content/uploads/2025/08/DSC_0059-6-Enhanced-NR-scaled.jpg), from its [holiday party page](https://www.parktavern.com/host-an-unforgettable-holiday-party-at-park-tavern-in-atlanta/) |
| Bulbs under the tent membrane at events | venue tent photo (above) |

All of City's night light here is `illustrative`:

- **Windows.** The door, cottage and dormer windows, the clerestory, the pavilion openings, the tower's
  round windows, and warm panes on both hall gable ends. The gable panes are wall-coloured by day, so
  the day model is unchanged. No photo confirms where the gable windows are, and the dusk photo shows no
  light in the tower's shaft.
- **Belfry and door lanterns** glow about four times as brightly as the windows.
- **Eave lights.** A flush band under the pavilion eaves, a light wood fascia by day. Both photos that show them
  are winter or holiday shots, so they may be seasonal; City shows them all year. A free-hanging string
  inks black, so bulbs are not drawn one by one. The band's depth and colour are estimates.
- **Ground spill** on the lawn and at the door, a small light map of its own on the
  ground (S5 has no street light map). Positions and radii are chosen by eye.

Not lit: the tent. Its bulbs show only from inside, at events.

## Estimates

All heights are read from photos, mostly against door and window sizes, and are not surveyed. Heights
are above the drive by the door.

| Part | Estimate |
| --- | --- |
| Cottage walls, central bay, roof tip, lantern | 2.8 m, 3.6 m, 8.2 m, 9.7 m |
| Tower: stone, stucco, skirt, belfry, cap, finial | 7 m, 9.8 m, 11.5 m, 13.7 m, 15.9 m, 16.5 m; shaft 3.4 m square |
| Hall eave and ridge | 5.2 m, 8.4 m |
| Tent eave and ridge (floor 0.3 m below the drive) | 3 m, 5 m |
| Pavilion eave and ridge (floor from the terrain) | 3 m, 5.8 m |
| Flat wing, covers, board fence | 3.4 m, 3 m, 2.1 m |

Plan outlines are traced from 0.6 m aerial imagery, so expect about 1–2 m. The tower's position is
triangulated from three Street View bearings and agrees with its shadow. Everything is flat vertex
colour: the library's brick and ashlar walls, and darker, warmer tile, metal and stone than its
terracotta and granite, which render orange and blue-grey here. Patterns would need a new program.
The coffee trailer is drawn 6 m from its OSM node so it does not stand inside a canopy tree.

## Differences from the approved plan

The [Piedmont plan](piedmont-park-details.md) (#900) asked for a "Park Tavern edge": the outer patio,
a shelter eave and boundary returns, High only, keeping the base mass and no new venue light.

- **A full reskin, not only the edge.** Sam asked for the building to be modelled.
- **Low draws it too.** Sam asked for phones to see it. Low omits the fence, lawn tables, coffee
  trailer and most tent posts.
- **Night light.** The plan deferred venue emitters until matched daylight and full-night views from
  both sides were found, and asked for a separate decision. #1035 lit the belfry, windows and lanterns;
  Sam's follow-up then asked for more windows, the string lights and a lawn spill.
- The plan's 3–4 m shelter eave is kept (3 m).

## Not drawn

- The name. The stone sign frame at the 10th and Monroe corner is blank, because lettering does not
  read at City's orbit.
- The painted boards along 10th Street carry other organisations' marks. City draws dark boards with
  plain colour patches.
- The park pavilion's deck stairs, patio furniture under roofs, and seasonal ice rink.

## Rail strip

Every vertex is more than 14.5 m from the archived trail way
[182302109](https://www.openstreetmap.org/way/182302109); a test holds it.
