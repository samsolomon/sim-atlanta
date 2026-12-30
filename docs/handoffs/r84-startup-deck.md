# R84 City startup, 29 December 2026

The startup builder owns local branch `samsolomon/r84-startup`, code `1fe77d8f9` on `cafa2cc26`. The coordinator owns cross-review, PR and A16 confirmation. The local phone candidate has matching downtown street bakes for both tiers. Regenerate them before rebuilding and deploying after integration. Every site source participates in the bake fingerprint. The aligned street mesh payloads matched the candidate on both tiers.

## Attribution

Production Vite builds with hidden source maps, R83 `172d14837` and R84 `cafa2cc26` with their respective staged data. Each navigation used a fresh private headless Chrome at 6× CPU slowdown, 384 × 692, DPR 1 and mobile emulation. Static loopback, same URL within each block, no live calls.

`/?view=city&clean=1&east=1&q=low&speed=0&t=2027-04-05T14:00:00-04:00&tiles=current&open=board&weather=clear`

For two separate profiles per version, align CDP Profiler samples (500 µs interval) to Performance.NavigationStart, keep samples in the Long Tasks entry ending at `stage:terrain/landmarks 2`, and map V8 function starts with Vite source maps. Sum leaf deltas for self and descendants for inclusive. Times below are sampled Studio ms. R83 has no rooftop kit calls in that task.

| Function at R84 candidate | Candidate self | Candidate inclusive | Fixed self | Fixed inclusive |
|---|---:|---:|---:|---:|
| web/src/city/parked-cars.ts:250 appendParkedCars | 3.9 / 1.6 | 118.8 / 114.9 | 3.9 / 0.0 | 15.9 / 15.0 |
| web/src/city/parked-forms.ts:86 lightCarGeometry | 1.8 / 2.9 | 99.9 / 88.0 | 0 | 0 |
| web/src/vignette/face-kit.ts:87 packFaces | 37.6 / 20.7 | 76.7 / 70.9 | 0 | 0 |
| Three BufferGeometryUtils.js:644 mergeVertices | 14.2 / 16.9 | 32.1 / 45.1 | 0 | 0 |

The profiled task lasted 395 / 401 ms on R83, 535 / 534 on R84 and 387 / 418 after. The three garages have 16, 10 and 8 cars. Production Vite now packs the seven light bodies once from the same source as the Lab. Roofs read their Float32 positions, byte colours and kinds, and Uint16 indices directly. Only placement and tint remain per car. Both tiers keep the original draws, programs, triangle order and first picture. Development and the diagnostic pack-off mode retain live generation.

## What the second task concealed

In a separate eight-load rotation, R83 was ready at 5792 ms. Caching only the meshes and moving the yield gave 6068.5 ms. Restoring the original yield gave 6029 ms. It transferred 49 ms between tasks 2 and 3, while batching stayed at 657 versus 667 ms. Omitting just the roof cars gave 5768 ms ready and 501 ms batching. This isolated the roof path without bisecting unrelated merges. Commit `12c716ab9` bakes the bodies and `1fe77d8f9` restores the original yield. All final task comparisons cover the same buildings.

The cost spread to unchanged callers. In two profiles per version, summed self time in Three's BufferAttribute getX, getY and getZ through ready averaged 152 / 300 / 163 ms (R83 / candidate / fixed). The R84 roof path ran these shared accessors on mixed attribute types. The exact engine optimization mechanism is unproven. Inclusive times below overlap and should not be added.

| Profile interval and function | R83 | R84 | Fixed |
|---|---:|---:|---:|
| Landmark group 3, computeVertexNormals | 18.3 | 39.1 | 19.3 |
| Batching, landmark-batch.ts:89 normalized | 226.0 | 227.8 | 218.2 |
| Batching, fromBufferAttribute | 113.9 | 162.9 | 113.7 |
| Batching, computeBoundingBox | 62.5 | 86.9 | 57.8 |
| Placement to first frame, computeBoundingSphere | 52.4 | 65.4 | 51.8 |

