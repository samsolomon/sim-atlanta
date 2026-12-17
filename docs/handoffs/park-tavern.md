# Park Tavern and the southeast corner of Piedmont Park

Owner: park-tavern worker, branch `samsolomon/park-tavern`. State: ready for review and Sam's look.
The coordinator owns the merge. Do not deploy from this branch.

[Sources, estimates, lighting and plan differences](../landmarks/park-tavern.md) ·
[Before and after stills with camera URLs](../log/park-tavern/README.md)

## What changed

`web/src/city/park-tavern.ts` splits OSM way 181972288 into one mass each for the cottage, bell tower,
hall, side wing, tent, pavilion and covers, all drawn into S5's building mesh on High and Low. The lawn
and tent floor are ground paint.

## Numbers

Base `c3c328702` against head `2f1e2618d` (before merging main), production builds at the stills' drive
camera (13 areas High, 14 Low, S5 mounted):

| | Triangles | Draws | Programs | Geometry MB |
| --- | --- | --- | --- | --- |
| High day | 4,338,051 → 4,339,678 (+1,627) | 127 → 127 | 96 → 96 | 254.8 → 254.9 |
| High night | 4,337,888 → 4,339,515 (+1,627) | 139 → 139 | 96 → 96 | 254.8 → 254.9 |
| Low day | 2,295,039 → 2,295,680 (+641) | 107 → 107 | 81 → 81 | 190.8 → 190.8 |
| Low night | 2,297,919 → 2,298,560 (+641) | 108 → 108 | 81 → 81 | 190.8 → 190.8 |

After merging main (`25ebc4197`, with snow), a head-only render at `bc6d3e56c` gave the same triangles,
draws and programs in all eight views, and a High snow view drew cleanly (76 draws, 96 programs).

These are desktop-viewport close-ups, not budget entries.

`test:perf`, timed lock, both exit 0. No entry moves in draws, programs or geometry at 0.1 MB. The three
walk and seam entries are base `c3c328702` against `7133a4f03`; `high-night-board` was rerun with
`PERF_QUERY='&east=1'` against the build at `2f1e2618d`. That is a board-distance row (12 areas, +36
triangles): it does not cover the near build, which the close-up table and `high-east-walk` do. The High
sweep's worst step frame read 50 ms on base and 66.7 ms on head in a passing run with 0 retries; another
worker ran other jobs on the machine around 22:57, during the run.

| Entry | Triangles | Draws | Programs | Geometry / peak MB |
| --- | --- | --- | --- | --- |
| `high-night-board` `&east=1` | 5,920,374 → 5,920,410 | 479 → 479 | 94 → 94 | 212.6 → 212.6 |
| `low-east-walk` | | 68 → 68 | 81 → 81 | 189.2 / 189.6 → 189.2 / 189.6 |
| `low-east-seams` | | 35 → 35 | 81 → 81 | 172.1 / 201.3 → 172.1 / 201.3 |
| `high-east-walk` | | 85 → 85 | 97 → 97 | 276.6 / 278.4 → 276.6 / 278.4 |

The ground audit (`pnpm audit:ground`) was not run.

High programs stay where they were inside the reserve. Low geometry at the S5 close-up is above 165 MB on
base and head; the 641 added triangles do not show at 0.1 MB and nothing was removed to offset them. That
is the coordinator's call under the reserve rule.

## Deploy

Run `pnpm data:bake`, rebuild `web/dist` and redeploy the static assets: the ground map changed and
S5's far form is fitted from Low's vertices. No `pnpm data` run.

## Place card (report only, nothing changed)

Checked against `origin/main` at `25ebc4197` (the place-card toggle merged there changes how the card
opens, not what it names). Over Piedmont Park the card reads "Metro Atlanta" because `placeAt`
(web/src/core/places.ts) finds no polygon: the City's neighbourhood layer leaves the park out (checked
the Tavern, Oval, Lake Clara Meer, dog park, 12th Street meadow and the 10th Street gate against
`neighborhoods.json`), and anything within 45 km of downtown with no polygon falls back to that name.

What the rules say: the card names the City neighbourhood polygon under the camera centre, and reads
"Metro Atlanta" past neighbourhood zoom (docs/ui-controls-brief.md). They name neither Midtown nor
Piedmont Park here. My recommendation, for Sam: show "Piedmont Park", with one park override from OSM
way 208357832 checked before the neighbourhood lookup. "Midtown" would contradict the City's polygons.
