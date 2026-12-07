# Park people, step 2: downtown and Midtown parks

Fifteen more parks get the same illustrative people as Piedmont, at the same density: Centennial Olympic
Park, Pemberton Place, Central Park, Rosa L. Burney, Butler Park, Georgia International Plaza, Capitol Hill,
The Home Depot Backyard, Renaissance, Rawson-Washington, Tanyard Creek, Grant Park, Woodruff, Midtown Green
and Dale Way. All figures are invented. Cyclists appear only on mapped cycleways (Tanyard Creek and Dale
Way) and, as before, on Piedmont.

## Pictures

![With and without](step2-before-after.jpg)
![High](step2-conditions-high.jpg)
![Low](step2-conditions-low.jpg)
![Other parks](step2-parks.jpg)

- **On Low, the Centennial opener shows no park people.** From that distance on a phone-sized canvas a
  figure is under 1.5 px, so none are drawn.
- No park path crosses mapped water or a fountain.
- The plan promised a still of a park figure beside a downtown sidewalk walker. It was not captured: the
  job waited behind other timed runs until its time limit.

## Draws and memory

Saturday and weekday cameras on `4d9df4b72`, `?people=off` against on:

| View | Low calls | High calls |
|---|---|---|
| Centennial opener, 14:00 | 163 → 163 | 194 → 194 |
| Centennial opener, 22:00 | 179 → 179 | 222 → 222 |
| Centennial, 500 m | 86 → 87 | 116 → 117 |
| Full board, 14:00 | 337 → 337 | 430 → 430 |
| Full board, 22:00 | 375 → 375 | 481 → 481 |

Programs and geometry are the same on and off in every view, and the heap is within 1 MB.

## Frame time

Studio, Saturday 15:00, two passes. Low at 384×692 with the CPU throttled 6×, High at desktop size. Every
run held 60 fps (p95 16.7–16.8 ms; one High run with people off read 59.9). Update time with people on is
within 0.2 ms of off at the same view, apart from one pass where the off run was the slower one.

The A16 run is the coordinator's.

## Budgets

`pnpm test:perf` passed all 26 entries on `4d9df4b72` with no retries, and `pnpm test` and `pnpm build`
passed there (2183 web tests, 1 skipped).

**One figure to watch:** the Low full board at 22:00, which `test:perf` does not gate, reads 2,062,205
triangles against the 2.06M ceiling used for the gated Low views. It reads the same with park people off.
Step 1's shared figure mesh accounts for about 29.5k of it (hidden parts still count as triangles).
