# Season plan

Sam's picks, 13 December, from the [design sheets](https://github.com/samsolomon/sim-atlanta/tree/design/season-looks/docs/log/season-designs).
The scenery changes with the date. Nothing switches on a single day.

## What each season changes

| Element | Pick | Curve (Atlanta date) |
| --- | --- | --- |
| Lawns | Straw tan-olive; pitches, golf and the Meadow only mute | Browns 10 Nov to 11 Dec, greens 1 Mar to 1 May |
| Bare trees | See-through crown over lighter, stouter limbs | Each tree's own leaf drop (18 Nov to 11 Dec, ±14 days) and leaf-out (16 Mar to 15 Apr, ±14) |
| Trunks | Grey-brown | In 4 Nov to 11 Dec, out 16 Mar to 29 Apr |
| Evergreen share | Magnolia 3% (nominally 21% evergreen, was 26%) | All year |
| Winter light | A little cooler and flatter; the sun is where it is | In 15 Nov to 10 Dec, out 15 Feb to 15 Mar |
| Blossom | White-led, about 18% of broadleaves, one pale blush | Each tree opens 16 to 31 Mar and fades over the next month |
| Azaleas | Low white and blush clumps | 19 to 31 Mar openings, same length |
| New leaves | Fresh light green | From leaf-out, gone by 9 June |
| Summer canopy | Deeper greens | In 15 May to 24 Jun, out 7 Sep to 17 Oct |
| Haze | Warm tint on the sun and the city's distance, in clear and overcast weather only; the backdrop stays blue | In 25 May to 24 Jun, out 2 Sep to 2 Oct |
| Autumn | Unchanged | |

All dates are estimates (illustrative). They live in `web/src/landscape/season.ts`, as pure day-of-year
curves with tests that no day-to-day step jumps. Lawns start on 10 November, not 1 November as in the
sheets, so the 8 November autumn view draws as it did. On 8 November autumn differs in the evergreen share; trunks have barely begun to grey.

Haze never changes the weather state or the weather card. Which trees blossom is illustrative: the canopy
data has no species.

Two things seen while building. Azaleas are small, and crowns hide most of them at City's usual distances.
In wide views the first build turned the blue-grey backdrop cream, which the design round's close views never
showed. Sam chose to keep the backdrop blue (14 December).

## Twelve months from one camera

Brookwood Hills (`cam=127,-5452,176,48,640`), High, 14:00 on the 15th of each month. Top: main today.
Bottom: the picks.

![January to June](log/season-plan/strip-1.jpg)

![July to December](log/season-plan/strip-2.jpg)

Today's build draws summer's yellow-green lawns in January and near-black bare trees. Month to month the picks
change gradually; the tests in `season.test.ts` hold every curve to small day-to-day steps.

## Cost

Measured on the whole stack against `main` (`80f641da`), both built and run with `scripts/perf-run.mjs`,
High full board and the Low east walk. Ceilings: 6,500,000 triangles, 100 programs, 355 MB heap peak.

| Date | High board triangles, main → picks | High board programs | Low east-walk heap peak | Low programs |
| --- | --- | --- | --- | --- |
| 3 April (spring) | 6,617,221 → 6,028,377 | 92 → 93 | 347 → 347 MB | 79 → 80 |
| 14 July (summer) | 5,549,993 → 5,549,993 | 92 → 93 | 349 → 347 MB | 79 → 80 |
| 8 November (autumn) | 5,744,633 → 5,656,449 | 92 → 93 | 347 → 347 MB | 79 → 80 |
| 20 November (autumn) | 6,169,133 → 5,770,901 | 92 → 93 | 347 → 347 MB | 79 → 80 |
| 14 December (winter) | 6,153,185 → 5,532,521 | 93 → 94 | 351 → 350 MB | 80 → 81 |

- **Triangles go down** wherever trees are bare, because the limbs lost their end caps. Spring blossom and
  azaleas fit inside that. `main` itself is over the High board ceiling on 3 April.
