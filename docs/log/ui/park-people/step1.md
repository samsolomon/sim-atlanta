# Park people, step 1: Piedmont Park

Illustrative walkers, joggers, dog walkers and cyclists on Piedmont Park's paths. All figures are invented:
no count, schedule or sensor stands behind them. They can't be selected and carry no on-screen label; About
and Key say what they are. That bikes use the park's pedestrian ways is an estimate.

## Pictures

Same camera and time, main and this branch:

![Before and after](step1-before-after.jpg)

**They read small.** From 900 m the figures are specks, and at night they are close to invisible. Two other
settings were rendered to compare. Neither is in the code.

![Density and size options, close](step1-options-close.jpg)
![Density and size options, wide](step1-options-wide.jpg)

The required times and weather, as built:

![High](step1-conditions-high.jpg)
![Low](step1-conditions-low.jpg)

The four kinds, from a dev-only camera:

![The four kinds](step1-figures.jpg)

## What was built

- 81 routes, 11.16 km, built once per board from the mapped paths (about 21 ms on the Studio, sliced).
- At the busiest hour: 276 people on High and 131 on Low, of which 23 and 11 cycle. Caps are 300 and 150.
- The count follows the hour, weekday or weekend, season, rain, snow, fog and dark.
- Reduced motion holds each figure for a minute with no stride.
- Park people and the distant downtown walkers and riders are one instanced mesh.

## Draws and memory

Main (`37610fde3`) → this branch, 2026-11-20:

| View | Low 14:00 | High 14:00 |
|---|---|---|
| Full board | 337 → 336 | 430 → 429 |
| Full board, 22:00 | 375 → 374 | 481 → 480 |
| Centennial opener | 163 → 162 | 193 → 193 |
| Piedmont, 900 m | 55 → 56 | 109 → 110 |
| Piedmont, 300 m | 50 → 51 | 82 → 83 |

The table is on the older base. Main has since gained a draw at the full board, so the budget run below
reads one higher. Shader programs are unchanged in every view. Geometry grows by at most 0.1 MB and the heap is unchanged.
Triangles at the full board rise by 29.5k on Low and 44.7k on High. The Low 22:00 board reads 2,055,237,
close under 2.06M.

## Frame time

Studio, Saturday 15:00, two passes, `?people=off` against on. Low ran at 384×692 with the CPU throttled 6×;
High ran at desktop size. Every run held 60 fps (p50 16.7 ms, p95 16.7–16.8 ms). Render time showed no
difference (Low 1.6–2.1 ms, High 1.3–2.1 ms).

| Update time, ms | off | on |
|---|---|---|
| Low, 900 m, still | 0.3–0.4 | 0.3–0.4 |
| Low, 900 m, panning | 0.9 | 1.0–1.1 |
| Low, 300 m, panning | 0.8–0.9 | 0.9 |
| High, all views | 0.8–1.1 | 0.8–1.1 |

The A16 run is the coordinator's.

## Folding the distant walkers into the kit

The condition was identical pixels at the downtown openers. The clock was held, grade was off, the UI was
cropped, and High also had post off.

- Centennial opener, Bank of America opener and Centennial close-up: identical to main on High and Low.
- Full board: **not** identical. 0.099% of pixels on High and 0.645% on Low differ, by at most 3/255, only
  where downtown's distant walkers stand. Main against main is 0.

## Budgets

`pnpm test:perf` passed all 24 entries on `972fe9308`, with no retries (2026-12-07). `pnpm test` and
`pnpm build` passed there too (2166 web tests, 1 skipped).

- High night full board: 481 calls (ceiling 495). Low full board: 337 calls, 1,702,730 triangles.
- High full board: 6,594,421 triangles (ceiling 6.85M) and 94 programs. 94 is inside the program reserve;
  this branch adds no program.
