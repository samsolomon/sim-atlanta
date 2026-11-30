# City light today: weather × time of day (study, 2026-11-30)

Main at `2d4efaf4`, no code changes. Dev server, headless Chrome, 3416×1462. Weather is forced per row
(study conditions, not a report); the sun is the real one for 2026-11-30.

- [Sam's view, High](A1-sam-view-high.jpg) · `cam=500,-2357,-39,57,2973` (fitted to Sam's 10:13 screenshot)
- [Sam's view, Low](A2-sam-view-low.jpg)
- [Default opener (Bank of America Plaza), High](A3-opener-high.jpg) · `cam=328,-2322,-40,67,1287`
- [Default opener, Low](A4-opener-low.jpg)
- [Backdrop by time of day, clear](A5-backdrop.jpg) · `cam=-899,-2304,-39,57,2973`

The sim clock keeps running during a pass, so the evening columns in the A sheets were captured up to
about 4 minutes later than labelled. The B sheets compare stills captured at matched clock offsets.

## Step B: one change per sheet (study switches, nothing shipped)

Sam's view, High unless noted. Columns: sunrise +30, solar noon, sunset −30, blue hour.

- [Recommended mix (1+3+7+8)](B-10-pick.jpg) · [on Low](B-11-picklow.jpg) · [sunset moment](B-12-sunset.jpg)
- [Every lever at a glance](B-0-overview.jpg) · [full-size detail](B-13-detail.jpg)
- [1 Weather ladder](B-1-ladder.jpg) · [at 10:13 and 14:00, five cloud values](B-14-weather-ladder.jpg)
- [2 Warm key, cool fill](B-2-warm.jpg)
- [3 Grade lift](B-3-grade.jpg)
- [4 Distance haze](B-4-haze.jpg)
- [5 Shadow strength](B-5-shade.jpg)
- [6 Shadow reach](B-6-reach.jpg)
- [7 Weather-tinted backdrop](B-7-sky.jpg)
- [8 Amber sunrise and sunset](B-8-gold.jpg)

## Cost

Production build, `?perf=run` at the Centennial opener, headless Chrome on the Studio. Today, each lever,
and the mix with all of 1, 2, 3, 7 and 8: High 100 programs and 195 calls, Low 81 programs and
154–155 calls, 60 fps (vsync-capped, so it shows no GPU headroom). Lever 6 costs only in shadow-map
redraw frames:

| Shadow pass draws, 10:13 | today | reach |
|---|---|---|
| High, Sam's view | 142 | 207 |
| High, Centennial opener | 149 | 189 |
| Low, Sam's view | 93 | 150 |
| Low, Centennial opener | 103 | 135 |

## The dark band at low sun

It is the shadow camera's box, not a cloud (City draws no cloud shadows).

- [Shadows on and off, with the box outlined](C-1-band.jpg)
- [Longer reach and an edge fade](C-2-band-fixes.jpg)