- **Programs** are the tight one. The table's High board figure opens straight on the full board, which is
  not the highest a visit holds. Opened on the default view, then the full board loaded, High holds 96 on
  `main` and 98 of 100 with the seasons (measured 14 December). The see-through crown adds two there, its own
  program and its ink mask. Sam released the reserve for that figure
  on 14 December; the ceiling stays 100.
- **Bake:** winter only (the lawns change terrain code): `pnpm data:bake` and a rebuild at release.
- **Download and server cost:** no new data, textures or requests.

## PR sequence

1. **Notes.** Remove the one note under a segmented control (under Weather). From `origin/main`.
2. **Winter** (release 50): lawns, bare trees, evergreen share, light. From `origin/main`. The release needs
   `pnpm data:bake` and a rebuild (terrain code changes).
3. **Spring:** blossom, azaleas, new-leaf green. Stacked on 2.
4. **Summer:** deeper canopy and haze. Stacked on 3.
5. **The season row and `?season=`.** Stacked on 4.

Each is retargeted to `main` before the one below it merges.

## The season row

A segmented row under Weather: **Auto, Spring, Summer, Autumn, Winter**, with no note under it.

- **What a pick does.** It dresses the scenery as on 3 April, 14 July, 8 November or 15 January. The clock,
  sun, weather and trains do not move. The pressed button changes at once; areas redress over the next
  frames, with no spinner. A pick made while City is still loading applies when it mounts.
- **State.** Auto is pressed on a first visit and follows the clock's date, including a date from the slider
  or date picker. A pick holds through those until another pick or "Back to now", which returns both weather
  and season to Auto and is enabled whenever either is not Auto. A reload without `?season=` is Auto again.
- **`?season=spring|summer|autumn|winter`.** Any other value is Auto. It works with `?t=`: `t` sets the
  clock, `season` sets only the scenery. City share links carry a chosen season; Auto adds nothing. Map and
  Models links ignore it. A new pick, or "Back to now", drops a linked `season` from the address bar, so a
  reload does not bring it back.
- **Share previews stay Auto.** A `/s/...?season=` link opens in that season, and its preview picture
  still shows the season of the day it was rendered.
- **No season text on screen.** The confidence line does not change. Key and About carry: "In City view,
  trees, lawns and light follow the season of the date on the clock, or the one picked in Time & weather,
  which leaves the clock, weather and trains alone. Season dates are estimates." The sentence "Which trees
  blossom in spring is illustrative" ships with the spring PR, not with the row.
- **City view only.** The row does nothing on the flat map, so the Season heading and row are hidden in Map
  view (Weather stays). The pick is kept and applies on return to City.
- **Phone.** It sits in the Time & weather bottom sheet below Weather, above "Back to now". Buttons are the
  Weather row's size: 38 px tall, about 65 px wide at 390 px. That is under 44 px, the same as every
  segmented row in the sheet; changing that size is a panel-wide job, not part of this one.
- **Accessibility.** A `group` named "Season" of buttons with `aria-pressed`, like Weather.
- **What a switch rebuilds.** The trees' instance buffers, the ground's season uniform and the sky light,
  in place, and one shadow redraw. Measured on the Studio (headless Chrome, 12 areas, two full cycles through every season, both
  tiers): the click takes 5 to 44 ms, no frame runs over 34 ms, and programs (High 97, Low 81), geometries
  and heap do not grow. This is a desktop GPU; a phone has not been timed.

## How budgets cover every season

`pnpm test:perf` pins 14 December. The winter PR adds `high-board` and `low-east-walk` entries for 3 April
and 14 July, with the existing ceilings. Autumn has no entry; it can be read with
`PERF_QUERY='&season=autumn' PERF_ONLY=high-board,low-east-walk pnpm test:perf` once the row ships.

## Product design review, 13 December

Folded in: the row is hidden in Map view, where it would do nothing; the bloom "illustrative" line moves to
the spring PR, so blossom never ships without it; state rules for the slider, date picker, loading and the
address bar.

Left as is: a picked or linked season can show winter trees in July under a "Live" line, because trains and
weather are still live and only scenery changed. The one on-screen sign is inside Time & weather (the pressed
button, and "Back to now"). Sam chose no season text on screen; this records the trade.
