# Low colour warm-up · Refs #1645

The strip loading owner tested `samsolomon/colour-warmup-1645` at `451c8fd90` on `5a242c408`. The first colour draw on a cold A16 links many programs at once. Start after the first paper draw, while the paper is visible. Try the costly visible surfaces first and draw at most one representative per frame into the existing scratch target. Input, Follow and the end of the 420 ms scheduling window leave the remaining materials for the ordinary draw. An in-progress shader link can still run past that window.

## Cache check

The Chrome test warms three different keys, changes material instances and observes three hits on the real colour target. Stopping after one key yields one hit and two misses. The prewarm suites passed 18 tests and the web typecheck passed.

On a marked production build, instrumented desktop Low recorded the renderer program keys on scratch and the first real colour draw. The first version warmed a Connector sedan whose entire group was replaced, releasing its program. The branch skips that transient fleet. The measurements include any existing streetcar prewarm on that layer.

| Opening | Distinct scratch keys | Used on first colour | Recompiled | New programs on first colour |
|---|---:|---:|---:|---:|
| Downtown | 29 | 29 | 0 | 18 |
| Midtown | 6 | 6 | 0 | 1 |
| Brookwood | 3 | 3 | 0 | 1 |

The A16 comparison follows R97 and the wide-view run. Check Ready, the first colour gap, cancellation on touch, and the first real draw of each warmed key. Rebuild the web bundle and the normal release bake. There is no asset or budget change.
