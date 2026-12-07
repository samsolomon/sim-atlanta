# Park people, step 3: the east side and the Eastside Trail

Seven more parks (Historic Fourth Ward, Freedom, Morningside Nature Preserve, Cabbagetown, Orme, Springvale,
John Howell), the east parts of Piedmont and Grant Park, and the BeltLine Eastside Trail on rows S5 to S10.
The east rows load only with `?east=1`, so the default City does not change. All figures are invented
(`illustrative`).

- The trail is walked and ridden along its whole length, in or out of a park, and is not cut at 300 m.
- It crosses the Ponce de Leon, North Avenue and Ralph McGill bridges on their drawn decks, and streets at
  grade. The tunnel stretch in S9 is empty.
- Where the west North Avenue deck ends, the drawn ground stands about 1 m higher; walkers step up there.
- No route sample on rows S5 to S9 falls inside a building.

## Pictures

![With and without](step3-before-after.jpg)
![High](step3-conditions-high.jpg)
![Low](step3-conditions-low.jpg)
![Trail bridges](step3-trail-bridges.jpg)
![East parks](step3-east-parks.jpg)

**The trail reads quiet.** At the same density as the parks it carries about one person per 27 m at the
Saturday peak (31 on S6's 852 m on High, 16 on Low), so a 100 m stretch can be empty, as in the Saturday
High frame above: the six people near that camera are just outside the crop.

## Draws and memory

`7b3b4cfef`, `?east=1`, `?people=off` against on. The east row under each camera was mounted.

| View | Low calls | High calls |
|---|---|---|
| Fourth Ward Park, 420 m, 14:00 | 29 → 30 | 47 → 48 |
| Eastside Trail, 300 m, 14:00 | 65 → 66 | 94 → 95 |
| S6, 600 m, 14:00 | 31 → 32 | 52 → 53 |
| Full board, 14:00 | 340 → 340 | 433 → 433 |
| Full board, 22:00 | 378 → 378 | 484 → 484 |

Programs are unchanged. Geometry is the same off and on (S6 at 600 m: 152.8 MB Low, 232.2 MB High), and the
heap is within 2 MB (S6: 301 → 300 MB Low, 374 → 374 MB High).

## Frame time

Studio, Saturday 15:00, two passes at the park and trail cameras, still and panning. Low at 384×692 with the
CPU throttled 6×, High at desktop size. Every run held 60 fps (p95 16.7–16.8 ms). Update time with people on
is within 0.2 ms of off. No A16 run yet.

## Budgets

`pnpm test:perf` passed all 26 entries on `7b3b4cfef` with no retries, and `pnpm test` and `pnpm build`
passed there (2212 web tests, 1 skipped).

The ungated Low full board at 22:00 with `?east=1` reads 2,188k triangles against 2.06M, the same with park
people off.
