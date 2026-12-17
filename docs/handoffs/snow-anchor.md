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
