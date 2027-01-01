# Highway cars past x 1820, High (step 3)

Refs #1484, #1309, #1244. The plan is `docs/plans/highway-cars.md`.

High's highway cars now drive past x 1820 onto I-85 and GA 400, and back, as the same cars. It is off for
visitors: a camera-test build with `?east=1&groundTraffic=1&freewayTraffic=1&q=high` turns it on.

## How it works

- `web/src/city/tiles/freeway-traffic.ts` joins downtown's five lanes each way to the strip's. It deals
  those cars once, for the whole board, so a car keeps its clock, model and paint while boards load.
- A car's lane decides its road. Two of the five lanes each way are GA 400's: 40 to 42 % of these cars,
  against 41 % reported (84,100 of 204,000 vehicles a day).
- They join downtown's own layer first in line. There is no second highway fleet or hand-over now.
- With the camera at the line, the row to the west (R16) is unloaded. Cars cross its far deck on that
  deck's own triangles, so they don't fade at the line.
- A car dissolves over 18 m only beside a stretch that is not drawn.
- `pipeline/scripts/freeway_paths.py` writes the ten lanes (38 KB). It spreads each sideways shift over 60 m.

## Cars on each road

Downtown keeps main's count. Cars past the line are extra: at most 24 of them, and 144 cars in all. Mean High
cars drawn over an hour, with Atlanta's own hourly traffic:

| All boards | Peak (7:00) off | on | 03:00 off | on |
|---|---|---|---|---|
| Connector and ramps | 53.6 | 53.6 | 14.1 | 13.7 |
| I-20 | 30.0 | 30.1 | 6.7 | 6.7 |
| I-75 north-west | 13.8 | 13.6 | 3.8 | 3.7 |
| I-85 to the line | 13.7 | 14.1 | 2.1 | 1.9 |
| Past the line | 1.8 | 16.7 | 0.2 | 1.7 |

- A test holds every road within 2 of main, for four sets of loaded boards, at 7:00 and 03:00, with
  Atlanta's own hours. The worst is 1.7, the Connector with R16 unloaded; with every board loaded it is 0.4.
- The most at once is 144, over a week in 19-second steps, for six sets of boards at full demand.
- `balance()` does this. A crossing car takes the place of a car on its own lane, and other lanes get cars back
  where a road or a square kilometre would be short. This happens when boards load, as on main, not while a car drives.
- `SEED` in `freeway-traffic.ts` was chosen from 36 deals: it hides no crossing car behind another in the rush
  and leaves the widest gaps. Changing the lanes or the cap may need a new one; the tests say so.

- `owns()` knows the crossing lanes where R16's edge cuts them short. Further south a board deals those lanes many
  more cars than the crossing ones, so they stay ordinary there and `balance()` counts both.
- Only cars on the strip skip the layer's clip planes (`edgeZ`). Cars on I-20's eastern rows are cut with their row.

## Checked on 1ff9a79ec

- All web tests pass (4,462; 32 skipped), CI is green, and so is `web/scripts/tiles/traffic-clipping.mjs`.
- 200 frames on release 92's road files, without the UI: the followed car is there, solid and unchanged in each.
- Smallest gap between two bodies, edge to edge, within 150 m and over a full day: 8.1 m at the split, 15.0 m at
  the merge.
- Browser check as the I-20 row `east-s11` unloads: three cars were past the clip edge, two of them in view. With the
  first version's edge they stayed on the row's stand-in road; now they are cut (`row-unload.jpg`).
- 96 programs with the switch on and off. Draws rise by 0 to 2 in five poses. The most triangles added is 4,476.
- Studio time, on minus off (limit 0.5 ms), every run at 60 frames a second:
  - At the line, two pairs a speed: car update +0.03 ms at speed 1 and +0.04 ms at speed 30. Frame work is within
    0.04 ms, which is noise.
  - Downtown at 1,500 m (3.8 million triangles, the heavier view), speed 30, five pairs: car update +0.05 ms, frame
    work +0.14 ms. The first pair alone read +0.51 ms; the four repeats average +0.05 ms.
  - Downtown, speed 1, three runs each: car update +0.03 ms, frame work within noise.
  - These runs were on 7238bdd30. Later changes touch the deal and one shader value, not the work of a frame.
- When a board loads, cars are dealt again. In Node that is two steps of about 10 and 8 ms, in separate frames,
  against one of 2 ms with the switch off. Neither has been timed in a browser.
- Codex reviewed it three times. The third was for the new deal. It found that a crossing car could change from
  an electric body to an ordinary one when a board loaded, and that the clipping probe crashed. Both are fixed.

## Limits

- No picture shows R16 and East S1 both in their far forms with the line on screen: East S1 loads as the
  camera gets that close. A test covers that case.

- Cars past the line are sparse: about 17 over 4 km of two highways at the peak.
- Crossing cars are never the electric or work-truck bodies. Those show only while the layer has a draw to spare.
- SUVs under 12 pixels long may still share one SUV body, as on main.
- Other roads that cross near x 1820 (Buford-Spring and GA 13 ramps) still end there.
- Road cars cannot be selected or followed, so a fade never takes a card away. A test holds that.
- Low (step 4) and the deck streets (step 5) are not started.

Frames are in `docs/log/highway-cars-high/`.
