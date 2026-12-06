# 1996 Olympic cauldron tower and rings bridge

`web/src/city/olympic-cauldron.ts` draws them in `summerhill-north`, replacing the two mapped
buildings `osm:way:260646639` (tower, tagged 46.6 m, which is wrong) and `osm:way:536777369`
(bridge). The design is Siah Armajani's.

## Where it stands (checked 2026-12-03)

At Capitol Avenue and Fulton Street, Summerhill. **Re-check before shipping.**

- June 2026: Georgia State announced moving the cauldron (the top only) to Centennial Olympic Park;
  the tower and rings bridge would stay ([WSB-TV](https://www.wsbtv.com/news/local/atlantas-olympic-cauldron-is-moving/X2OE7TZXUNHVZC6OVXVMUJWNAQ/)).
- July 2026: state officials stood by the move ([Capital B](https://atlanta.capitalbnews.org/summerhill-olympic-cauldron-move/)).
- August 2026: the mayor asked for it to stay ([Atlanta News First](https://www.atlantanewsfirst.com/2026/08/17/atlanta-mayor-leave-olympic-cauldron-where-it-is/),
  [Capital B](https://atlanta.capitalbnews.org/atlanta-olympic-cauldron-summerhill-dickens/)).
- The newest coverage found is from September 2026. No removal date, and no report that anything has
  moved. The newest imagery seen is [Street View, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.74135,-84.38762&heading=330&pitch=22&fov=90),
  which predates the dispute, so "still there" rests on the lack of any removal report.

If the cauldron moves, delete the `cauldron(...)` call; the tower and bridge stay.

## Photos

Linked only; none is committed.

- [Commons category](https://commons.wikimedia.org/wiki/Category:1996_Summer_Olympics_cauldrons):
  2007 and 2011 views from the south, several angles
  ([0460](https://commons.wikimedia.org/wiki/File:1996_Atlanta_Summer_Olympics_cauldron_0460.jpg),
  [0463](https://commons.wikimedia.org/wiki/File:1996_Atlanta_Summer_Olympics_cauldron_0463.jpg),
  [Iy6994](https://commons.wikimedia.org/wiki/File:Atlanta_cauldron_Iy6994.jpg))
- [2009, from the Turner Field side](https://commons.wikimedia.org/wiki/File:Turner_Field_parking_lot_(4054059929)_(cauldron).jpg)
- Street View, March 2025 (above), and
  [a second view from the north](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.74190,-84.38805&heading=185&pitch=28&fov=75)

## Night

Looked at again 2026-12-04. The [Perkins&Will hero of the Convocation Center](https://perkinswill.com/wp-content/uploads/2024/12/GSU-Convocation_Hero-Horizontal-rd.jpg)
(blue hour, linked only) has the tower at its left edge. The cauldron's bowl glows orange, lit by
white light on the top deck under it. It is not a flame: the bowl's own surface and seams show.
The tower, bridge and rings have no floodlight in it. The first study cited this photograph for the
other building and missed the tower.

So at night the bowl glows and everything else stays dark.

**Limits.** This is one photograph, from about the building's 2022 opening. No other night view was
found (Commons, web search, news coverage of the 2026 move), and nothing says whether the bowl is
still lit every night. The white light on the deck itself is not modelled. The only relighting of
the flame found in coverage was at noon in February 2020
([WSB-TV](https://www.wsbtv.com/news/local/1st-time-since-1996-olympic-cauldron-be-lit-atlanta/ZGF2QJ36Q5BABNEHUDESWQGHBA/)).
This is ambient scenery, so nothing is labelled on screen.

## Dimensions

Measured from the April 2019 USGS lidar (`GA_Statewide_B2_2018`), above 310.7 m NAVD88:

| Part | Value |
|---|---|
| Cauldron tip | 38.4 m (press says 116–120 ft for the tower) |
| Top deck | 33.5 m |
| Landings resolved | 31.2, 27.8, 26.1, 22.4 m (26.1 is weak: 7 returns) |
| Bridge floor / top chord | 11.5 / 15.8 m |
| Bridge run and width | x 330.5…372, z 1367.1…1370.9 (3.8 m) |
| Upper rings | tops 17.0 m, about 6.2 m apart |

Estimated from the photographs: ring diameter (5 m), member sizes (thickened to read at City's
orbit), the stair spiral and some landing heights, the north-west arm, the pier plan, the dark
enclosure at bridge level, the cauldron's shape and colours, and the lettering's size. The lettering
is drawn on the south face only, the one the photographs show.

The 26.1 m landing rests on only 7 lidar returns (26.01–26.10 m, x 324.7–327.7). They are real
returns, but weak evidence next to the other levels.

The five uncoloured rings and "Atlanta 1996" are parts of the structure, drawn as photographed in
`rings(...)` and `lettering(...)`; either can be dropped alone.

## Cost

Measured at `cam=345,1315,0,76,190`, with and without the model: +0.17 MB geometry on Low, +0.23 MB
on High, no new shader programs.

The white placeholder boxes each of the model's four meshes: a solid tower block, the cauldron on top
of it, the raised bridge (marked `carried`, so the bake keeps it) and a short stub at the east pier.
