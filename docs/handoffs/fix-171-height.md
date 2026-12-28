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

- The tower is 14 m taller. The stone base is now 30.7 m tall on the Fowler side. Its windows
  start at the landing, so the lowest 14 m there is blank stone. That face has not been surveyed.
- Price: the same quads and facade row counts, so no added triangles, draws or textures.
- Deploy: rebuild `web/dist` and redeploy. `web/src` is in the downtown transport bake
  fingerprint, so run `pnpm data:bake` in the release; without it, streets build in the browser.
  The ground bake's sources are unchanged.

## Checks

`171-seventeenth.test.ts` (fails without the fix, at 351.4 m), `201-seventeenth`, `skin-footprint`
and `tsc --noEmit` pass. The Lab model on `samsolomon/lab-yards` also passes its test with this
builder. City stills, before and after, day and night: pending a timed-run hold.
