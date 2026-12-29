# GA 400 step (c): bridges, tunnel and walls · Refs #1244

What to build and what it should look like, from photos checked on 28 December 2026. The photos are linked, not copied. Levels and lines are in the [corridor plan](ga400-centreline.md).

## What the photos show

| Place | Seen | Source |
|---|---|---|
| Tunnel, north mouth, southbound | One wide, low opening over all three lanes. A flat concrete beam with planting above it. Smooth concrete wing walls: low and level on the left, tall and sloping up on the right. A row of amber lights along the left wall inside | [Rough Draft Atlanta, 4 September 2018](https://roughdraftatlanta.com/2018/09/04/revisiting-buckheads-first-major-cap-over-ga-400/) |
| Tunnel approach | Stacked concrete beams over the mouth, a fenced deck edge above, and a second frame visible inside. Daylight | [Atlanta News First, 12 December 2023](https://www.atlantanewsfirst.com/2023/12/12/buckheads-tunnel-darkness-begins-seeing-light/) |
| East wall south of the tunnel | Tall dark grey panelled wall right behind the shoulder barrier, in long level courses. Its top rises and falls with the bank, with a mesh fence on it. This is the 9 m step the survey left bare | [AsphaltPlanet, northbound, 2 October 2010](https://www.asphaltplanet.ca/GA/GA/400/index.html) |
| Median | Plain concrete barrier with a fence, on both roads | Same page |
| Lenox Road, looking south | Pale concrete ramp walls stepping down beside the road, and concrete barriers along both roads | Same page |
| Financial Center at dusk | Warm, broken office lights and strong amber light near street level | [Transwestern](https://media.bizj.us/view/img/10301026/atlanta-financial-center-transwestern%2A1200xx3844-2170-0-280.jpg) |

**Night gap:** I found no full-night photo of either mouth or of the retaining walls. The tunnel lights failed in December 2021. In December 2023 Georgia Power was testing more than 700 new LED units, so today's light is probably whiter than the amber in the 2018 photo. I have not seen a photo of the finished lighting. The walls get no light of their own.

## What to build

1. **Bridges:** GA 400 over Sidney Marcus, I-85, Lindbergh Drive and Creek Walk, plus the raised road between them. The kit already draws them with `mainline.py`. They need its piers and undersides, and the undersides stay because people can see them from the side.
2. **Tunnel, stations 1850 to 2045:** both roads and both tracks under one lid, top at 303.60 m. A flat beam across each mouth, walls down to the road, a dark interior, and a line of lights on one wall of each road.
3. **Retaining walls:** concrete at the Peachtree cut (2065 to 2155) and Lenox Road (2550 to 2750), and dark panelled walls at 1350 to 1750. Each stands behind the shoulder barrier, from the road to the uncut ground. Course lines are too fine to model at the 150 m camera limit.
   For step (d): the kit opens the outer guard at a ramp by itself once it is given the ramp's lane. Seen near z −8100 when the ramps were added to the main road's run by mistake.
4. **Then** empty the `unwalled` list in `tile_ground.json`, which lets a production strip build run again.

**Estimated:** wall lines, wall tops between survey nodes, the opening heights and the 303.60 m lid.

## Price before building

| Part | Triangles, both tiers | Basis |
|---|---:|---|
| Bridges, raised road, undersides and 18 columns | 4,874 | Counted in the pack |
| Walls and lid | about 600 | Outline count from the corridor plan |
| **All** | **about 5,500** | |

By square: 2,563 in 0/41/30, 2,049 in 0/41/31 and 262 in 0/42/30. No draws or programs, because it joins each square's own mesh like the main road. The estimate before building was about 3,800. Neighbouring faces have to keep the same rows, or light shows through the deck edge as a line of dots (+856, with the short guard pieces the kit leaves out where a bridge meets the ground).

**At the join:** 0/41/31 is one of the two near squares there, so this is the first road work that costs anything in that view: 2,049 triangles, against about 25,400 spare on Low. City already waits for the old R16 board to leave before it loads near squares (`bridge.ts` move), so the two should never be charged together. A test in `bridge.test.ts` shows that, in both directions.

## Peachtree Road and Lenox Road decks

The coordinator gave both to the GA 400 road owner, as one PR right after this step. They use the I-20 bridge kit: piers in the median clear of the rails, parapets, sidewalks on Peachtree, traffic able to cross, and heights from lidar. **Both must be in before Buckhead opens.** When this step empties the `unwalled` list, it has to list the two missing decks in its place.

| Deck | Triangles | Basis |
|---|---:|---|
| Peachtree Road | about 1,900 | Earlier study of the seven-lane slab |
| Lenox Road | about 2,500 | Guess. It is a junction on a deck about 80 m across with ten short ramp pieces, and nothing has been built yet |

From train top to deck top there is 6.5 m at Peachtree and 3.0 m at Lenox Road. With an estimated 1.5 m deep Lenox deck, 1.5 m of air is left. The track owner's minimum is 0.90 m.

The Bynum bridge joins the same PR, with a rail and a path surface so walkers can use it later. The opening gate stays shut until all 13 crossings are drawn. `pipeline/scripts/tile_gate.json` lists them, with the southbound road's open end at 2712, −7166, which waits for I-85. A production strip build and a test both read it.

## I-85, priced before building

Both directions for their whole length in the strip, 3.9 km, after the bridges. The unmodified kit drew the mapped lanes, and straight rows were joined. **Heights were provisional**, so this is a price, not a design.

| Square | Road | Columns | Total |
|---|---:|---:|---:|
| 0/40/31 | 643 | 0 | 643 |
| 0/41/30 | 1,095 | 96 | 1,191 |
| 0/41/31 | 4,076 | 336 | 4,412 |
| 0/42/30 | 2,680 | 804 | 3,484 |
| **All** | **8,494** | **1,236** | **9,730** |

| View on Low, nearest two squares | Counted | With 30% added |
|---|---:|---:|
| Join, 2000, −6900 | 5,055 | about 6,600 |
| Lindbergh, 2050, −7400 | 643 | about 850 |
| Armour Yard side, 1700, −6700 | 643 | about 850 |
| Worst possible pair, at the interchange | 7,896 | about 10,300 |

The 30% covers the median barrier and what this count leaves out: on GA 400 the same count came to 9,807 against 12,741 for the packed road plus the bridge estimate.

**Approved as priced on 28 December.** It comes after the bridges.

**Painted at launch, no kit:** the Buford-Spring Connector (GA 13, 3.4 km in the strip) and the I-85 ramps that are not GA 400's own. Cars may use GA 13 on the painted surface if its heights are clean. No cars on the other ramps. The I-85 work has to check that all of them meet I-85 without a step or gap.

**At the Midtown edge:** Midtown holds the two viaduct ways, 38982156 and 369529892, with the same points, but its deck ends at x 1800. The last 300 m to z −6500 are only painted on the ground, 10 m below the surveyed deck. A separate PR from main adds the missing deck. Both sides draw the same ways at the levels in `pipeline/prototypes/ga400/i85-join.json` and are cut at z −6500.

## Every crossing of GA 400 in the strip

From OpenStreetMap on 28 December 2026, z −11300 to −6500. PATH400 crosses only on the Bynum bridge. Crossings of the MARTA lines away from GA 400 are not listed.

| Station, z | Crossing | Over or under GA 400 | Owner | Status |
|---|---|---|---|---|
| 2620–2670, −10880 to −10950 | Lenox Road, with its ramp junction on the same deck | Over | GA 400 road | Own PR after (c) |
| 2410, −10690 | Buckhead station footbridge | Over | **To confirm:** the stations handoff cites its photos but does not claim it | Not drawn |
| 2080–2140, −10415 | Peachtree Road, 7 lanes, both sidewalks and its slip lane | Over | GA 400 road | Own PR after (c) |
| 1850–2045, −10190 to −10350 | Atlanta Financial Center lid | Over | GA 400 road up to 303.60 m; the buildings above belong to landmark placement | In (c) |
| 1485, −9973 | Bynum bridge, which also carries PATH400 across | Over | GA 400 road | With the Peachtree and Lenox Road decks. 2.6 m from train top to deck top |
| 1290–1330, −9855 | MARTA Gold Line, two tracks | Over | Track owner | Planned with Gold |
| 1260–1290, −9829 | Norfolk Southern freight, two tracks | Over | **Not named yet** | Not drawn. 3.9 m from train top to deck top |
| 660–700, −9245 and −9284 | MARTA Red Line, two tracks, over the southbound road | Over | Track owner | Planned with Red |
| z −7735 and −7799 | Ramp between GA 400 and I-85, way 274792332 | Over | GA 400 road | In (d) |
| z −7914 and −7933 | Sidney Marcus Boulevard | Under | Bridges: GA 400 road. Street: existing painted street | In (c) |
| z −7521 and −7612 | I-85, both directions, and two ramps | Under | GA 400 road, both | Bridge in (c), I-85 after the bridges |
| z −7419 to −7429 | Lindbergh Drive | Under | Bridges: GA 400 road. Street: existing painted street | In (c) |
| z −7174 to −7209 | Creek Walk path and North Fork Peachtree Creek | Under | Bridges: GA 400 road. Path and creek: ground paint | In (c) |

## (d) Ramps, as built

**Imagery check, 28 December:** the mapped ramps follow the real ones on the USGS NAIP aerial at Lenox Road, Sidney Marcus and the I-85 flyovers. Raised decks lean a few metres in the picture, as they should.

**What is drawn:** 30 ramp ways, 5.8 km. They are the Lenox Road and Sidney Marcus ramps, the flyovers to I-85, the short bridges 38985087 and 637254521, and the two long bridges 38985094 and 96024373 with their approaches. Every mapped ramp that meets GA 400 or I-85 in the strip is one of these, and a test checks it meets the road level.

| Square | Before | With step (d) | Added |
|---|---:|---:|---:|
| 0/42/30 | 4,026 | 7,011 | 2,985 |
| 0/40/26 and 0/40/27 | 4,828 | 5,810 | 982 |
| 0/41/30 | 5,524 | 6,501 | 977 |
| 0/41/29 | 2,084 | 2,283 | 199 |
| 0/41/26 and 0/41/27 | 3,729 | 3,844 | 115 |
| 0/41/31 | 8,224 | 8,047 | −177 |
| **Both roads, all squares** | **31,314** | **36,395** | **5,081** |

These are High's numbers. Low has GA 400 and its ramps only: 24,658, before the overlay takes them over. No draws. The estimate was about 6,650 with the long bridges. The heaviest two neighbouring squares now have 15,058. 0/41/28 and 0/40/31 stay the same. Later tapers, paving, banked ends and parapet caps are included.

**Clearance under each bridge**, from the lidar deck level less the kit's 0.95 m of depth, to the road drawn beneath or the corrected ground:

| Bridge | Over I-85 | Over GA 13 | Lowest over any other street or road |
|---|---:|---:|---:|
| 38985094 | 9.4 m | 10.8 m | 9.0 m, Lindbergh Drive |
| 96024373 | not in the strip | not in the strip | 16.8 m, over the creek |
| 274792332, flyover | 10.4 m | 23.4 m | 10.0 m, GA 400. 4.2 m over the edge of Sidney Marcus, by its abutment |
| 274792329 | none | 7.7 m | none |
| 493157850 | none | none | 7.9 m, Sidney Marcus |
| 38985087 | joins it | 7.9 m | none |
| 637254521 | joins it | 7.4 m | none |

**Columns** stand clear of every mapped lane, I-85 and its ramps included. The tracks do not pass under these bridges.

**Where the drawing departs from the survey:** beside its road a ramp takes the road's level, because the kit draws both flat across. That moves it by up to 14 cm, and 637254521 by up to 1 m over the first 60 m. Ways 1016564628 and 957066458 are drawn as one with three lanes; the map has two and then four. Where 46868871 and 369529883 part, one stands up to 16 cm above the other. No cars use either, so easing them together waits until some do.

**Cut** at the strip's edge, x 3500. **No cars** on any of them at launch.

**Where GA 400 and I-85 join,** the kit sees both roads at once, so each opens for the other. The road there takes the higher level, up to 12 cm above GA 400's own survey for about 40 m. GA 400 southbound no longer ends in the air at (2712, −7166).

**Stay painted:** the other short turn lanes at Lenox Road and Sidney Marcus, and GA 13's other ramps. Six of the lanes at Lenox Road were tried and taken out: the kit left holes 5 to 8 m long where they fork. Turn lane 215904111 is drawn, because its ramp stands 1.4 m above our ground where they meet.
