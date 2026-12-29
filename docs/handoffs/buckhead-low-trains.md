# Low North Line trains · 29 December 2026

Refs #1309. Track owner, `samsolomon/buckhead-low-trains` from `98f7217f3`. The lead owns review and publication. Rebuild the web app and refresh the downtown transport bake before release because its source fingerprint covers all of web/src. No strip data change.

## Architect review

Low keeps three full passenger sets. Armour’s four stored pairs and shunt stay in their existing yard draw with a separate 6,200 triangle allowance. The bridge passes its tier separately so disabling Armour cannot change train detail. High retains the previous ranking, selected train priority, distant cars, boxes and 98,312 triangle allowance. The visitor build leaves the strip off.

Low-squares confirmed **84,232 reserved triangles, saving 14,080**. Count 9,216 for track, three full sets at 14,024, 49 × 6 × 64 distant, a 14,024 ghost and 104 markers. Relative to the old two distant forms, Low saves 166 triangles per former distant car and spends 40 more per former box. The new body needs 7,680 attribute bytes before GPU duplication, down 22,800. The same 312 instance slots need 24,960 bytes. One distant draw replaces up to two. No new program, texture or change to the draw or byte reservation.

## Product design review

Measure to the nearest car in 3D. Enter full detail within 900 m and leave at 1,000 m. A challenger must be over 50 m closer to displace an incumbent. No exceptions for stations, selection or Follow on Low. The fourth train gets the simpler body and keeps its length, transforms, hit targets, lighting and card. Even an overflow beyond 52 sets draws in additional blocks and may exceed the reservation.

## Rush-hour count

Run `NORTH_RUSH=1 pnpm --filter web exec vitest run src/city/tiles/north-rush.test.ts` with staged rail data. Sampled every second from 06:00–10:00 and 15:00–19:00 EST on Friday 8 January 2027, 28,800 samples. Both Red and Gold directions ran through the normal schedule, turnback and car placement code. The sweep tests plan disks at car centres and circle intersections, an upper bound for any camera altitude. The same maxima held at 850, 900 and 1,000 m.

| Period | Peak passenger sets | With yard stock | Fourth set from Lindbergh | Fourth set from Armour |
| --- | ---: | ---: | ---: | ---: |
| Morning | 2 | 7 | 963.08 m | 15.55 m |
| Evening | 3 | 8 | 958.85 m | 15.55 m |

No fourth passenger set occurred anywhere on the rendered North Line. Three overlapped at 18:47:55. The last two columns include illustrative stock and use horizontal distances from (2024.54, −7615) and (2223, −6677). In the [08:00 yard still](../log/buckhead-low-trains/yard.webp) the fourth pair was 326.42 m from the camera at `cam=2223,-6677,0,48,330`. Those five pairs never enter the three-slot competition. Recheck after northern route extensions or feed changes. Live bunching can exceed the timetable sample.

## Verification

[Matched side views](../log/buckhead-low-trains/panes.webp) show the two approaches to a 970 m orbit. [Live switch](../log/buckhead-low-trains/switch.mp4) shows one outward transition in each light, six cars throughout. Both use x 1431.77 z −6502.81, tilt 58°, clear Low 1280 × 720, 14:02:22 and 21:09:22 EST on 8 January 2027. Bearing −62° for the stills and −30° for motion. The camera-test build exposed the clock and form to an observer. Timetable motion at 12 samples/s took the nearest car from 970.14 to 1,032.19 m. The last full sample rounded to 1,000.00 m and the next was distant at 1,001.30 m. Programs held at 82.

The three 3.8 m panes break the long white streak. In the same side view the sum of positive minimum RGB channel values above 65 across a 299 × 34 train crop was 19,997 full and 22,027 distant (+10%). Over ten frames on either side of the crossing the receding train crop averaged 17,809 then 16,728 (−6%, previously −17%). These poses and distances differ.

### Cab review

[Approach and departure clip](../log/buckhead-low-trains/lamps.mp4) and [adjacent frames](../log/buckhead-low-trains/lamps.webp) show the requested Low camera at `1431.77,-6502.81,-30,58,970`. The right column magnifies 20 × 20 pixels around the visible cab. From the 21:09:22 EST clock, the northbound tail crossed 1,000 m at 21:09:25.922 and the next southbound head crossed 900 m at 21:17:39.675. Both kept all six cars. The previous single lamp almost vanished. Merging the two upper side panels paid for the angled windscreen and separated white or red lamps within 64 triangles.

Replaying the last 16 pre-switch timestamps after each transition held the opposite form by hysteresis. Each pair therefore has identical train and camera positions. Across the 9 × 9 cab crop, sum the positive excess of the smaller red and green channel over 50. The approaching distant cab rose from 119 to 1,905 versus 1,653 full (+15%, about one bright pixel). The receding distant cab measured 1,664 versus 1,630 full (+2%). Red excess above green plus 50 at the tail averaged 70 versus 75 full. Individual lamps still vary with pixel coverage. Across the train crop the distant form averaged 4.4% dimmer approaching and 2.7% dimmer receding, down from 12.3% and 9.9% respectively.

Locked 07:18–07:21 EST. Six focused suites passed 77 tests including the staged Armour approach, rush count, route intervals, North Line geometry, batches and runtime. TypeScript and `CHECK_STRIP_OFF=1 pnpm --filter web build:app` passed, 37 outputs with zero leaks. Browser study used the [second pin from bake 1](strip-repin.md). The local off build lacks art map and both transport bakes. Do not deploy it. The browser logged Lake Clara Meer pipeline and unknown colour warnings. No phone, High render or frame timing claim.

## Combined acceptance pending

The track owner will audit both tiers of the strip-on second bake with final rail before pinning. The bake owner must also repeat that bake. The station wiring review needs day and night transitions at 800–900 m, rain, fog and storm at both stations, Low day far forms, and the combined stations, roads and trains performance run.
