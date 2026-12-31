# Buckhead platform light · Refs #1534

Follow-up to #1510. The opening switch remains off. This app change follows the candidate if its build is already frozen.

Buckhead's paving pools peak at 1.6 in the station kit, down from 2.1, and spread over a 1.9 m falloff scale instead of 1.4 m. The existing night colour response warms the pink and grey pavers and pale platform edges. The distant platform uses the same warmer response at a lower gain. Fixtures, hall glazing and Lenox's plaza and entrance lights keep their existing gain. Illustration uses the same geometry, vertex buffers, materials and programs.

The staged focused suite passed 44 checks with one optional road-pin check skipped. Type checking passed.

Both tiers have matched night views of the Buckhead platform, Lenox plaza and the two Lenox entrances. All sixteen crops were checked at their native size. The full stills, crops and camera positions are in Studio reports under `buckhead-warm-platform/INDEX.md`.

The paired West run used the same frozen road input and matching local app bakes. The Brookwood and R16 terrain inputs were byte-identical. The local app build refreshed its proof against the existing inputs. It did not modify the frozen road packet or the candidate.

| Tier | Programs before and after | Peak selection triangles before and after | Peak frame triangles before and after | Peak draws before and after |
| --- | ---: | ---: | ---: | ---: |
| Low | 83 / 83 | 1,486,813 | 1,414,117 | 208 |
| High | 98 / 98 | 2,533,977 | 2,461,281 | 218 |

The expanded focused suite passed 64 checks with two optional near-rail data checks skipped.

## Review round 1

The regression runs the ledger-backed far way at full night, mounts the near station, and compares a paving vertex from each to the expected warm and cool colour values. It fails with the original far formula or with the cool channel coefficients restored.

Fresh night loads at 750 m and 880 m showed a brighter far platform in the first pass. Reducing its raw gain from 1.15 to 0.82 brought sampled pavement luma within 1.4 display levels across the two forms on both tiers. The near pools taper between posts and the far sheet retains their approximate average. Crops were checked at native size. Matched cameras, full stills and the test logs are in Studio reports under `buckhead-warm-platform/swap/INDEX.md`.

After the gain adjustment, the paired West run reproduced every count in the table. The expanded suite passed 65 checks with two optional checks skipped, and type checking passed.
