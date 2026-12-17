# Weather control: seven icon buttons

- Auto, Clear, Overcast, Fog, Rain, Storm, Snow in one row (Rain beside Storm since 2026-12-17); the
  heading names the pick.
- The City and Map app now reads `?weather=` with those names (any case). Before this it ignored
  the option; only `vignette.html` read it (unchanged here; it has no `snow` preset). Older City links
  and capture scripts with `&weather=clear` now show "illustrative sky" on the card and light
  the Clear button.
- Measured in headless Chrome: desktop buttons 45 x 30 px; phone 45.7 x 44 px at 390,
  43.6 x 44 at 375 and 35.7 x 44 at 320 (seven across cannot reach 44 px wide there).
- Stills: `docs/log/ui/weather-control/`.
- Deploy: web rebuild only. No data step or bake.

## 2026-12-17: Fog and Rain swapped (R56)

- Order only: settings, link names (`?weather=`), labels and storm darkness are unchanged.
- Before/after stills, desktop and phone (390 and 320): `docs/log/ui/weather-order/`.
- Snow following the camera is scoped, not built (report kept outside the repo).
- Deploy: web rebuild only.
- Seen at 320 px, present before this change: "Winter" spills past the Season row's track.
