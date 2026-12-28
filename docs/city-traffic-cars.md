# The cars in City traffic

City traffic draws the shaped cars from the Model Lab on both tiers. Traffic stays `illustrative`: which car is where, and in what colour, is made up. Code: `web/src/city/traffic-bodies.ts`.

![Before and after: one High view, its eighteen vehicles enlarged below](log/opus-cars/city-vans-wide-high-all.webp)

*High at 10:30 am on a weekday, before on the left. The crossover, box truck, work van and step van are all in this view. More wide views: [High at night](log/opus-cars/city-vans-wide-high-night.webp), [Low by day](log/opus-cars/city-vans-wide-low-day.webp) and [Low at night](log/opus-cars/city-vans-wide-low-night.webp).*

![Before and after by day](log/opus-cars/city-vans-day.webp)

![Before and after at night](log/opus-cars/city-vans-night.webp)

*At night, Peachtree and the Connector use the daytime cameras, at the minutes when a car crosses them. Downtown uses another camera. "Before" is main with the first set of shaped cars. The [stills from that change](log/opus-cars/city-cars-wide-high-day.webp) compare them with the old boxy cars.*

## Which cars go where

Every slot keeps its place, time and kind. Only the body and paint are new.

| Slot | High, every layer | Low, downtown | Low, Midtown | Low, Connector |
| --- | --- | --- | --- | --- |
| Sedan | midsize sedan 69%, crossover 31% | sedan 35.5%, hatchback 35%, crossover 29.5% | sedan 50.5%, electric crosshatch 30%, crossover 19.5% | sedan 50.5%, minivan 30%, crossover 19.5% |
| SUV | compact 40%, crossover 25.5%, off-road 13%, three-row 12.5%, full-size 9% | compact 67%, off-road 33% | compact 40%, three-row 40%, crossover 20% | compact 56.5%, full-size 23.5%, crossover 20% |
| Hatch | hatchback 71%, electric crosshatch 25%, electric hatch 4% | none | none | none |
| Van | step van in Midtown, work van elsewhere | none | none | none |
| Box truck | 16 ft box truck | same | same | same |

