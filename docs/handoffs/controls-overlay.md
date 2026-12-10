# Controls flash and Controls menu row (release 45)

The first-visit hint pill is gone. Each fresh load now flashes the controls for the view and input
once the scene is ready (4 s, 600 ms fade, no fade with reduced motion), and the menu has a
**Controls** row that opens the same list in the detail panel. The rows live in `controlRows`
(`web/src/ui/status.ts`). Deploy needs only a `web/dist` rebuild.

![Desktop: the flash and the panel](../log/controls-overlay/desktop.jpg)
![Phone: the flash and the sheet](../log/controls-overlay/phone.jpg)

## What was verified

Headless Chrome with real CDP input events (not page-dispatched ones).

| Gesture | City | Map | Models |
| --- | --- | --- | --- |
| WASD, arrows | moves | moves | not listed |
| Q, E | rotates | **nothing: dropped** | not listed |
| + / − | zooms | zooms | zooms |
| Drag | moves | moves | rotates |
| Right-drag | rotates and tilts | rotates and tilts | not tested, not listed |
| Mouse wheel | zooms | zooms | zooms |
| Trackpad two-finger scroll | tilts (sideways rotates) | zooms: **tilt dropped** | not listed |
| Trackpad pinch | zooms | no change from the synthetic event; not listed | not listed |
| Touch drag, pinch | move, zoom | move, zoom | rotate, zoom |
| Twist, two fingers up/down | rotate, tilt | rotate, tilt | not listed |
| Click or tap | selects a train (streetcar) | selects a train | not listed |

Bus and crossing picks were read from the code (`city/pick.ts`, the Map's click handler), not
clicked. No physical trackpad or phone was used.

## Choices to check

- **Right-drag** is listed though it wasn't asked for: a mouse has no other way to tilt.
- **Inspect** says "Click a train or bus" in City, not "anything": only vehicles are picked there.
- **Models** gets a two-row flash; the old pill was hidden there.
- The flash is `aria-hidden`; the menu panel is the screen-reader route.
- It never shows with `?perf` (share previews, `test:perf`) or `?clean`. **Any other capture
  taken within about 5 s of ready now includes it: add `&clean`.** `four-side-sheet.mjs`,
  `stream-blink.mjs` and AGENTS.md's URL options are updated.

## Cost

City on a held clock, settled for 30 s, with the card put back on screen and taken off again:

| | Before | With the card | After |
| --- | ---: | ---: | ---: |
| High: draws / programs | 148 / 102 | 148 / 102 | 148 / 102 |
| Low: draws / programs | 111 / 87 | 111 / 87 | 111 / 87 |

Triangles were identical too (4,737,585 and 1,624,880). The card is DOM; on High its backing is
one more rect for the existing glass pass (`glass.prepare` in `city/city.ts`). `test:perf` was
not run, since `?perf` suppresses the card.
