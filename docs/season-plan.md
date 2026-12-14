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
| Haze | Light warm grade on sky, sun and distance | In 25 May to 24 Jun, out 2 Sep to 2 Oct |
| Autumn | Unchanged | |

All dates are estimates (illustrative). They live in `web/src/landscape/season.ts`, as pure day-of-year
curves with tests that no day-to-day step jumps. Lawns start on 10 November, not 1 November as in the
sheets, so the 8 November autumn view draws as it did. The one change autumn sees is the evergreen share.

Haze never changes the weather state or the weather card. Which trees blossom is illustrative: the canopy
data has no species.

## Twelve months from one camera

Brookwood Hills (`cam=127,-5452,176,48,640`), High, 14:00 on the 15th of each month. Top: main today.
Bottom: the picks.

STRIP

## Cost

COSTS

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
  sun, weather and trains do not move. Auto follows the clock's date.
- **State.** Auto is pressed on a first visit. A pick lasts until another pick or "Back to now", which
  returns both weather and season to Auto and is enabled whenever either is not Auto. A reload without
  `?season=` is Auto again.
- **`?season=spring|summer|autumn|winter`.** Any other value is Auto. It works with `?t=`: `t` sets the
  clock, `season` sets only the scenery. City share links carry a chosen season; Auto adds nothing. Map and
  Models links ignore it.
- **Share previews stay Auto.** A `/s/...?season=` link opens in that season, and its preview picture
  still shows the season of the day it was rendered.
- **No season text on screen.** The confidence line does not change. Key and About carry one sentence:
  trees, lawns and light follow the date or the pick, and which trees blossom is illustrative.
- **Map view.** The row stays visible in Time & weather and changes nothing on the flat map, like the
  weather's effect there being limited to sky and ground. TOGGLEMAP
- **Phone.** It sits in the Time & weather bottom sheet below Weather, above "Back to now". Buttons use the
  same size as the Weather row, each about 70 px wide at 390 px. TOUCH
- **Accessibility.** A `group` named "Season" of buttons with `aria-pressed`, like Weather.
- **What a switch rebuilds.** SWITCH

## How budgets cover every season

`pnpm test:perf` pins 14 December, so it sees winter only. Until the row ships, each season PR reads High
board triangles and programs and the Low east-walk heap at one date in its season with
`scripts/perf-run.mjs`, on base and head. After it ships, the same entries can be run for any season with
`PERF_QUERY='&season=summer' PERF_ONLY=high-board,low-east-walk pnpm test:perf`. Adding permanent entries
to `perf-budget.json` would be a ceiling decision, so this plan does not add any.
