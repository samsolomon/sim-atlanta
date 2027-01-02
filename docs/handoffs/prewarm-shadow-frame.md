# Warm-up draws and the shadow redraw

Branch `samsolomon/prewarm-off-shadow-frame`, Refs #1646.

At High West, 17:30, one frame could draw 223 against the 220 ceiling: a full shadow redraw (86), the finishing passes with bloom on from dusk (23), and the scene with 12 warm-up draws in it (114). `Prewarmer.step` in `web/src/core/prewarm.ts` now waits one frame when City redraws the sun's shadow map. When redraws run back to back it draws at most four, so a row that is loading still gets through before its four-second limit. An area's compile-ahead waits the same one frame.

To repeat the worst case, set `renderer.shadowMap.needsUpdate` on every frame from 11.5 to 15 s after the camera settles at High West, 17:30, speed 30. Release 98 reaches 223 each time.

The margin is still thin: the same frames without any warm-up reach 214 to 215 of 220 at dusk.
