# Brookwood cold frames · #1309

Strip owner on `samsolomon/cold-frame-plan-1309`, based on `ccc7e3472`. Plan only. Hold [the direct opening experiment](https://github.com/samsolomon/sim-atlanta/pull/1596) until this work is measured.

At `cam=1300,-6000,0,55,370`, R88 Low on the A16 had 301 frame gaps over 25 ms. A separate run without screenshots recorded these three stalls. Both used the release timetable and road overlay `c6285d53`.

| Gap | Evidence and proposed change |
| --- | --- |
| 433 ms | A 314 ms task followed the road packet and preceded an 84 ms render. A desktop replay measured 31.4 ms in Gold support clearance and northern rail assembly before publication. A 541,560-byte upload followed. Yield between support batches and rail sections, retaining the road arrays, reservation and cancellation checks through the last support. Publish once. |
| 367 ms | The first update took 124 ms and rendering took 197 ms. Desktop timings put 7.1 of 19.4 ms in the train block, including CQ400 geometry and bounds. Prepare the required cab and body variants incrementally before first use, preserving the first visible pose. Warm depth, Lambert, Ink, TiltShift and Grade separately. |
| 144 ms | A 102 ms task preceded the frame where the program count rose from 10 to 11. Desktop program 11 was Basic. Check the task on the device before assigning it to a shader. |

Use the existing scratch target with the same lights, clipping and colour format. Schedule one cold draw at a time and keep uploads off the first visible frame. Check `KHR_parallel_shader_compile` on the A16. Where supported, poll completion on later frames. Keep a synchronous fallback and pause optional work on touch.

Repeat on the frozen data without screenshots. Require a longest gap of at most 150 ms, fewer than 301 gaps over 25 ms through the last mount, and no regression in first detail. Compare strip-disabled outputs and release bake bytes, geometry buffers and settled views. Record program count and reservation peaks. No ceiling changes.
