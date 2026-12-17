# Weather control: seven icon buttons

- Auto, Clear, Overcast, Rain, Fog, Storm, Snow in one row; the heading names the pick.
- The City and Map app now reads `?weather=` with those names (any case). Before this it ignored
  the option; only `vignette.html` read it, and it shows its overcast sky for `snow`. Older City links
  and capture scripts with `&weather=clear` now show "illustrative sky" on the card and light
  the Clear button.
- Measured in headless Chrome: desktop buttons 45 x 30 px; phone 45.7 x 44 px at 390,
  43.6 x 44 at 375 and 35.7 x 44 at 320 (seven across cannot reach 44 px wide there).
- Stills: `docs/log/ui/weather-control/`.
- Deploy: web rebuild only. No data step or bake.
