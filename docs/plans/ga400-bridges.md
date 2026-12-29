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
4. **Then** empty the `unwalled` list in `tile_ground.json`, which lets a production strip build run again.

**Estimated:** wall lines, wall tops between survey nodes, the opening heights and the 303.60 m lid.

## Price before building

| Part | Triangles, both tiers | Basis |
|---|---:|---|
| Bridges and raised road, with undersides | 3,614 | Counted from the kit's output after joining straight rows |
| Piers | about 1,500 | Guess: some 25 supports at 60 each. The mainline study draws none yet, so this has to be solved first |
| Walls and lid | about 600 | Outline count from the corridor plan |
| **All** | **about 5,700** | |

By square: 1,833 in 0/41/30, 1,599 in 0/41/31 and 182 in 0/42/30 before piers. No draws or programs, because it joins each square's own mesh like the main road.

**At the join:** 0/41/31 is one of the two near squares there, so this is the first road work that costs anything in that view: about 1,600 triangles plus its piers, against about 25,400 spare on Low. City already waits for the old R16 board to leave before it loads near squares (`bridge.ts` move), so the two should never be charged together. A test has to show that.

## Open question

The Peachtree Road and Lenox Road decks cross over GA 400. The corridor plan leaves the Peachtree slab out of the road's price (about 1,900 triangles) and names no owner for the Lenox Road deck. Until someone does, both cuts have walls with no bridge on top.