The I-85 JSON was in the earlier sections evaluation. Its East S1 span closes a visible Midtown gap even without Buckhead (#1394). Near and far consumers import it only when loading that row. The sections chunk fell from 2,172,775 to 2,107,619 bytes including the new templates (42,600 bytes or about 11.5 KB gzip over the cache-only version). The lazy chunk is 107,383 bytes. The strip bridge is now dynamically imported inside its existing flag. Previously City loaded a shared street chunk containing the Armour, Lenox and Phipps landmark modules. Source maps now place them in the Models lab entry. The strip-off production check found zero leaks in 85 outputs. It rejects static imports of the viaduct chunk alongside the existing ban on strip modules.

Both tests in `web/tests/startup-deck.test.ts` failed on the original candidate (one module evaluation and two packs instead of one) and passed after. The focused suite passed 134 tests, including exact round trips of all seven bodies. One rim check needs the optional strip fixture and skipped. The production build with CHECK_STRIP_OFF=1 and the TypeScript check passed.

## Timing

Eight fresh loads per version in rotating order. Profiling and pixel reads were off. No samples discarded. Times in ms, median / worst. Task numbers refer to the pause at the end of each landmark group.

| 8 loads each | R83 | R84 | Fixed |
|---|---:|---:|---:|
| Task 1 | 454 / 466 | 454 / 466 | 457 / 467 |
| Task 2 | 338 / 344 | 480 / 487 | 352.5 / 358 |
| Task 3 | 264.5 / 284 | 287.5 / 306 | 264.5 / 281 |
| Sum of 2 and 3 | 603.5 / 626 | 767.5 / 788 | 618.5 / 639 |
| Landmark batching | 536 / 551 | 614 / 621 | 531.5 / 692 |
| Placement to first frame | 290.5 / 300 | 336.5 / 347 | 300.5 / 307 |
| Ready | 6079 / 6124 | 6417.5 / 6489 | 6099 / 6722 |

Fixed ready was 20 ms (0.33%) above R83, within both Studio limits. The slowest fixed load still exceeded the candidate's worst. Ready samples in run order were 6159, 6101, 6036, 6037, 6044, 6097, 6171 and 6722 ms. No fixed startup requested the lab or viaduct chunk through ready. Check cold final tasks on the A16 separately.

## Follow-on work

The Lenox branch for #1452 at `cff4fc9bd` still calls `parkedGeometry` per roof car and in its footprint scan. At integration generate the template table from its new catalogue, including any fallback shapes used on roofs, and preserve the direct reads in both paths. Instanced Lenox lots own separate GPU meshes. #1418 has no new decks here to verify. Use the shared roof path and repeat the ready gate when adding more stalls. The extra vertices still cost time even with the bodies prepacked.

## Frame comparison

Compared candidate and fixed production canvases at first frame and colour reveal, holding shader time at 0.125 and advancing animation callbacks by 100 ms per frame from placement. Real-time grain and reveal timing vary independently of the simulation clock. The default view and `&cam=951,-716,20,37,195` each matched all 265,728 pixels on both frames. SHA-256 prefixes for the PNG pairs were `54daa80e2812e38a`, `6eba3af80489d8ad`, `faf907e848c50b07` and `d1f65aec49793d2b`, respectively.

## Build log

29 December 2026. Three garage roofs with 34 cars slowed down even the buildings we had left alone. Caching the cars made the second landmark task look healthy, but the city still opened late. Taking the cars out brought ready back to the last release. We kept them in the first picture by packing seven bodies at build time and reading their coordinates and colours directly. On throttled Chrome the gap fell from 338.5 ms to 20 ms. All four frame pairs matched byte for byte.

## East S1 retry follow-up

The startup builder followed up on the coordinator’s review of `32aae624a`. A failed far viaduct import now uses the row’s 1, 4 and 10 second retry delays. If the fourth import also rejects, the far row draws without the deck. In the near view a failed import rejects `addSection`. The area notice’s Retry action calls `retryFailed()` and requests the section again. A browser that remembers the rejection can keep failing that near request. A failed speculative prefetch stays quiet until requested. The 48 focused tests passed, including both far module cases and a simulated East S1 section rejection followed by a successful retry. TypeScript passed. The coordinator owns integration and the phone check.

## Main integration, 30 December 2026

Startup builder merged shipped `385f0539d` into `9d474425a` on `samsolomon/r84-startup-main`. Tested code `d7d063357`. The coordinator owns the draft PR, CI and Claude review after Wednesday 11:00. Refs #1455. Rebuild both street bakes before the release build and deploy. The strip remains off.

The new dealer chose 13 models across the three roofs, up from seven possible on the release. Bake all 15 eligible models because the dealer also measures the work van to rule it out. Main and integration matched every expanded position, colour and triangle in order. At 960 × 800 Low with the pinned clock above, both first-frame and colour PNGs matched byte for byte in each pair. Cameras below use URL arguments, with tilt clamped to at least 20 degrees.

| Roof and camera | Cars | Vertices / triangles | First draws / programs, main and integrated | Colour draws / programs, both |
|---|---:|---:|---:|---:|
| Landmark `969,-718,-90,10,150` | 16 | 5940 / 1980 | 58 / 9 | 36 / 24 |
| International `466,-624,270,25,150` | 10 | 3582 / 1194 | 74 / 9 | 39 / 27 |
| Peachtree International `333,-671,0,2,150` | 8 | 2886 / 962 | 74 / 9 | 38 / 27 |

Four alternating cold loads each at 6× in the exclusive Studio window, using the 384 × 692 setup above without capture hooks. Ready in ms on main was 5721, 5687, 5683, 5663 and on integration 5424, 5472, 5435, 5358. Median fell from 5685 to 5429.5 ms (4.5%). All 116 focused tests and the full build passed, with 253 share entries and no strip leaks in 46 outputs.
