# The Pinnacle Lot as a paved lot · 29 December 2026 · Refs #1403, #1370, #1393

Branch `samsolomon/pinnacle-lot`, from `origin/main` at 3b3588ba9. **Release note: needs `pnpm data:bake` and a web rebuild** (`ground-map.ts` is on the ground-bake hash path).

The lot north of the Atlantic Station deck showed as a bare olive field. It is paved, with three tennis courts.

![The outline on the aerial it was traced on, and on a second flight](../log/pinnacle-lot/outlines.jpg)

**What it paints**
- Old, pale pavement (`#8d8e8d`) over the paved extent, about 21,000 m².
- No stalls and no parked cars: the aerial shows bare pavement. Two or three trailers at the east edge could come later.
- Three plain courts, each a surround and a playing area, with no lines or lettering. The colours are teal enough that the winter lawn fade leaves them alone.
- The mound and scrub north of the lot and the grass strip to the north-west are left as they were. The mapped drive, walks and steps still draw over the asphalt.
- The blue patch beside the middle court in the aerial is not painted.

**Where it comes from** (tier: inferred)
- `pipeline/prototypes/pinnacle-lot/trace.py` writes `web/src/city/fixtures/pinnacle-lot.json` from points traced by eye on USDA NAIP raster 41283 (flown 8 October 2023, public domain). It reuses the mall trace's fetch, which now takes a raster lock and a scale and also refuses a picture of the wrong size.
- The 11 October 2025 NAIP flight (0.3 m, public domain, Microsoft Planetary Computer) shows the same kerbs and courts, to about 1 m by eye. It also shows trailers and equipment on the lot. Esri World Imagery (Nearmap, October 2025) was looked at only.
- `web/src/city/pinnacle-lot.ts` paints it on the Brookwood south board's ground map, after the land covers and before the roads.

**Price:** nothing added. City at `cam=-365,-4545,0,40` on a Studio headless Chrome, day 20 November, before → after:

| Tier, distance | Triangles | Draws | Programs | Textures |
|---|---:|---:|---:|---:|
| Low, 150 m | 1,452,276 → 1,452,276 | 73 → 73 | 81 → 81 | 81 → 81 |
| Low, 330 m | 1,457,054 → 1,457,054 | 75 → 75 | 81 → 81 | 81 → 81 |
| High, 150 m | 3,132,281 → 3,132,281 | 88 → 88 | 96 → 96 | 98 → 98 |
| High, 330 m | 3,158,900 → 3,158,900 | 91 → 91 | 96 → 96 | 98 → 98 |

The ceilings are 82 (Low) and 97 (High) programs. No mapped tree stands inside the outline.

![Low, before and after](../log/pinnacle-lot/city-low.jpg)

![High, before and after](../log/pinnacle-lot/city-high.jpg)

![City beside the 2025 flight](../log/pinnacle-lot/city-and-aerial.jpg)

In the stills the mapped drive and walks stay on top of the asphalt and the three courts read by day. At night the courts are faint. The asphalt runs under the mapped walk on the south side. An earlier head stopped about 3 m short of it, on what was the building's shadow line.

In a 29 December frame (not committed) the courts keep their colour. Programs there were Low 82 and High 97, at the ceilings; there is no before frame for that date.

The court colours were toned down after the first stills, where the courts read like pools. The stalls and the darker surface were then removed: the before-and-after sheets above still show them, and the still beside the aerial shows the current paint. The share picture for Atlantic Station looks south and does not show the lot.

**Checked**
- `pinnacle-lot.test.ts`: the north and south kerbs are each straddled by a pair of points 3 m either side, so a move of more than 3 m fails. Also the mapped drive (not from the aerial) lies just inside the outline, the courts, the winter colours and the board guard.
- One test paints the whole ground map and fails without the painter's call.
- The mall trace's aerial tests and `ground-map.test.ts` pass; `tsc` passes on the final head; `pnpm build` passed on c0e29ac16, before the outline and colour change. The build warns that baked downtown streets are stale until `pnpm data:bake`.

**Cameras:** `/?view=city&cam=-365,-4545,0,40,150` and `…,0,40,330`; straight down `…,0,0,330`. Day `t=2026-11-20T14:00:00-05:00`, night `T22:00:00`.

**Not done:** trailers, a phone, `test:perf`, the full `pnpm test`, weather renders and a full winter check, a baked build.