- **High** draws the detailed form. **Low** draws the City form, 356 to 389 triangles for the cars; the box truck is 372.
- **The electric hatch (R3) is very rare** because it is not on sale yet. It is 4% of hatches, 3 of the 433 slots on High.
- **The R2 is the [rebuilt body](road-electric-suv.md),** close form on High and City form on Low. It is 11% of SUV slots, far more than Atlanta has, so that a visitor can find one. That comes from the Model Y, now 3.5% instead of 5%, and the compact SUV. See [where they are at midday](#the-r2-and-r3-at-midday).
- **The robotaxi, Model Y and R2 hold their shares.** They take over slots as before. A test on the ordinary layers checks that neither tier loses any, near or far. On a small test board with few SUVs in view, up to 3% may draw as a plain SUV in the distance.
- **Pickups and semis** keep their old bodies and paints. The midsize pickup from the Model Lab is held back while its shape is redone.
- **The step van is a parcel truck, 8.3 m long.** It takes Midtown's van slots, and the work van takes the rest. One van per layer keeps the draw count down.

### How many of each

Counted from the running map, trucks included. Peachtree has few slots, so one car there moves a figure by 2 points on High and 6 on Low.

| Per 100 slots | Peachtree, High (42 slots) | Peachtree, Low (17 slots) | Connector, High (120 slots) | Connector, Low (48 slots) |
| --- | ---: | ---: | ---: | ---: |
| Midsize sedan | 31.0 | 17.6 | 21.7 | 29.2 |
| Hatchback | 19.0 | 0 | 8.3 | 0 |
| Electric crosshatch | 4.8 | 23.5 | 2.5 | 0 |
| Electric hatch (R3) | 0 | 0 | 0.8 | 0 |
| Minivan | 0 | 0 | 0 | 16.7 |
| Compact crossover (new) | 14.3 | 17.6 | 15.0 | 16.7 |
| Compact SUV | 2.4 | 11.8 | 9.2 | 20.8 |
| Three-row SUV | 0 | 5.9 | 2.5 | 0 |
| Full-size SUV | 0 | 0 | 1.7 | 8.3 |
| Off-road SUV | 2.4 | 0 | 3.3 | 0 |
| Robotaxi | 4.8 | 17.6 | 0 | 0 |
| Model Y | 0 | 0 | 0.8 | 2.1 |
| R2 | 2.4 | 5.9 | 1.7 | 2.1 |
| Pickup | 2.4 | 0 | 12.5 | 0 |
| Work pickup | 7.1 | 0 | 4.2 | 0 |
| Work van (new) | 0 | 0 | 8.3 | 0 |
| Step van (new) | 7.1 | 0 | 0 | 0 |
| Box truck (new) | 2.4 | 0 | 1.7 | 4.2 |
| Semi | 0 | 0 | 5.8 | 0 |

### The R2 and R3 at midday

Slots given each car whose place is on a drawn road, sampled every 10 minutes from 12:00 to 13:00 on a weekday. These are assigned slots, not drawn cars; the next table has those. The page opens with 12 of its 13 areas loaded, and loading the last one rebuilds the routes, so the cars differ. `midday-slots.test.ts` checks both on slots recorded from the running map.

| | High | Low |
| --- | --- | --- |
| R2, as the page opens | 7 to 9, average 8.3 | 2 to 5, average 3.3 |
| R2, all areas loaded | 3 to 8, average 5.7 | 3 to 6, average 4.3 |
| R2 in Canyon Red | one, downtown, its place on the road in 2 of 7 samples | one, downtown, in 3 of 7 |
| R3-like hatch | one in each area; Midtown's is off the road at midday until all areas load | none: Low has no hatches |
| R3-like hatch in Canyon Red | one, on the Connector the whole hour | none |

Every area has some R2s. With so few cars, a share alone cannot promise a rare paint, so two things are set by hand: where the R2's paint draw starts, and that the Connector's R3-like hatch is red. Both may need setting again when routes change.

![Before and after: the new R2s in each area, and the red R3-like hatch](log/opus-cars/r2-share-city.webp)

*Same camera and minute in each pair, with all areas loaded. The hatch has no night picture because its slot is off the road at 7 pm, when traffic is lighter.*

#### How many of those are drawn

A slot is not always an R2 on screen. High draws an R2 only when it can free another draw to pay for it. Otherwise the slot shows its ordinary SUV. This was measured on the running page at the same seven times, with the camera pointed at each R2 from three sides at each distance.

| | High, as the page opens | High, all areas loaded | Low, both states |
| --- | ---: | ---: | ---: |
| R2 slots with a car in full traffic | 7 to 9, average 8.3 | 3 to 8, average 5.4 | 2 to 6 |
| Drawn as an R2 at 150 m | 142 of 160 views | 103 of 114 | 157 of 157 |
| at 400 m | 133 of 156 | 98 of 114 | 157 of 157 |
| at 1 km | 135 of 156 | 97 of 114 | 157 of 157 |
| at 2.5 km | 155 of 155 | 114 of 114 | 157 of 157 |

- **Every other view showed an ordinary SUV.** No car was missing.
- **City leaves out a car that would overlap another.** With all areas loaded that dropped one of High's R2s at 12:00 and one at 12:40. The first table counts slots on an empty road, so it includes both.
- **Canyon Red:** High's red R2 was drawn in 23 of 24 views in each state, and the red R3-like hatch in all 84 as the page opens and 83 of 84 with all areas loaded.
- These counts ignore buildings, which can hide a car. An R2 and a Model Y share one mesh, so an area showing an R2 draws its Model Y as an ordinary SUV.

## Paint

Each car uses its maker's catalogue colours. The shares are weighted for the map, because black cars vanish on its navy roads.

| | Aim | High, drawn at 10:30 am | Low, drawn at 10:30 am |
| --- | ---: | ---: | ---: |
| Clearly coloured | 40% | 61 of 149 | 31 of 77 |
| White, silver, light to mid grey | 54% | 81 | 40 |
| Black or near-black | 6% | 7 | 6 |

These counts are from before the R2's share rose and were not taken again. The counts include the vans and trucks, which are mostly white, as working vehicles are: work vans 80%, box trucks 80%, step vans all.

- **Mid grey outweighs white.** City's sun lifts silver to near-white, and an early still had four near-white sedans in one view.
- **Dark sits at 6%, not 10%,** because pickups bring more black of their own. A test holds the whole High street to 10%.
- **The shares hold at any hour.** Paint is dealt in the order the hourly profile brings cars on.
- **Neighbours in a lane** share a body and paint less than 2% of the time in the test. The midsize sedan and the hatchback look alike from above, so the two together also stay under 3%. Cars in separate lanes and ramps can still match, so a small view may show a run of one tone.

## Cost

Whole frame at 7 am on a weekday, the busiest hour, before and after. These views show the traffic itself:

| View | Low draws | Low triangles | High draws | High triangles |
| --- | ---: | ---: | ---: | ---: |
| Peachtree, wide | 90 → 91 | 1,565,537 → 1,565,569 | 162 → 163 | 4,393,937 → 4,393,897 |
| Connector, wide | 77 → 78 | 1,274,694 → 1,277,490 | 140 → 141 | 3,077,509 → 3,077,775 |
| Downtown, wide | 85 → 85 | 986,822 → 986,822 | 151 → 150 | 2,375,263 → 2,377,115 |
| North interchange | 135 → 135 | 1,983,508 → 1,983,508 | 212 → 214 | 6,167,149 → 6,168,191 |

The `pnpm test:perf` rows look from much farther out, so they draw few cars. Counts only, without and with the new vehicles:

| View | Draws | Draw ceiling | Triangles | Shader programs |
| --- | ---: | ---: | ---: | ---: |
| Midtown at Christmas, Low | 77 → 77 | 192 | 1,522,957 → 1,522,957 | 82 → 82 |
| City visit, High | 501 → 501 | none | 6,265,827 → 6,266,215 | 98 → 98 |
| Whole board in April, High | 438 → 438 | 475 | 6,247,977 → 6,248,365 | 94 → 94 |
| Whole board at night, High | 485 → 485 | 495 | 5,812,239 → 5,812,627 | 95 → 95 |

No ceiling rises, and there are no new textures. A Low arterial layer may now use 8 draws, one more than before. The figures without the new vehicles are from the same code with them switched off, before the last merge of main.

## Retiring the boxy bodies

The remaining plain road bodies were retired in #1352. East Portal traffic, its parking lots and the art-map capture now use the shaped models. City requires a fleet for every traffic layer. [East Portal costs and matched renders](handoffs/retire-plain.md)
