# Olympia Building Coca-Cola sign

2026-12-20 · Owner: Coke sign worker · [Issue #1174](https://github.com/samsolomon/sim-atlanta/issues/1174)

High City uses tapered hand-drawn lettering and a red sign face. Both sides use the existing Olympia shell and night overlay. Low retains its original sign geometry. README and LICENSE carry the brand-artwork exclusion. The in-app credits contain no radio licence exclusion.

The [build log](../build-log.md#2026-12-20--the-coca-cola-disc-at-five-points) records the photos and dimensions. Sam reviews the stills in the draft PR before any merge.

## Matched cameras

City High, 1440 × 900 at DPR 1, with time pinned to 2026-12-14 at 14:00 or 23:30 Atlanta time. Use `?view=city&q=high&speed=0&clean&cam=190,-52,350,62,150` with `t` set to the desired clock. The orbit camera position was `[213.00, 65.30, 78.43]` in City metres.

For the street view, also use `&dev&mindist=20` and run this in the dev browser after City loads. The camera position was `[149.54, -1.70, 13.89]` in City metres.

```js
const { camera, controls } = window.__cityDev;
controls.maxPolarAngle = Math.PI / 2;
window.__setView(30, 87.4, 75, 187, -51);
camera.setViewOffset(1440, 900, 0, -420, 1440, 900);
```

[Street night comparison](../log/olympia-coca-cola/street-night.jpg) · [Street day comparison](../log/olympia-coca-cola/street-day.jpg) · [Orbit day comparison](../log/olympia-coca-cola/orbit-day.jpg) · [Orbit night comparison](../log/olympia-coca-cola/orbit-night.jpg)
