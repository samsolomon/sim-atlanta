# IPV Lofts at night: lit windows and a legible pylon

Owner: the inman-buildings worker, branch `samsolomon/ipv-night`, off main 6366254b7. Rebuild only: no `pnpm data`, no `data:bake`, no worker change.

## What changed

- `web/src/city/ipv-lofts.ts`: lit-pane share for IPV goes from 0.30 to 0.50 (`LIT`). The number is **estimated**: no night photo of IPV exists (see [the IPV handoff](inman-ipv.md)). The neighbours the shader dresses light about one room in three, but IPV's panes cover fewer wall cells than the shader's windows, so a higher share per pane gives a similar lit look. Matched night stills: the lit total reads like the buildings beside it, not above.
- `web/src/city/inman-kit.ts`: `Pane.share` is optional and `window()` falls back to it. A pane lit only because of the raised share keeps its glass colour by day (night emission ignores the pane colour), so panes that were beige by day stay the same and no new pane turns beige. North Highland Steel passes no share, so it is unchanged.
- The pylon gets a pale panel behind its lettering on the sign layer (style -5). That layer glows in its own colour at night, and the dark letters stand out on the lit panel. By day the panel is the pylon's own stucco colour, so daylight is unchanged. It is a flat quad inside the building draw: no new mesh, material or program.

## Evidence

Matched cameras, High and Low, day and night, before and after, in [docs/log/ipv-night/](../log/ipv-night/): `ipv-night.jpg` (High night, four cameras including the 150 m view), `ipv-night-low.jpg`, `ipv-day.jpg` (day unchanged), `ipv-pylon-close-night.jpg` (full size close view). At 150 m the pylon reads IPV LOFTS; before it was a dim blue strip. Programs in the stills: 96 High and 81 Low before and after; no shader change.

## Not changed

Day look, pylon position and size, North Highland Steel, anything on rows S6/S7, `east-far.ts`, `web/src/city/stream/`.
