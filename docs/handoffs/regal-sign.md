# Regal Cinema sign at Atlantic Station

2026-12-28 · Branch `samsolomon/regal-sign` · Refs #1370 · Not pushed

The job grew from the sign to the theatre front behind it (see Theatre front below).

The octagon R and REGAL stand on the arch window above 19th Street, with the narrow blade at the west end of the storefront. `web/src/city/regal-sign.ts` builds both from polygons. `square-board/sections.ts` mounts it with the `brookwood-south` row and releases it with the row. No building id changes.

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
- The sign centre sits 12.3 m above the shell's fitted floor (275 m). The plan estimated 285–287 m.
- Blade: 1.2 m wide, 4.5 m tall, 0.24 m deep, centre 282.5 m.
- Both signs are absolute heights now, so a change to the shell's floor or street level leaves them.

## Lit window

The faces light with City's night factor from dusk until midnight, Atlanta time. This is an estimate, not live data: OSM lists the cinema 11:00–23:30 and some showtimes run later. The sign's night light is off from 00:00 until 11:00. City checks the window from its frame clock, so it closes at midnight even though the night factor is steady then; a run at 60× showed it lit at 11:52 PM and off at 12:00 AM.

## Cost

### Sign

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

### Theatre front

The front draws 417 triangles on Low and 549 on High (caps 500 and 1,500). In headless Chrome at 150 m, City with the front against City without it, untimed, at 14:00 and 22:00:

| Tier | Draws | Triangles | Programs |
| --- | ---: | ---: | ---: |
| Low | +1 | +164 | +0 |
| High | +1 | +162 | +0 |

This is the priced +1 draw. The arch glass and the screen keep the same shadow flags as the lamps, so the landmark batch draws all three as one with a light of their own each. `pnpm test:perf` was not run.

### White stand-in

Before the row mounts, City shows white masses, one for each landmark mesh. The front's one wall mesh made a single block at crest height (301.6 m) from flank to flank, out to the marquee's lip, which then shrank on mounting. The mesh now lists `massSpans` (`far-board.ts` reads them; meshes without the list behave as before), so the arch wall, vault, marquee and each flank get their own mass, and the panels and lamps add none. It is still one mesh, so draws are unchanged. The arch wall's mass is still a plain block to the crest, above the stepped shoulders.

Low, `?view=city&q=low&open=board&clean` with the East oblique camera below, after the placeholder bake; the white stills add `&placeholderfade=brookwood-south:0`:

| Stand-in | Mounted |
| --- | --- |
| ![](../log/regal-sign/stand-in-white-day.jpg) | ![](../log/regal-sign/stand-in-row-day.jpg) |
| ![](../log/regal-sign/stand-in-white-night.jpg) | ![](../log/regal-sign/stand-in-row-night.jpg) |

### Lights after a closed-hours load

The landmark batcher tells lights apart by sampling them when the area loads. Loaded after closing (or before 11 a.m.), the lamps, arch glass and marquee all read dark, merged under one material, and later lit as one. Each now has its own `userData.nightRun`, which the batcher (`landmark-batch.ts`) never merges across. They stay in the batch (one draw, three glow ranges) instead of being left out of it like the sign. A test loads at 00:30, moves the same session to 22:00 and fails on 301c6525 (`expected 1 to be 3`). The still is a 00:30 load moved to 22:00:

![](../log/regal-sign/closed-load-night.jpg)

Lock jobs for this fix, 2026-12-28: 19:15–19:21, then one short test and tsc run.

## Matched cameras

High, 1280 × 800 (the matched views are 1280 × 963), `?view=city&q=high&speed=0&clean&weather=clear&dev&mindist=20&t=<time>`, times 14:00, 17:40, 22:00 on 2026-12-14 and 00:30 on 2026-12-15 (all −05:00). Then in the console, `__setView(...)` and `camera.setViewOffset` to centre the aim point:

- Across: `__setView(0, 72, 110, -427, -4412, 2.6)`, aim (−427, −39, −4415).
- East oblique: `__setView(-40, 74, 120, -440, -4408, 1.5)`, aim (−442, −40, −4410).
- West face of the blade: `__setView(90, 82, 32, -462, -4401)` with `controls.maxPolarAngle = Math.PI / 2`.

## Stills

All are the City canvas alone: `&clean` only removes the opening controls card, so the interface was removed in the page before each capture.

### Matched to the photo angles

These keep each photo's compass bearing, ground position (from the photo's GPS for the day view, estimated for dusk) and framing, with the camera **raised to about 13 m above the fitted floor**, not at eye level.

