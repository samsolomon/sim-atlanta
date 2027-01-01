# Brookwood cold frames · #1309

Strip owner on `samsolomon/cold-frame-plan-1309`, based on `ccc7e3472`. Plan only. Hold [the direct opening experiment](https://github.com/samsolomon/sim-atlanta/pull/1596) until this work is measured.

R88 Low on the A16 at `cam=1300,-6000,0,55,370` had 301 frame gaps over 25 ms. The gaps below come from a separate replay without screenshots. A third replay added CPU sampling, WebGL timings and phase markers. All used R88 data and road overlay `c6285d53`.

| Gap | A16 profile and proposed change |
| --- | --- |
| 433 ms | Repeated at 378 ms with a 280 ms task outside the frame callback. Gold support clearance and northern rail assembly took 188 ms together, before a 541,560-byte buffer upload and 6.9 ms texture update. Yield between support batches and rail sections. Keep the road arrays, reservation and cancellation checks through the last support, then publish once. |
| 367 ms | Repeated at 422 ms. The 185 ms update included shadow bounds, train states and first CQ400 geometry. Cache static bounds and prepare cab and body variants in slices. Keep the first pose on the selected clock. The 165 ms render linked depth, two Lambert variants, Ink, TiltShift and Grade. Warm them separately with matching targets and clipping. |
| 144 ms | The 102 ms task repeated at 118 ms. CPU samples put about 98 ms in downtown arterial traffic construction, including streetcar conflicts and signal heads. Split those loops first. Program 11 (Basic) linked afterward. |

This A16 lacks `KHR_parallel_shader_compile`. Spread cold draws over frames and defer optional work during touch. Where supported, poll completion on later frames.

Repeat through the last mount with and without profiling. Require a longest gap of at most 150 ms, fewer than 301 gaps over 25 ms and no delay to first detail. Compare strip-disabled outputs and release bake bytes, geometry buffers and settled views. Record program count and reservation peaks. Keep all ceilings.
