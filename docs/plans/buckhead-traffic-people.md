# Buckhead traffic and people

28 December 2026, amended the same day with the coordinator's answers · Refs #1309 #1228 #1244 · read at main `94eece258` · design only, no code

Step 5 of the [Buckhead build order](https://github.com/samsolomon/sim-atlanta/issues/1309). Coding starts after the GA 400 geometry is fixed. Everything stays behind `__CITY_STRIP__`.

## Summary

- **No new pool.** Buckhead's surface streets join the Midtown traffic layer, GA 400 and I-85 join the Connector layer, and people join the park-people mesh. No new material, program or texture is planned.
- **The join is the tight view, and street life costs little there:** about 770 Low triangles. The stations have far more room. Lindbergh's capture used 768,121 of 1.5M Low triangles.
- **At the join and the stations, Low adds about 800 to 14,500 triangles per view and High about 5,800 to 67,000.** These are estimates. No view was rendered.
- **Cars need a second height source.** The strip only gives road heights in its sharp cells, two on Low and four on High. Buckhead station sits by a corner where four cells meet, so on Low the road would go empty 43 m north of it. Reading the coarse ground too removes that hole, and the empty road at the join.
- **Five of the six decisions are settled,** listed next. Far cars on empty-looking strip roads are being tested.

## Decisions

1. **Strip cars get their own slots.** *Approved.* Each layer shares one fixed cap across all its roads. Under the same cap, Buckhead's roads would take about 60% of Midtown's cars and 20% of the Connector's, and move every remaining car. So today's slots stay exactly as they are, and strip slots are added at the same sampling ratio, in the same meshes, with their own random seed and their own paint and body deal. That is about 49 more slots on Low and 122 on High across the whole strip.
2. **Where people go.** *Approved.* Stations, malls, Buckhead Village, PATH400, and a few on Peachtree between Buckhead Village and Lenox, all near the camera only. None on the sidewalks by the join, because Midtown's sidewalks have no walkers today.
3. **Distant trucks.** *Sam's rule stays: trucks are drawn at any distance.* The coarse ground is one unbroken mesh across the strip and stays loaded on both tiers, so a far truck on a ground-level road does get a height. On a bridge or in a cut it waits for that deck's height, as cars do. This is from reading the code. The far-car test confirmed the height source for cars on ground-level roads.
4. **The 50,000-triangle allowance doesn't cover strip cars and people.** See [below](#what-the-strip-ledger-counts). They need their own reservation.
5. **Cars far from the camera.** *Open: tested, waiting for the coordinator's choice.* Sam wants Buckhead to work like the rest of the map, and a line where cars stop would show. See [the test](#the-far-car-test). *Recommended:* draw them. They cost little, though they are barely visible. The limits and prices below are for the near-only version.
6. **Traffic signals.** *Approved.* Signals and turns go in PR 5, with generic timing, listed as illustrative in Key and About. They don't hold up the launch.

### The far-car test

A throwaway build on `samsolomon/buckhead-far-cars-test` put Buckhead's cars on the coarse ground at Midtown's and the Connector's own sampling ratios. Views are 1440 × 900 on the Studio, aimed at Peachtree on the join, tilt 53. Crops at full size: [Low](../log/buckhead-far-cars/crop-low.webp), [High](../log/buckhead-far-cars/crop-high.webp).

Mean cars in frame over 121 moments, 2:00 to 2:20 PM on Friday 20 November. Cars hidden behind buildings are counted.

| Camera distance | Low: Midtown side / Buckhead side | High: Midtown side / Buckhead side | Buckhead triangles in the still, Low / High |
| --- | ---: | ---: | ---: |
| 1 km | 0.6 / 0.9 | 1.4 / 3.0 | 356 / 1,068 |
| 2.5 km | 1.5 / 2.0 | 3.6 / 6.6 | 712 / 2,996 |
| 4 km | 4.3 / 3.1 | 10.7 / 10.0 | 1,100 / 3,756 |
| 2.5 km, from Buckhead looking south | 0 / 3.2 | 0 / 7.7 | 1,164 / 3,404 |
| 8 km, whole strip | 0 / 47.6 | 0 / 116.4 | not captured, about 18,000 / 45,000 |

- **They are hard to see.** At 1 km a car is a small mark on Peachtree. At 2.5 and 4 km it is a few pixels. With and without look almost the same.
- **They cost little at the join:** at most 2 draws on Low and 4 on High in those stills.
- **The gap also runs the other way.** When the camera moves into Buckhead, R16 unloads and the cars on its roads go too. With far cars on, Buckhead has traffic and the first 800 m of Midtown has none. That happens with or without this change. Matching the two sides needs far cars on R16's far form as well, which is a separate piece of work.
- **Limits of the test.** Every road sits on the terrain, GA 400 and bridges included, because the strip still paints them there. There are no signals. High uses Low car bodies. No night view, frame time, memory or phone was tested.

### What the strip ledger counts

Read from the code at `94eece258`. The live ledger is `web/src/city/tiles/`. `web/scripts/tiles/session.ts` is the older study.

| Charge | Where | Covers cars or people? |
| --- | --- | --- |
| `shared`: a fixed 150,024 triangles, 32 draws and 10 MiB, plus rail, strip trains, far forms and the rim | `sharedCost` in `bridge.ts`, charged once in `prepare()` | Not by name. It is one number, never measured or split |
| `near/<row>`, for R16 and the east rows | `driver.ts`, from `measure(area.group)` | No. Cars and people are added to the scene, not to a row's group |
| `strip-base`, `children`, `indices`, `style/…`, `layer/…` | `runtime.ts`, from the files' own sizes | No. Ground, buildings, near trees and paint only |

- **The 50,000 exists only in the study.** `admitBase` in `session.ts` adds three unnamed passes: 50,000 triangles, 8 draws and 2 MiB, then 100,000, 12 and 4 MiB, then 24, 12 and 4 MiB. They add up to the live lump exactly. Its comment lists moving agents, shadows and post passes in that order, but no code ties the first pass to agents.
- **Today's cars and people could already fill it.** On Low, 96 cars at about 383 triangles and 150 people at 176 come to about 63,000 at their caps, before buses, streetcars or trains. On High, 300 people alone come to 52,800.
- **The budget check can't see them.** `join-budget.mjs` reads the ledger's total, so strip cars and people would pass it without being counted.

So strip cars and people need a charge of their own, `street`, sized to the largest view below:

- **When:** taken when the strip's near cells load, and before they do, because near trees fill whatever room is left. Released with those cells, before R16 loads.
- **At the join:** the 766 Low triangles come out of the 22,099 left.
- **If far cars are accepted:** their part is held at the join as well, so it needs pricing there.

## How it works today

| Layer | Low / High cap | Where |
| --- | ---: | --- |
| `ConnectorTraffic` | 48 / 120 | Freeways and ramps |
| `ArterialTraffic` | 24 / 60 | Downtown streets |
| `MidtownArterialTraffic` | 24 / 60 | Midtown, Brookwood and R16 streets |
| `ParkPeople`, drawn by `StreetFigures` | 150 / 300 in view | Parks and the Eastside Trail |

- **A car's place is a function of the clock.** Slots, lanes and phases are fixed when a layer is built, so pausing or reversing time gives the same cars.
- **A layer is rebuilt when a row mounts or unmounts.** An unmount can wait up to 15 s for the camera to rest.
- **A car needs a road height at both axles and its centre.** With none, it is not drawn.
- **There is no traffic on neighbourhood streets anywhere in City,** so the strip leaves them empty too (132 km of residential road).

## Paths

Lengths are centreline kilometres inside the strip mask, from the pinned Overture release 2026-11-18.0. Daily volumes are FHWA HPMS 2024, both directions together.

| Path | Length | Daily volume | Treatment |
| --- | ---: | ---: | --- |
| GA 400 | 9.4 km | 81,800–141,000 | Connector layer, on the road kit's lanes |
| I-85 | 4.0 km | 144,000–204,000 | Connector layer |
| Buford-Spring Connector | 3.4 km | 88,800 | Connector layer |
| Ramps | 8.7 km | up to 27,600 | Connector layer, with a flow for each ramp |
| Peachtree Road | 8.8 km | 36,000–38,500 | Midtown layer, one path across the join |
| Piedmont Road | 8.8 km | 34,600–44,500 | Midtown layer, one path across the join |
| Lenox Road | 5.7 km | 34,800 | Midtown layer |
| Roswell, West Paces Ferry, Sidney Marcus, Roxboro | about 7.9 km | 16,300–40,600 | Midtown layer |
| East Paces Ferry, Pharr, most of Lindbergh Drive, Phipps Boulevard, Wieuca | about 7.6 km | none matched | Hold until a volume is found |
| Sidewalks | 84.4 km | none | People, in the chosen places only |
| PATH400 | about 5.0 km | none | Walkers and cyclists |
| Parking aisles | 53.1 km | none | Parked cars at Lenox and Phipps only |

- **GA 400 lanes and ramps.** The road kit must supply, for each carriageway, the lane lines, their direction and joins, and the tread height it draws. Traffic must not guess lanes from map centrelines. The traffic code's own freeway ribbons stop at z −6845 and hold only the two I-85 ways past the join. `ConnectorTraffic` uses one volume for everything, so each ribbon needs its own.
- **Interchanges.** The route builder makes one path for every combination of forks. Count paths before building the GA 400 and I-85 stack, since each carries its own height profile.
- **Lenox and Phipps parking.** Moving cars stay on public roads. Parked cars use the inferred surface-lot bays. The strip packets contain no cars today. The Phipps model has its own cars, and Lenox has a few on High, so skip those decks.
- **Station access.** People walk from the nearest sidewalk to a mapped entrance and turn back there. They don't stand on platforms until the station owner supplies a floor height.
  - Lindbergh has the most mapped sidewalk: 3.8 km within 300 m.
  - Buckhead has a mapped below-street walkway of about 138 m at (2206, −10448).
  - Lenox has walkways above and below street level at (3219, −10270) and (3158, −10330).

### Roads that leave the ground

These spans get no height from the terrain. Traffic on them waits for each deck's drawn surface. Until then a path ends before the span and fades out. Garson and the western Lindbergh Drive deck are already drawn in `tiles/north-crossings.ts`, so they only need to share their heights.

| Road | Near | Length |
| --- | --- | ---: |
| Peachtree over GA 400 | 2227, −10412 | 156 m |
| Lenox over GA 400 | 2017, −10897 | 159 m |
| Lenox Road, below grade | 2590, −10880 | 115 m |
| Lenox Road at the station | 3080, −10145 | 92 m |
| Piedmont | 2287, −7033 and 2311, −6734 | 162 m and 68 m |
| Lindbergh Drive | 3060, −7425 and 1999, −7469 | 105 m and 45 m |
| Peachtree | 221, −7082 | 59 m |
| Garson, Cheshire Bridge | 1924, −7244 and 3454, −6555 | 34 m and 71 m |

## Standing on the ground and decks

One sampler answers for every strip road. It takes the road's own ID, never just x and z, so a car on GA 400 can't jump to Peachtree above it.

1. **On a deck or in a cut:** the height comes from the deck owner's drawn surface.
2. **On the ground, in a sharp cell:** `RailArea.groundAt`, which reads the triangles on screen. It already refuses bridges and tunnels.
3. **On the ground, in a coarse cell:** a small new sampler over the coarse ground, used only while that ground is what's drawn.
4. **Anywhere else:** no height, so no car.

Four details matter:

- **Heights must refresh whenever cells change.** The traffic layer remembers "no road here", so without a refresh a newly loaded cell stays empty. The existing `refreshHeights` does this, and only cars in view are sampled again.
- **Bounds and clip planes must reach the strip mask,** behind the flag. Keep four planes per layer, or High compiles a new program.
- **Signal posts also sample height once,** and are dropped if there is none. Strip signals must be placed per cell, as cells load.
- **People sample height once, when their route is built.** Build routes per cell, and rebuild a cell's routes when it changes between sharp and coarse.

## Near the camera only

| | Low | High |
| --- | --- | --- |
| Cars | Within 800 m | Within 1,200 m, using the Low body past 400 m |
| People | Within 600 m, at most 40 in view | Within 900 m, at most 100 in view |
| Spacing of people at the busiest hour | One per 100 m | One per 50 m |
| Parked cars | Within 500 m, at most 12 | Within 500 m, at most 12 |
| Strip-wide view, past about 2,200 m | None, unless far cars are accepted | None, unless far cars are accepted |

Distances are from the point the camera looks at. Today's fade works only at the ends of a path, so fading cars at this limit is new logic. It can reuse the same per-car opacity, with no new program. Trucks follow Sam's rule and don't stop at the limit. The 40 and 100 limits apply to strip people only and sit inside the existing 150 and 300.

## Price per view

**Measured:** triangles per model, from the geometry builders. Low cars are 356–389, High cars 1,495–2,722 and a person 176. **Estimated:** every count and total. Cars are the busiest-hour number within the limits above at today's sampling ratios, rounded up for each layer. Averages used are 383 per Low car and 2,130 per High car. High cars past 400 m count as Low cars. Trucks past the limit are not included. Many will be off screen. People are at the limits above, except mid-strip, where 8 and 20 on PATH400 are my guess.

| View | Low: cars / people / parked | Low triangles | High: cars / people / parked | High triangles |
| --- | ---: | ---: | ---: | ---: |
| Join, on Peachtree | 2 / 0 / 0 | 766 | 6 / 0 / 0 | 5,792 |
| Lindbergh | 5 / 40 / 0 | 8,955 | 38 / 100 / 0 | 39,142 |
| Buckhead station | 11 / 40 / 0 | 11,253 | 38 / 100 / 0 | 46,130 |
| Lenox | 6 / 40 / 12 | 13,778 | 28 / 100 / 12 | 62,725 |
| Phipps | 8 / 40 / 12 | 14,544 | 29 / 100 / 12 | 66,602 |
| GA 400 mid-strip | 8 / 8 / 0 | 4,472 | 33 / 20 / 0 | 23,147 |
| Strip-wide | 0 / 0 / 0 | 0 | 0 / 0 / 0 | 0 |

The far form is nothing: past the near limit there are no cars or people, only the painted road.

| Other cost | Estimate |
| --- | --- |
| Draws, Low | Up to 12 at a station (one per car body in view, one for people), up to 2 at the join. Zero for bodies already on screen. |
| Draws, High | Up to 13 car bodies per layer, 3 Low bodies per layer for cars past 400 m, plus 1 for people, so at most 33. Zero for bodies already on screen. |
| Programs, textures | 0 and 0, if clip planes and the fade setting stay the same. Parked cars need a check, below. |
| Instance buffers | About 8 KB Low and 20 KB High, counting both copies |
| Height profiles | About 8.5 bytes per metre of lane: up to about 1 MB if every matched road is driven both ways, more if interchange paths repeat |
| Road and path data | Not baked yet. Expect under 100 KB. |

- **Triangles.** The largest Low view, 14,544, fits the 22,099 left, but not after the 18,000 the [track-first plan](https://github.com/samsolomon/sim-atlanta/blob/samsolomon/buckhead-plan/docs/plans/buckhead-track-first.md) gives to track. That sum matters only if both peak in the same view as the baseline. Lindbergh's capture suggests they don't: 768,121 triangles and 115 draws on Low, 1,128,011 and 129 on High. Buckhead, Lenox and Phipps have no such capture.
- **Draws.** The baseline leaves 16, and the track-first plan gives traffic and people 4 of them. A station view could need 12 on Low or 33 on High, so it depends on the same point: Lindbergh's capture leaves 105 on Low and 91 on High. The join needs at most 2 on Low, usually none, because Midtown's cars are already on screen.
- **High is under the 72,000 target in every view,** with every moving car kept. Phipps was 108,530.
  - **Dropping interiors and undersides isn't enough.** I counted the triangles no camera above 12 degrees can see. They are 3–8% of a High car, and 11–21% of a van or truck. Removing them past 400 m saves about 2,600 at Phipps, which would still be about 77,000 with no parked cars at all.
  - **Using the Low body past 400 m saves about 42,000.** It is the car Low already draws, so it needs no new model. At 400 m a car is about 27 pixels long on a 900-pixel-high screen. The coordinator approved this if PR 3 passes the stills gate below.
  - **Parked cars stay at 12.** If stills call for a further cut, each parked High car saves about 2,430.
- **Few cars on Low.** Two to eleven is what Midtown's ratio gives. If stills look empty, each extra Low car costs about 383 triangles.
- **Cut in this order if needed:** parked cars, then people on High, then people on Low. Don't cut cars below Midtown's density.

## Crossing the join

R16 and the strip's sharp cells are never loaded together. Whichever side the camera is on, the other side has no sharp ground, so without the coarse sampler traffic would stop at z −6500. The launch checklist forbids that.

- **Looking north from R16,** cars use the strip's coarse ground.
- **Looking south from the strip,** check whether R16's far form can seat cars the same way. City already reads a height from it for the camera.
- **Peachtree and Piedmont are one path across the line.** Their shape must come from fixed data, not from whichever row is mounted. Otherwise the path changes length when R16 unloads and every car on it jumps. The layer must also still build with no Midtown row loaded.

## Truth tiers

| Item | Tier |
| --- | --- |
| Moving cars, people, parked cars: presence, place, look | `illustrative` |
| HPMS volume | `reported` at source, `inferred` once split by direction and hour |
| Road shapes and directions | `reported` |
| Parking bays, hidden grades, ramp lane counts | `inferred` |
| Signal timing | `illustrative`, only at mapped signals |

None of this gets an on-screen label, and none of it can be selected. Key and About already describe car traffic and walkers. Add parked cars when they ship. The crowd follows hour, season and weather. Traffic follows the hour only, as it does everywhere else.

## Follow and reversal checks

Road cars and people can't be followed. These checks protect trains, buses and the camera.

1. Follow a Red and a Gold train north and south across the join with traffic on. Follow and the card stay, no car appears on the track, and no frame stalls when the layers rebuild.
2. Cross z −6500 and −6520 back and forth four times. No car doubles, jumps or changes colour, and the same clock gives the same cars.
3. Turn back before a cell or R16 finishes loading, and while a rebuild waits. No car floats, sinks or stays behind on unloaded ground.
4. Run the clock backwards, pause it, and run at 30×.
5. Switch Low to High to Low during a load. One layer remains and the old buffers are freed.
6. Make a cell fail to load. Its roads stay empty and recover on retry.
7. Watch the north, east and west edges for half vehicles and for people ending in the open.
8. Check that GA 400 cars pass under Peachtree and Lenox, and that both branches of each fork carry traffic.
9. With reduced motion, people stand still.
10. At night on High, headlight pools stay under their limit of 640 with the strip's extra cars.
11. With the strip off, every existing slot is unchanged and `CHECK_STRIP_OFF=1` passes.

## Pull requests, in order

All are flag-off. None starts until the lead says the GA 400 geometry is fixed, although 1 to 3 don't use it.

| # | Change | Depends on |
| ---: | --- | --- |
| 1 | Road, sidewalk and parking paths from the pinned archive, with HPMS volumes, a signal extract and a contract test. List every rejected road. | Nothing |
| 2 | The height sampler: sharp cells, coarse cells, and an empty slot for decks. Refresh on cell changes. | Strip runtime owner's agreement |
| 3 | Append strip slots with their own seed and deal, give each road its own flow, use the Low body past 400 m on High, fade cars at the distance limit, and add the `street` charge. Test that a hash of every Midtown and Connector slot (road, phase, body, paint) is unchanged with the strip on | 2 |
| 4 | Cars on ground-level Peachtree, Piedmont, Roswell, West Paces Ferry, Lenox and Sidney Marcus | 1, 2, 3, decision 5 |
| 5 | Signals and turns on those roads, with posts placed per cell. Add them to Key and About as illustrative | 4 |
| 6 | Peachtree and Piedmont across the join, both ways | 4 |
| 7 | Cars on the decks and cuts listed above, one owner's decks at a time | 4, GA 400 road, track crossings |
| 8 | GA 400, I-85 and ramp traffic | 2, 3, GA 400 lanes and treads |
| 9 | People at Lindbergh, Buckhead Village and PATH400, and a few on Peachtree from the Village to Lenox | 1, 2 |
| 10 | People at the Buckhead and Lenox entrances | 9, both stations placed |
| 11 | Mall people and parked cars | 9, Lenox Square and Phipps placed |
| 12 | Combined check: density floors, day and night, weather, edges, budgets | All |

**Stills gate for PR 3.** The switch to the Low car body on High must not be visible. Take matched High stills of the same cars with the camera 400, 500 and 600 m from them, at 2560 × 1440, in daylight and at full night. Take each one twice, with the High body and with the Low body, at the same clock and camera. Compare them at full size. If the switch shows, move it farther out and price the views again. PR 3 doesn't merge until this passes.

**Where PR 1's data lives.** Put it in its own file under `web/src/city/tiles/`, imported only behind the flag. The strip-off scan already rejects anything from that folder in a visitor build. That needs a rebuild but no new strip bake or pin, because the ground doesn't change.

**Parked cars need care in PR 11.** The shared car material lights every headlight at night. Parked cars need a lamps-off value, which edits that shader. Prove the program count stays level and the visitor build doesn't change, or leave parked cars out.

Set the density floors in the [expansion checklist](../expansion-checklist.md) before looking at PR 4's result.

## What I could not determine

- **Real cost.** Nothing was built, rendered or timed. Draws, heap and frame time are unmeasured.
- **GA 400 lanes, ramps and heights.** The road owner's branch has no commits past main yet.
- **Exact car counts.** My road-to-volume match is looser than `arterials.py`, which also requires matching names and road class. Fewer roads may pass. About 2.4 km of GA 400 and 1.2 km of I-85 found no volume. Ramp volumes are partial.
- **Today's exact sampling ratios.** I worked them out from road lengths and volumes without signal delays: about 3% Low and 8% High in Midtown, 2% and 4% on the Connector.
- **Traffic signals.** The pinned archive has no signal points. Midtown's came from OpenStreetMap. The strip needs its own extract, and I did not price signal posts.
- **Entrances.** Which mapped walkways are station entrances, and their floor heights.
- **Whether the coarse ground can seat a car well.** Its height error against the painted road was not measured.
- **How empty Low looks.** That needs stills.
- **Buses.** They come last in the build order and are not priced here (#1152).