| City | Photo |
| --- | --- |
| ![](../log/regal-sign/match-day.jpg) | [Aug 2023 day](https://commons.wikimedia.org/wiki/File:Atlantic_Station_Cinema.jpg) |
| ![](../log/regal-sign/match-dusk.jpg) | [Dusk, page 5](https://hines-assets.s3.amazonaws.com/documents/Atlantic-Station-Leasing-Deck.pdf#page=5) |

The same day camera on Low, then High at 22:00:

![](../log/regal-sign/match-day-low.jpg)

![](../log/regal-sign/match-night.jpg)

### Other views

| View | Still |
| --- | --- |
| Across, 14:00 | ![](../log/regal-sign/across-day.jpg) |
| Across, 22:00 | ![](../log/regal-sign/across-night.jpg) |
| East, 14:00 | ![](../log/regal-sign/east-day.jpg) |
| East, 22:00 | ![](../log/regal-sign/east-night.jpg) |
| East, 00:30 | ![](../log/regal-sign/east-late.jpg) |
| Low, 150 m, 22:00 | ![](../log/regal-sign/low-night.jpg) |

The blade's back can be compared with the [Dec 2025 Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79343,-84.39690&heading=95&pitch=15&fov=60). No full-night photo of the current front was found.

## Theatre front

`web/src/city/regal-front.ts` draws the theatre's own parts of `osm:way:269542271` (arch 1562299154, bay 1562299155, marquee 1562299156, flanks 1562299160 and 1562299161; five of the shell's 18): a blank stucco wall with a stepped, curved parapet, a half-round window under a thick arch, a glass barrel vault, a curved marquee whose black-framed band is a video screen in one plain colour (no adverts, lettering, motion or emblem) and stucco flanks. On the 19th Street frontage from the blade to the east corner, blank stucco also covers the small windows of parts 746812474 (front walls only), 1562299150, 151, 157, 158, 159 and 162; their back and far walls keep their windows. The shell's own geometry is unchanged.

After dark the arch glass has a faint warm glow. The screen is near-black navy by day, like a switched-off screen, and gives off a dim teal only with the other lamps, dusk to midnight, quieter than the red sign (Coordinator, on #1388; the earlier blue-violet was the loudest thing on the street). Only `match-day.jpg` and `match-night.jpg` show the new colour; the other stills of the front predate it. After midnight nothing emits light. These hours are estimates. All dimensions are estimated from the Aug 2023 photograph.

### Heights and the deck

- **Move with `regalBaseNavd88M`** (276.25 m, the Atlantic Station deck, in `regal-sign.ts`): the marquee (4.2–6 m above it), the vault (springs at 6 m, rises 3 m), the shop glass (0–3.2 m) and the entrance walls under them.
- **Absolute**: the arch wall, window and parapet (from `frontDims.datumNavd88M`, 275 m: sill 281, arch crown 298, parapet crest 301.6), the mapped part roofs, the sign centre at 287.3 m and the blade at 282.5 m. 287.3 m is the sign, not the arch crown.
- **Deck off** (this branch, what ships first): the entrance stands at deck height over the present ground. The stills show this case.
- **Deck on**: the arch, roof line and sign do not move and the sign stays clear, checked by a unit test with the shell's floor raised to 276.25 m. It was **not rendered**. `samsolomon/atlantic-deck` carries an older copy of `regal-front.ts`; when it takes this one, keep its `foot = site.structuralBase ?? …` line.

## Limits

- The photo shows a tall beige wall right of the arch; the mapped flank is only 7 m and is drawn at that.
- The marquee's ends are chamfered in a few segments where the real one curves.
- **Deploy needs `pnpm data:bake`, then a `web/dist` rebuild.** The downtown street bakes are fingerprinted against all of `web/src`, so stale ones are rejected and the streets build on the visitor's device. No upstream `pnpm data` run is needed.

## Checks

`regal-front.test.ts` holds the triangle caps, the arch height, the clear space in front of the sign, the marquee on the mapped front edge (the old trace fails it by 5.4 m at x −427), no generic window wall seen from 19th between the blade and the east corner, the lamps' hours, stand-in masses no taller over the street side than what mounts, the shared flags that keep the lit meshes in one draw, both deck cases, and that the shell's walls and rooftop units outside the replaced parts are where they were (a mutation that skips the replaced parts' random draws fails it). `web/tests/regal-midnight.test.ts` runs a real City across midnight and fails if `setRegalClock` is removed from `city.ts`. With `regal-sign`, `building-parts` and `skin-footprint`, 55 tests pass, with the landmark-batch and midnight tests,, and `tsc --noEmit` passes. No timed run was made.

## Review

The coordinator's Codex round on c48632daa found two faults, both fixed: the marquee band traced through the footprint's rear corners, and a browser test that could hang on a closed debug socket. Round 2 on f360be24a found that the rooftop test ignored instance placement and that the front was 4 draws over its price; both are fixed in 7c03c87ca. Codex checked 7c03c87ca and raised one plausible point, the white stand-in's height; it was real and is fixed above, which the next Codex check covered; it found the closed-hours load above, fixed there and not yet reviewed. Earlier, on the sign: `pnpm review` (Codex, gpt-6.2-sol), two rounds, both with one confirmed finding, both fixed. Round 1 on 14b02a718: the sign could stay lit past a simulated midnight (fixed in da6d14b69). Round 2 on da6d14b69: the deploy note omitted the bake (fixed in the commit that adds this section, which changes only this file and was not reviewed again).
