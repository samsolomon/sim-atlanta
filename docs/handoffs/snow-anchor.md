# snow-anchor: snow and rain held in the world

Branch `samsolomon/snow-anchor`. Code: `web/src/vignette/weather-box.ts` (the box and its GLSL),
`web/src/city/snow.ts`, `web/src/vignette/weather.ts`, `web/src/city/lightning-bolt.ts`, `city.ts`.
Stills and pan clips: `docs/log/ui/snow-anchor/` (before left, after right).

- Deploy: web rebuild only. No data, bake or worker change.
- Rain got the zoom sizing and rim fade as well as the anchoring. `vignette.html` gets anchoring and the
  rim fade only (no zoom sizing).
- Modelled flakes on screen, weather Snow (before -> after), tilt 55: desktop 500 m 22 -> about 2,000,
  3.8 km 3,500 -> 2,500, 11 km 4,200 -> 2,600; Low phone 3.8 km 449 -> 475, 11 km 1,390 -> 540. The
  150 m view has fewer than the mid zooms (roofs hide the box's lower part).
- Tuning knobs, all in `weather-box.ts`: `BOX_PER_DISTANCE` (density), `HEIGHT_MIN`, `RIM`, `ZOOM_FADE`.
- Open: Sam's look at it, and the A16 gate. No merge before both.

## 2026-12-22 · R71 phase 1

Studio lead owns the merge of [#1042](https://github.com/samsolomon/sim-atlanta/pull/1042).
Weather code at `69482e7fe` is rebased on `fa6759202`. The build-log conflict
kept both histories, and the City code auto-merged with identical edits.
The R71 approval supersedes the original merge hold above.

Regenerate the downtown transport bake with `pnpm data:bake` before rebuilding
the web app. Its code fingerprint includes the weather source. The R70 data
inputs and both downtown street mesh payloads matched byte for byte. Both
builds adopted their own bake without fallbacks.

| Pair | Main peak / after GC MiB | Head peak / after GC MiB |
| --- | ---: | ---: |
| 1 | 449 / 425 | 457 / 425 |
| 2 | 449 / 426 | 449 / 426 |
| 3 | 456 / 426 | 456 / 425 |
| Median | 449 / 426 | 456 / 425 |

All six High east walk runs recorded 85 calls and 97 programs. Low topped
out at 82 programs in the Christmas Midtown sample, which matched main at
1,525,981 triangles. The frozen Low opening matched at 161 calls, 81 programs
and 1,251,359 triangles. Both clock and weather sweeps had zero late compiles.

The pre-rebase and rebased frames differed with post-processing off at the
published cameras. Refreshed [snow](../log/ui/snow-anchor/snow.jpg),
[rain](../log/ui/snow-anchor/rain.jpg), and [Low phone](../log/ui/snow-anchor/phone.jpg)
stills compare R70 main with the rebased branch. Snow and rain include
daylight and full night. The older pan clips document the original change.

Release evidence, check status and the final head are in #1042. Once it
merges, fetch the new main before rebasing #1043 and preserve the weather box.
