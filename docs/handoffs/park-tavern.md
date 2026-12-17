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

Base `c3c328702` against head, production builds at the stills' drive camera (13 areas High, 14 Low,
S5 mounted):

| | Triangles | Draws | Programs | Geometry MB |
| --- | --- | --- | --- | --- |
| High day | 4,338,051 → 4,339,530 (+1,479) | 127 → 127 | 96 → 96 | 254.8 → 254.9 |
| High night | 4,337,888 → 4,339,367 (+1,479) | 139 → 139 | 96 → 96 | 254.8 → 254.9 |
| Low day | 2,295,039 → 2,295,614 (+575) | 107 → 107 | 81 → 81 | 190.8 → 190.8 |
| Low night | 2,297,919 → 2,298,494 (+575) | 108 → 108 | 81 → 81 | 190.8 → 190.8 |

These are desktop-viewport close-ups, not budget entries. Low geometry is inside its 25 MB reserve on
base and head alike; `test:perf` entries are below.

PERF_TABLE

## Deploy

Run `pnpm data:bake`, rebuild `web/dist` and redeploy the static assets: the ground map changed and
S5's far form is fitted from Low's vertices. No `pnpm data` run.

## Place card (report only, nothing changed)

Over Piedmont Park the card reads "Metro Atlanta" because `placeAt` (web/src/core/places.ts) finds no
polygon there: the City's neighbourhood layer leaves the park out (checked the Tavern, Oval, Lake Clara
Meer, dog park, 12th Street meadow and the 10th Street gate against `neighborhoods.json`). Anything
within 45 km of downtown with no polygon falls back to "Metro Atlanta". The naming rule
(docs/ui-controls-brief.md) means that label for zoomed-out views, so it is wrong here. Midtown would
also be wrong by the City's polygons; "Piedmont Park" is the honest name. Suggested fix, if Sam agrees:
one park override from OSM way 208357832, checked before the neighbourhood lookup.
