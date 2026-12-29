# 171 Seventeenth roof height (Refs #1370)

Branch `samsolomon/fix-171-height`, from `origin/main` 94eece258.

## The fault

City hung all three roofs from the lowest corner of the footprint (floor 262.38 m NAVD88, on the
Fowler Street side), not from the 17th Street bridge landing (276.25 m). With the deck off and the
strip off, the tower stood about 14 m too low: crown at 368.38 m.

## The fix

`web/src/city/171-seventeenth.ts`: the three roofs are absolute heights, and the default floor is
the landing. The wall foot is unchanged (`shell.base`), so no gap can open at the base. No other
tower changes.

| Part | Before | After |
|---|---:|---:|
| West wing | 351.4 | 365.4 |
| Shaft shoulder | 360.4 | 374.4 |
| Lightwell crown | 368.4 | 382.4 |

## Source

Georgia 2018 point cloud (USGS `GA_Statewide_B2_2018` EPT), returns above 330 m inside each mapped
part, 0.55 m in from its edge. It agrees with the mapped 89 / 98 / 106 m above the landing, which
the 2026-11-23 build-log note says an April 2019 3DEP pass also confirmed.

- West wing: 2,093 of 2,137 returns between 365 and 366 m. Strong.
- Crown (lightwell part): 410 returns between 382 and 383 m, its top level. Strong.
- Shaft shoulder: **weak**. The shaft part has several levels, most at 365-366 m. 243 returns sit
  between 374 and 375 m, so 374.4 rests mainly on the mapped 98 m.

The Atlantic deck branch has 365.4 / 370.3 / 374.8 (`atlantic-deck.ts`, its `roof` table). Its
upper two values should move to 374.4 / 382.4, with its `atlantic-deck.test.ts` expectations
(`374.8`, `lowest+106`, the three part heights). This builder no longer reads the parts' heights,
so merging both cannot move the tower twice.

## What a visitor sees

- The tower is 14 m taller. The stone podium now sits at the bridge landing.
- Below the landing, on the Fowler Street side, the windows and the central glazing continue down
  to the ground. Without them the lowest 14 m read as a blank slab. That face has not been
  surveyed; the window pattern there is illustrative.
- Price on the staged data: 204 more triangles (3,726 + 408 lit, to 3,904 + 434 lit), the same two
  meshes, no textures. The builder takes no tier, so both tiers pay it, against an expected zero.
- The lower rows stop at the wall foot, so a building fitted onto a deck, whose walls start at
  the landing, gets none.
- Deploy: rebuild `web/dist` and redeploy. `web/src` is in the downtown transport bake
  fingerprint, so run `pnpm data:bake` in the release; without it, streets build in the browser.
  The ground bake's sources are unchanged.

## Checks

`171-seventeenth.test.ts`, `201-seventeenth`, `skin-footprint` and `tsc --noEmit` pass. The 171
test fails with the old floor line, with a floor override that is ignored, and without the lower
windows.

## Stills (before | after, 10:30 and 23:00, High unless named)

| View | Day | Night | City camera |
|---|---|---|---|
| Full height | [day](../log/fix-171/1-height-day.jpg) | [night](../log/fix-171/2-height-night.jpg) | `cam=-205,-4185,-105,68,760` |
| Fowler Street | [day](../log/fix-171/3-fowler-day.jpg) | [night](../log/fix-171/4-fowler-night.jpg) | `cam=-175,-4185,-90,70,300` |
| Bridge side | [day](../log/fix-171/5-bridge-day.jpg) | [night](../log/fix-171/6-bridge-night.jpg) | `cam=-205,-4170,20,62,330` |
| Review camera | [day](../log/fix-171/7-review-day.jpg) | [night](../log/fix-171/8-review-night.jpg) | `cam=-200,-4158,-68,53,330` |
| Review camera, Low | [day](../log/fix-171/9-review-low-day.jpg) | [night](../log/fix-171/10-review-low-night.jpg) | same |

Heavy runs, through the perf lock, 2026-12-28 Eastern: stills 18:15-18:22, after retake
18:37-18:41, full-height pair 18:56-18:58, Lab compatibility test 19:01, last tests, count and
`tsc` 19:08. A few short vitest runs around 18:25 were outside the lock.

## Not checked

`/?view=models&v=171-seventeenth` on `samsolomon/lab-yards`. Lab High passes a floor at the
landing over its own stand-in ground; with this builder it may gain window rows below the landing
while Low stays blank, which would also change its 4,128 triangle figure and the "drawn blank"
note in the lab-yards handoff. Its tests pass; it was not rendered or counted.
