# The cars in City traffic

City traffic draws the shaped cars from the Model Lab on both tiers. Traffic stays `illustrative`: which car is where, and in what colour, is made up. Code: `web/src/city/traffic-bodies.ts`.

![Before and after: one High view, its ten cars enlarged below](log/opus-cars/city-cars-wide-high-day.webp)

*High at 10:30 am on a weekday, before on the left. Six of the ten new cars are coloured, more than the average of the whole map. The same for [High at night](log/opus-cars/city-cars-wide-high-night.webp), [Low by day](log/opus-cars/city-cars-wide-low-day.webp) and [Low at night](log/opus-cars/city-cars-wide-low-night.webp).*

![Before and after by day](log/opus-cars/city-cars-day.webp)

![Before and after at night](log/opus-cars/city-cars-night.webp)

## Which cars go where

Every slot keeps its place, time and kind. Only the body and paint are new.

| Slot | High, every layer | Low, downtown | Low, Midtown | Low, Connector |
| --- | --- | --- | --- | --- |
| Sedan | midsize sedan | sedan 65%, hatchback 35% | sedan 70%, electric crosshatch 30% | sedan 70%, minivan 30% |
| SUV | compact 45%, three-row 25%, full-size 18%, off-road 12% | compact 70%, off-road 30% | three-row 55%, compact 45% | compact 60%, full-size 40% |
| Hatch | hatchback 71%, electric crosshatch 25%, electric hatch 4% | none | none | none |

- **High** draws the detailed form. **Low** draws the City form, 356 to 389 triangles.
- **The electric hatch (R3) is very rare** because it is not on sale yet. It is 4% of hatches, 3 of the 433 slots on High.
- **The robotaxi, Model Y and R2 keep their shares.** They take over slots as before, and a test checks that neither tier loses any.
- **Pickups, vans and trucks** keep their own bodies and paints.

### How many of each

Counted from the running map, trucks included. Peachtree has few slots, so one car there moves a figure by 2 points on High and 6 on Low. The map's one R2 slot on Low is on neither road, and High has none.

| Per 100 slots | Peachtree, High (42 slots) | Peachtree, Low (17 slots) | Connector, High (120 slots) | Connector, Low (48 slots) |
| --- | ---: | ---: | ---: | ---: |
| Midsize sedan | 40.5 | 35.3 | 30.8 | 39.6 |
| Hatchback | 19.0 | 0 | 8.3 | 0 |
| Electric crosshatch | 4.8 | 23.5 | 2.5 | 0 |
| Electric hatch (R3) | 0 | 0 | 0.8 | 0 |
| Minivan | 0 | 0 | 0 | 16.7 |
| Compact SUV | 2.4 | 11.8 | 10.8 | 22.9 |
| Three-row SUV | 4.8 | 11.8 | 5.8 | 0 |
| Full-size SUV | 2.4 | 0 | 4.2 | 14.6 |
| Off-road SUV | 2.4 | 0 | 3.3 | 0 |
| Robotaxi | 4.8 | 17.6 | 0 | 0 |
| Model Y | 0 | 0 | 0.8 | 2.1 |
| R2 | 0 | 0 | 0 | 0 |
| Pickup | 2.4 | 0 | 12.5 | 0 |
| Work pickup | 7.1 | 0 | 4.2 | 0 |
| Van | 7.1 | 0 | 8.3 | 0 |
| Box truck | 2.4 | 0 | 1.7 | 4.2 |
| Semi | 0 | 0 | 5.8 | 0 |

## Paint

Each car uses its maker's catalogue colours. The shares are weighted for the map, because black cars vanish on its navy roads.

| | Aim | High, drawn at 10:30 am | Low, drawn at 10:30 am |
| --- | ---: | ---: | ---: |
| Clearly coloured | 40% | 61 of 135 | 30 of 75 |
| White, silver, light to mid grey | 54% | 67 | 39 |
| Black or near-black | 6% | 7 | 6 |

- **Mid grey outweighs white.** City's sun lifts silver to near-white, and an early still had four near-white sedans in one view.
- **Dark sits at 6%, not 10%,** because pickups and vans bring more black of their own. A test holds the whole High street to 10%.
- **The shares hold at any hour.** Paint is dealt in the order the hourly profile brings cars on.
- **Neighbours in a lane** share a body and paint less than 2% of the time in the test. Cars in separate lanes and ramps can still match, so a small view may show a run of one tone.

## Cost

Whole frame at 7 am on a weekday, the busiest hour, before and after:

| View | Low draws | Low triangles | High draws | High triangles |
| --- | ---: | ---: | ---: | ---: |
| Peachtree, wide | 90 → 90 | 1,567,185 → 1,565,537 | 160 → 162 | 4,378,085 → 4,393,937 |
| Connector, wide | 76 → 77 | 1,277,146 → 1,274,694 | 139 → 140 | 3,066,495 → 3,077,509 |
| Downtown, wide | 84 → 85 | 986,833 → 986,822 | 146 → 151 | 2,336,884 → 2,375,263 |
| North interchange | 134 → 135 | 1,984,344 → 1,983,508 | 211 → 212 | 6,144,096 → 6,167,149 |

Shader programs stay at 82 on Low and 97 on High, and there are no new textures. Bodies are built one per loading step, because a High body takes about 20 ms on a Mac.

## The boxy SUV

City no longer draws it. These places still do:

- East Portal traffic and its parked cars (`web/src/vignette/traffic.ts`)
- the art map's vehicle capture (`web/src/artmap/capture.ts`)
- `RoadTraffic` without a `fleet`, which only tests use
