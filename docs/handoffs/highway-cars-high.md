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
- `freeway_paths.py --check` passes: `freeway-paths.json` is what the script writes.
- Studio time on this code, on minus off (limit 0.5 ms), every run at 60 frames a second:

| Pose | Runs on / off | Car update, speed 1 | speed 30 | Frame work, speed 1 | speed 30 |
|---|---|---|---|---|---|
| Downtown, 1,500 m | 4 / 4 | +0.02 | +0.02 | +0.06 | +0.01 |
| The line, 540 m | 2 / 2 | +0.03 | +0.04 | +0.09 | +0.31 |
| The line, 150 m | 2 / 2 | +0.04 | +0.05 | +0.08 | +0.32 |
| The split, 540 m | 2 / 2 | +0.05 | +0.06 | +0.05 | +0.16 |
| West of the line, 540 m | 2 / 2 | +0.04 | +0.07 | +0.04 | **+0.63** |
| Both, 900 m | 2 / 2 | +0.05 | +0.05 | +0.09 | -0.05 |

- The west view's +0.63 ms is over the limit. Its two pairs read +0.10 and +1.17 ms, so it and the line at 540 m were
  run again at speed 30, with a longer settle: four runs on and three off (the time limit cut the last one). They read
  -0.01 and +0.04 ms. Over all runs the two views average +0.21 and +0.13 ms. The line at 150 m was not repeated.
- When a board loads or unloads, cars are dealt again. In a browser, as `east-s11` loads and unloads (six of each,
  on and off), the longest task near the deal averages 14 to 16 ms on (worst 21) against 8 to 9 ms off (worst 10).
  The longest frame gap near it is the same, 21 to 23 ms. The longest gap in the whole event is other work: 34 ms on
  and 35 ms off loading, 49 and 47 ms unloading. One unload with the switch on reached 62 ms; the worst off is 49 ms.
- 80 frames with R16 and East S1 both in their far forms at the line, day and night: the car is there, solid and
  unchanged in each (`far-forms.jpg`). East S1's full board was held back for this, since it normally loads that close.
- If East S1 fails to load altogether, the road ends at the line and cars fade out there. None drives over the gap.
- Codex reviewed it three times. The third was for the new deal. It found that a crossing car could change from
  an electric body to an ordinary one when a board loaded, and that the clipping probe crashed. Both are fixed.

## High West draws, on 6d07c56d4

This head has main at `98652dcd8`, with the Armour tidy-up and the Atlanta Terminal track. All web tests pass (4,507;
33 skipped).

| Switch on / off | Ledger peak | Most real calls in a frame |
|---|---|---|
| Marked return, day | 217 / 217 | 144 / 144 |
| Marked return, night | 217 / 217 | 167 / 167 |
| R16 loading with I-85 in view, day | 217 / 217 | 203 / 198 |
| The same, night | 217 / 217 | 196 / 198 |

- Trains are present in all of them. Programs are 97 or 98, the same on and off. The stop is 220.
- The cars add no draw to the peak: downtown's Connector layer has the same 15 batches on and off. Over 445 instants of
  one weekday it drew at most 8 on and 8 off, and 8 and 9 from a second view.
- The High street ticket at R16 is 9 draws, down from 10. The tenth was the old strip highway fleet's pickup.
  `ground-traffic.test.ts` names the nine.
- One earlier run drew 224 calls in one frame. It did not come back in six later runs on each setting. That frame, and
  the Connector layer's missing ledger entry, are in #1643.
- `busy-0700.jpg` shows three cars together at the split and at the merge, 12 frames over 3.7 s each, with 07:00 weekday
  traffic in afternoon light. It was taken on `b5795de2d`, the same car code.

## Winter 18:00 row for the High release check

From R97 on. It is the tightest High West clock found so far. On main at `c30e202ff` it goes **over the stop of 220**, with
the highway cars off and on: 239 and 241 off, 238 and 238 on. On the older main at `98652dcd8` it read 216. The ledger
peak is 217 in every run.

The rise came with #1596: three runs each gave 240, 240, 240 on `f90746c00` and 216, 218, 216 on its parent. Midtown rows
now arrive after R16, and each arrival redraws the shadows while R16 and the strip are on screen. It lasts 2 to 4 frames
a run, none slower than 22 ms on the Studio. After that both builds draw about 125, with a shadow redraw of 210 to 219
about every 10 s. Low at the same hour reads 144 and 136.

1. Window 1440 x 900, scale 1. Open
   `/?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear&speed=30&q=high&t=2027-01-12T23:00:00.000Z&cam=1000,-6900,0,53,540`
   (23:00 UTC is 18:00 in Atlanta).
2. When the strip's detail is up, wait 1.5 s, then move to x 1300, z -6150, bearing 75, tilt 53, 540 m:
   `stripTest.cityView.lookAt(1300,-6150,{bearing:75,tilt:53,distanceM:540})`.
3. Wait until R16 is mounted and the move has ended, then 16 s more. Take the highest real draw count of any frame, and the
   highest ledger total, from the move to the end. Real draws are WebGL draw calls between two animation frames, shadows
   and post passes included.
4. Check that a North Line train was drawn and that `stripTest.mosaic.areas.has('r16')`.

`stripTest` exists only in camera-test builds.

## Draws the ledger does not know

**The shadow pass.** A frame that redraws shadows asks for 90 to 102 shadow draws in this row. The ledger covers cars,
shadows and post passes with one unnamed lump of 32, and post alone is 23. It has no entry for Midtown rows that arrive
late.

At settle the ledger holds 212: strip base 29, shared 69, street 10, R16's near tiles 104. It comes close to the real 216
only because it charges the tiles for more than the view draws. So it stays flat when shadows rise. Count real draws for
High West until the shadow pass has its own entry. #1643 covers the Connector layer's part of the lump. No ceiling changes.

## Limits

- Cars past the line are sparse: about 17 over 4 km of two highways at the peak.
- Crossing cars are never the electric or work-truck bodies. Those show only while the layer has a draw to spare.
- SUVs under 12 pixels long may still share one SUV body, as on main.
- Other roads that cross near x 1820 (Buford-Spring and GA 13 ramps) still end there.
- Road cars cannot be selected or followed, so a fade never takes a card away. A test holds that.
- Low (step 4) and the deck streets (step 5) are not started.

Frames are in `docs/log/highway-cars-high/`.
