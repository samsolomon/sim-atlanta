# Regal Cinema sign at Atlantic Station

2026-12-28 · Branch `samsolomon/regal-sign` · Refs #1370 · Not pushed

The octagon R and REGAL stand on the arch window above 19th Street, with the narrow blade at the west end of the storefront. `web/src/city/regal-sign.ts` builds both from polygons. `square-board/sections.ts` mounts it with the `brookwood-south` row and releases it with the row. The retail shell `osm:way:269542271` and every id are unchanged.

## Photos

| View | Link | What it shows | Light in the photo |
| --- | --- | --- | --- |
| Day, south-east of the sign, Aug 2023 | [Clifflandis, Wikimedia Commons (CC0)](https://commons.wikimedia.org/wiki/File:Atlantic_Station_Cinema.jpg) | Main sign, canopy, east face of the blade | High midday sun; letters unlit |
| Dusk, across 19th | [Hines leasing deck, page 5](https://hines-assets.s3.amazonaws.com/documents/Atlantic-Station-Leasing-Deck.pdf#page=5) | Main sign lit orange over a warm canopy | Blue dusk, lamps and canopy on |
| Day, from the west, Dec 2025 | [Google Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79343,-84.39690&heading=95&pitch=15&fov=60) | **Back of the blade: the same R and REGAL** | Low winter sun |

The blade has the same letters on both faces, from the December 2025 view. High draws both. Low draws the east face on a flat panel, so from the west Low shows a plain dark back.

**Gaps.** No dated full-night photo of the current sign was found. No photo shows the blade lit, so its night lighting follows the main sign as an assumption. The dusk photo is the only evidence of the switched-on look.

## Estimates

All sizes come from photo proportions and are not surveyed.

- Main sign: about 10.2 m wide, 1.2 m cap height, 2.1 m badge, 0.16 m stand-off. Centre at City x −427, z −4414.97, about 287.3 m NAVD88.
- The height is 12.3 m above the shell's fitted floor. The plan estimated 285–287 m. The drawn entrance bay is 10 m plus a 1.1 m parapet, so the sign sits just above that.
- Blade: 1.2 m wide, 4.5 m tall, 0.24 m deep, centre 7.5 m above the floor.
- Heights hang from the fitted floor. A change to the floor in `midtown-foundations` grades carries the sign. A separate deck or slab raise does not, so the slab PR should recheck both walls.

## Lit window

The faces light with City's night factor from dusk until midnight, Atlanta time. This is an estimate, not live data: OSM lists the cinema 11:00–23:30 and some showtimes run later. The sign's night light is off from 00:00 until 11:00. City checks the window from its frame clock, so it closes at midnight even though the night factor is steady then; a run at 60× showed it lit at 11:52 PM and off at 12:00 AM.

## Cost

Untimed counts in headless Chrome, sign shown against sign hidden. "Near" is 150 m from the sign.

| View | Draws | Triangles | Programs |
| --- | ---: | ---: | ---: |
| Low near, 14:00 / 22:00 | +1 / +2 | +160 / +160 | +0 |
| High near, 14:00 / 22:00 | +1 / +2 | +319 / +319 | +0 |
| `low-christmas-midtown` camera (1.7 km) | +0 | +0 | +0 |
| `high-night-board` camera (21 km) | +0 | +0 | +0 |

Hiding the sign cannot show a program that stays compiled, so the program evidence is that each sign material runs the same compiled program as about 80 other materials (`usedTimes` 82–83).

The sign uses its own draw, not a landmark batch, so that a distance switch at 1.5 km can drop it. It casts no shadow and uses no texture. No timed run was made.

At the 1.5 km switch the roughly 10 m sign is about 14 px wide in an 800 px tall window, or 31 px in an 1800 px one, so a desktop viewer may see it appear.

## Matched cameras

High, 1280 × 800, `?view=city&q=high&speed=0&clean&weather=clear&dev&mindist=20&t=<time>`, times 14:00, 17:40, 22:00 on 2026-12-14 and 00:30 on 2026-12-15 (all −05:00). Then in the console, `__setView(...)` and `camera.setViewOffset` to centre the aim point:

- Across: `__setView(0, 72, 110, -427, -4412, 2.6)`, aim (−427, −39, −4415).
- East oblique: `__setView(-40, 74, 120, -440, -4408, 1.5)`, aim (−442, −40, −4410).
- West face of the blade: `__setView(90, 82, 32, -462, -4401)` with `controls.maxPolarAngle = Math.PI / 2`.

## Stills

All are the City canvas alone: `&clean` only removes the opening controls card, so the interface was removed in the page before each capture.

### Matched to the photo angles

These keep each photo's compass bearing, ground position (from the photo's GPS for the day view, estimated for dusk) and framing, with the camera **raised to about 13 m above the fitted floor**. At street level the drawn entrance bay hides the sign: its parapet tops out 0.15 m below the letters and stands about 10.7 m in front of them.

| City | Photo |
| --- | --- |
| ![](../log/regal-sign/match-day.jpg) | [Aug 2023 day](https://commons.wikimedia.org/wiki/File:Atlantic_Station_Cinema.jpg) |
| ![](../log/regal-sign/match-dusk.jpg) | [Dusk, page 5](https://hines-assets.s3.amazonaws.com/documents/Atlantic-Station-Leasing-Deck.pdf#page=5) |

### Other views

| View | Still |
| --- | --- |
| Across, 14:00 | ![](../log/regal-sign/across-day.jpg) |
| Across, dusk | ![](../log/regal-sign/across-dusk.jpg) |
| Across, 22:00 | ![](../log/regal-sign/across-night.jpg) |
| Across, 00:30 | ![](../log/regal-sign/across-late.jpg) |
| East, 14:00 | ![](../log/regal-sign/east-day.jpg) |
| East, dusk | ![](../log/regal-sign/east-dusk.jpg) |
| East, 22:00 | ![](../log/regal-sign/east-night.jpg) |
| East, 00:30 | ![](../log/regal-sign/east-late.jpg) |
| Blade from the west, 14:00 | ![](../log/regal-sign/blade-west-day.jpg) |
| Blade from the west, 22:00 | ![](../log/regal-sign/blade-west-night.jpg) |
| Low, 150 m, 22:00 | ![](../log/regal-sign/low-night.jpg) |

The blade's back can be compared with the [Dec 2025 Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79343,-84.39690&heading=95&pitch=15&fov=60). No full-night photo of the current front was found.

## Limits

- From eye level across 19th the drawn entrance bay hides the sign. The real glass barrel vault is lower and curved. The shell is unchanged here.
- The arch is a flat mapped box, so the sign sits on a plain windowed wall, not the arched window in the photos.
- **Deploy needs `pnpm data:bake`, then a `web/dist` rebuild.** The downtown street bakes are fingerprinted against all of `web/src`, so stale ones are rejected and the streets build on the visitor's device. No upstream `pnpm data` run is needed.

## Checks

`vitest run src/city/regal-sign.test.ts` (13 tests) records the sign centre, the east and west face normals, clearance over every part and its parapet, the lit window, the budgets and the far switch. `web/tests/regal-midnight.test.ts` runs a real City from 23:59 across midnight without refreshing the atmosphere. With the `setRegalClock` call removed from `city.ts` it fails (the faces are still lit), and so does the source check in the unit test, which covers CI where browser tests are skipped. `tsc --noEmit` passes.

## Review

`pnpm review` (Codex, gpt-6.2-sol), two rounds, both with one confirmed finding, both fixed. Round 1 on c21c3b81: the sign could stay lit past a simulated midnight (fixed in 669b7143). Round 2 on 669b7143: the deploy note omitted the bake (fixed in the commit that adds this section, which changes only this file and was not reviewed again).
