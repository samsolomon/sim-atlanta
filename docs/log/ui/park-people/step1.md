# Park people, step 1: Piedmont Park

Illustrative walkers, joggers, dog walkers and cyclists on Piedmont Park's paths. All figures are invented:
no count, schedule or sensor stands behind them. They can't be selected and carry no on-screen label; About
and Key say what they are. That bikes use the park's pedestrian ways is an estimate.

## Pictures

Same camera and time, with and without the park people:

![With and without](step1-before-after.jpg)

**They read small.** From 900 m the figures are specks, and at night they are close to invisible. The first
build read nearly empty, so the coordinator chose option B, twice as many people at life size (2026-12-07,
after Sam asked for a lot more). It is what is built. The sheets that decided it:

![Density and size options, close](step1-options-close.jpg)
![Density and size options, wide](step1-options-wide.jpg)

The required times and weather, as built:

![High](step1-conditions-high.jpg)
![Low](step1-conditions-low.jpg)

The four kinds, from a dev-only camera:

![The four kinds](step1-figures.jpg)

## What was built

- 81 routes, 11.16 km, built once per board from the mapped paths (about 21 ms on the Studio, sliced).
- At the busiest hour: about one person per 20 m of path on High and per 40 m on Low, some 560 and 280 in
  the park. At most 300 and 150 are drawn in view. At the 900 m camera on Saturday at 15:00, 214 are
  drawn on High and 60 on Low.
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

**Galaxy A16** (coordinator, Low, Saturday 15:00, 900 m camera, two passes each, `fps10s` as reported):

| Build | still, off | still, on | pan, off | pan, on |
|---|---|---|---|---|
| First density | 85.9 / 84.7 | 84.5 / 85.5 | 79.4 / 80.7 | 79.7 / 79.9 |
| Twice as many (shipped) | 84.1 / 85.2 | 84.1 / 83.6 | 80.1 / 78.9 | 79.2 / 78.7 |

Calls go 55 → 56 still and 54 → 55 panning. Geometry is flat at 155.9 MB. The worst stalls after ready are
300–456 ms with or without. The coordinator's reading: twice as many costs nothing measurable.

**Studio**, shipped density, two passes, `?people=off` against on. Low ran at 384×692 with the CPU throttled
6×; High ran at desktop size. Every run held 60 fps (p95 16.7–16.8 ms). Update time varies run to run by
more than the people add: Low panning at 900 m read 0.9 and 2.5 ms off, 1.2 and 2.3 ms on; High read
0.6–1.1 ms off and 0.8–1.1 ms on.

## Folding the distant walkers into the kit

The condition was identical pixels at the downtown openers. The clock was held, grade was off, the UI was
cropped, and High also had post off.

- Centennial opener, Bank of America opener and Centennial close-up: identical to main on High and Low.
- Full board: **not** identical. 0.099% of pixels on High and 0.645% on Low differ, by at most 3/255, only
  where downtown's distant walkers stand. Main against main is 0.

## Budgets

`pnpm test:perf` passed all 24 entries on `d9fca7b37` (the shipped density), with no retries (2026-12-07).
`pnpm test` and `pnpm build` passed there too (2167 web tests, 1 skipped).

- High night full board: 481 calls (ceiling 495). Low full board: 337 calls, 1,702,730 triangles.
- High full board: 6,594,421 triangles (ceiling 6.85M) and 94 programs. 94 is inside the program reserve;
  this branch adds no program.
- The full-board figures are the same at both densities: nobody in the park is drawn from that far.
