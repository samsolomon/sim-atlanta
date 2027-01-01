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

Mean High cars drawn over an hour, before and after. The most at once is 120 both before and after.

| All boards | Peak (7:00) before | after | 03:00 before | after |
|---|---|---|---|---|
| Connector and ramps | 53.6 | 47.3 | 14.1 | 12.9 |
| I-20 | 30.0 | 22.0 | 6.7 | 9.2 |
| I-75 north-west | 13.8 | 12.2 | 3.8 | 2.8 |
| I-85 to the line | 13.7 | 11.4 | 2.1 | 2.2 |
| Past the line | 1.8 | 17.4 | 0.2 | 3.4 |

The cap did not move, so the cars past the line come out of the other roads. Two cases thin more:

- R16 unloaded: I-20 goes from 26.5 to 12.4 at the peak and from 6.8 to 1.6 at 03:00.
- Only downtown loaded: the Connector goes from 114 to 97 before the strip loads, and to 82 after.

## Checked on ba318acee

- All web tests pass (4,431; 32 skipped), and so does `web/scripts/tiles/traffic-clipping.mjs`.
- 200 frames on release 91's data: the followed car is there, solid and unchanged in each.
- 96 programs with the switch on and off. Draws rise by 0 to 3 in five poses (0 at City (1000, -6900),
  the pose near High's draw limit). The most triangles added in a pose is 7,348.
- Codex reviewed it twice. All five findings were confirmed and fixed; the last two fixes have tests or a
  type check but no third review.

## Limits

- No picture shows R16 and East S1 both in their far forms with the line on screen: East S1 loads as the
  camera gets that close. A test covers that case.

- Cars past the line are sparse: about 17 over 4 km of two highways at the peak.
- Other roads that cross near x 1820 (Buford-Spring and GA 13 ramps) still end there.
- Road cars cannot be selected or followed, so a fade never takes a card away. A test holds that.
- Low (step 4) and the deck streets (step 5) are not started.

Frames are in `docs/log/highway-cars-high/`.
