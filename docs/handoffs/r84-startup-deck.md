# R84 City startup, 29 December 2026

The startup builder owns local branch `samsolomon/r84-startup-deck`, code `d2cca3daf` on `cafa2cc26`. The coordinator owns cross-review, PR and A16 confirmation. Rebuild downtown street bakes for both tiers before the web build and deployment. Every site source participates in the bake fingerprint. The aligned street mesh payloads matched the candidate on both tiers.

## Attribution

Production Vite builds with hidden source maps, R83 `172d14837` and R84 `cafa2cc26` with their respective staged data. Each navigation used a fresh private headless Chrome at 6× CPU slowdown, 384 × 692, DPR 1 and mobile emulation. Static loopback, same URL within each block, no live calls.

`/?view=city&clean=1&east=1&q=low&speed=0&t=2027-04-05T14:00:00-04:00&tiles=current&open=board&weather=clear`

For two separate profiles per version, align CDP Profiler samples (500 µs interval) to Performance.NavigationStart, keep samples in the Long Tasks entry ending at `stage:terrain/landmarks 2`, and map V8 function starts with Vite source maps. Sum leaf deltas for self and descendants for inclusive. Times below are sampled Studio ms. R83 has no rooftop kit calls in that task.

| Function at R84 candidate | Candidate self | Candidate inclusive | Fixed self | Fixed inclusive |
|---|---:|---:|---:|---:|
| web/src/city/parked-cars.ts:250 appendParkedCars | 1.6 / 2.4 | 123.6 / 118.9 | 0.0 / 1.8 | 39.1 / 38.8 |
| web/src/city/parked-forms.ts:86 lightCarGeometry | 9.7 / 2.9 | 98.9 / 99.6 | 2.2 / 1.7 | 24.8 / 21.2 |
| web/src/vignette/face-kit.ts:87 packFaces | 34.3 / 31.7 | 79.5 / 79.4 | 2.2 / 4.8 | 16.4 / 15.3 |
| Three BufferGeometryUtils.js:644 mergeVertices | 18.8 / 23.3 | 36.8 / 43.3 | 9.4 / 9.1 | 12.7 / 10.6 |

The profiled task lasted 388 / 374 ms on R83, 561 / 550 on R84 and 382 / 348 after. The three garages have 16, 10 and 8 cars. Each used to pack its own mesh. The fixed roof path keeps at most seven read-only CPU templates, with separate transforms and paint. Instanced lots retain ownership of their own GPU meshes. The existing second yield moves from after One Park Tower to after Omni Atlanta, so seven subsequent landmarks run in the shorter third task. Compare their combined cost too.

The I-85 JSON was in the earlier sections evaluation. Its East S1 span closes a visible Midtown gap even without Buckhead (#1394). Near and far consumers import it only when loading that row. The sections chunk fell from 2,172,775 to 2,065,019 bytes. The lazy chunk is 107,383 bytes. The strip bridge is now dynamically imported inside its existing flag. Previously City loaded a shared street chunk containing the Armour, Lenox and Phipps landmark modules. Source maps now place them in the Models lab entry. The strip-off production check found zero leaks in 85 outputs. It rejects static imports of the viaduct chunk alongside the existing ban on strip modules.

Both tests in `web/tests/startup-deck.test.ts` failed on the original candidate (one module evaluation and two packs instead of one) and passed after. The focused suite passed 106 tests across seven files. One rim check needs the optional strip fixture and skipped. The production build with CHECK_STRIP_OFF=1 and the TypeScript check passed.

## Timing

Eight fresh loads per version in rotating order after the bridge change. CPU profiling and pixel reads were off. No samples discarded. Times in ms, median / worst. Task numbers refer to the pause at the end of each landmark group.

| 8 loads each | R83 | R84 | Fixed |
|---|---:|---:|---:|
| Task 1 | 422 / 429 | 419.5 / 435 | 422 / 430 |
| Task 2 | 303 / 316 | 436 / 445 | 313 / 316 |
| Task 3 | 243.5 / 254 | 266.5 / 288 | 308 / 323 |
| Per-load sum of 2 and 3 | 547 / 568 | 706.5 / 724 | 620 / 636 |
| Later landmark batching | 500 / 535 | 567 / 577 | 657.5 / 688 |
| Ready | 5590 / 5649 | 5907.5 / 5930 | 5916 / 5951 |

The second task went from 1.44× R83 to 1.03×. Its eight durations were 302, 303, 297, 316, 311, 308, 302, 303 on R83, 441, 436, 426, 445, 430, 436, 433, 443 on R84 and 315, 313, 313, 306, 311, 316, 315, 307 fixed. An earlier 16-load comparison before isolating the bridge gave 329, 459.5 and 334 ms medians respectively. No final fixed load requested the lab or viaduct chunk through ready.

Overall ready did not improve. Between `landmarks:batch` and `landmarks:batched`, the fixed build took 90.5 ms longer at the median. In profiles, `materials/landmark-batch.ts:89 normalized` took 220 / 235 ms inclusive on the candidate and 262 / 255 ms fixed. That accounts for only part of the difference. Leave this later stage and the phone's cold final task for separate investigation.

## Frame comparison

Compared candidate and fixed production canvases at first frame and colour reveal, holding shader time at 0.125 and advancing animation callbacks by 100 ms per frame from placement. Real-time grain and reveal timing vary independently of the simulation clock. The default view and `&cam=951,-716,20,37,195` each matched all 265,728 pixels on both frames. SHA-256 prefixes for the PNG pairs were `54daa80e2812e38a`, `6eba3af80489d8ad`, `faf907e848c50b07` and `d1f65aec49793d2b`, respectively.

## Build log

29 December 2026. The extra eighth of a second was parked on three garage roofs. We had 34 cars and were building a new mesh for every stall, even when the next sedan differed only in paint. Sharing the bodies and moving an existing pause brought the second landmark task from 436 to 313 ms in throttled Chrome. Four frames matched byte for byte. The 106 KB of I-85 geometry that first caught our eye loaded earlier. Now it waits for the row that actually draws the road. We still have a puzzle further down the load, where combining the landmarks took back the time we saved.
