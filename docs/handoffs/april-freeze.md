# April load freeze (#1379)

## Phone gate

Times are milliseconds since navigation, in execution order. The task column is the buffered browser Long Tasks entry that starts at the frame gap. Ready is when the gate has seen both `city:first-frame` and `city:revealed`.

| Load | Frame gap start–end | Gap | Task start | Task duration | Ready |
| --- | ---: | ---: | ---: | ---: | ---: |
| 00 R81 | 6920.1–7716.1 | 796.0 | 6919.9 | 750 | 7633.1 |
| 01 R82 | 7122.1–8702.8 | 1580.7 | 7121.7 | 1535 | 8638.9 |
| 02 R82 | 6604.0–7552.6 | 948.6 | 6603.9 | 896 | 7472.6 |
| 03 R81 | 6292.3–7071.0 | 778.7 | 6292.1 | 723 | 6989.3 |
| 04 R82 | 6561.1–7620.3 | 1059.2 | 6561.0 | 1007 | 7533.7 |
| 05 R81 | 6662.1–7419.7 | 757.6 | 6661.9 | 696 | 7331.3 |
| 06 R81 | 6195.5–7013.4 | 817.9 | 6195.4 | 755 | 6929.9 |
| 07 R82 | 6548.4–7489.3 | 940.9 | 6548.1 | 893 | 7413.7 |

The same opening task straddles ready on all eight runs. In paper mode City first draws a white scene and then warms the first colour frame behind that still. The reveal resolves after the colour submission (`web/src/city/white-model.ts:217–272`). The median longest task rises from 736.5 to 951.5 ms (+215 ms), and the task accounts for 92–97% of each worst gap. All eight records order `city:built → city:atmosphere → city:placed → city:first-frame → city:areas-released → city:revealed` before the first area marker. Other large tasks occur earlier in both releases (second-longest 479–553 ms). The opening observer saves phase names in order and timestamps ready, with no per-phase times or stacks (`gate.mjs:44–76`). These files carry `longTasks`; the study-only `marks`, `slices` and `long` arrays (`page.mjs:3–13`) are absent. All sampled frames carry only `t`. The one `detail.heap` reading follows all areas and the 4.5 s tail (`run.mjs:126–129,148–154`), so the phone files cannot measure GC across the gap. The timing localizes the gap to the first-colour/reveal window.

## Ranked hypotheses

1. **First colour frame submission, amplified by shaped vehicle assets.** The gate's opening task spans ready, and City submits through the same composer for the white and colour frames (`web/src/city/city.ts:3488–3521`). New shaped traffic is a real strip-off difference (`city.ts:1436–1439`, `web/src/city/road-traffic.ts:104`, #1355/#1367). At all areas the April R82 view draws 1,700 more triangles in each run. First-use upload, shader compile, native rendering and GC remain possibilities. Spring canopy load may compound the first frame even though the tree path is shared.
2. **Existing seasonal setup on the opening path, or GC from changed allocations.** City sets the day on terrain/world and existing boards (`city.ts:2712–2722`). The diff shows no new leafy-only tree path in strip-off City. R82 factors out the existing bare-crown veil with the same geometry settings (`web/src/trees/winter.ts:196–228`). Profile both the scene update and rendering before attributing this to trees.
3. **Low priority for the named strip and retirement suspects.** #1339's tree camera and #1346's fixed-trunk veil are on the strip path (`city.ts:1630–1633`, `web/src/city/tiles/runtime.ts:277`, `web/src/city/tiles/near-trees.ts`). #1363's distant update also requires the strip (`city.ts:3451–3455`). Both April production builds compile it off (`web/build-flags.ts:3–9` and the gate arm record). #1353 really ships, but its retirement call runs on section disposal (`web/src/square-board/sections.ts:665–668`), while the worst gap occurs at ready before the later area markers.

The April row uses `open=board`, Low, clear, and a fixed April 5, 2027 at 14:00 EDT clock (`run.mjs:83–89`). `actions.mjs` changes camera only for the study rows. The April row takes City's unmodified full-board pose (`city.ts:2659–2682`).

## Studio setup

The comparison builds are separate, unminified Vite production builds with sourcemaps and `__CITY_STRIP__=false`, each staged with its release's shipped data. The transport-bake geometry payload checksums match across releases. Each navigation uses a fresh Chrome profile, 384 × 692 CSS pixels at DPR 1, 6× CDP CPU throttling, and the April gate's URL. Captures start before navigation and continue until all 12 areas have mounted plus 4.5 seconds. The initial diagnostic pass discarded runs with a competing process at 65% of one core. The coordinator subsequently directed the timed ABBA comparison to log host load and top CPU users before and after each run and retry for competing project workers or a matched pair with a task more than 2× its twin. Metadata indexing, the VM, and the self-hosted Actions runner remain logged as shared load. The gate’s opening and April rows use different camera poses and clocks, so the phone data alone cannot isolate season.

### Timed ABBA results

The Studio reproduced a small increase in the reveal task. The median rose from **365.5 to 377.0 ms (+11.5 ms)**, versus +215 ms on the phone. Studio median reveal frame gaps were 414.4 and 426.4 ms. The longest overall Studio task occurred earlier in all eight loads and its median fell from **529 to 495 ms**.

| Load | Max task start / duration (ms) | Worst gap (ms) | Reveal task start / duration (ms) | Reveal GC (ms) | Adjacent frame heap (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 00 R81 | 4886.0 / 534 | 549.0 | 6124.0 / 366 | 5.3 | 261.7 → 262.2 |
| 01 R82 | 1093.0 / 496 | 510.2 | 6251.4 / 371 | 4.0 | 242.1 → 257.9 |
| 02 R82 | 1175.1 / 521 | 534.1 | 6494.9 / 380 | 1.3 | 255.4 → 270.4 |
| 03 R81 | 5004.6 / 533 | 548.5 | 6247.4 / 367 | 2.7 | 279.8 → 278.5 |
| 04 R82 | 1111.8 / 494 | 507.6 | 6271.5 / 374 | 1.9 | 247.5 → 236.1 |
| 05 R81 | 4918.6 / 525 | 540.0 | 6145.3 / 365 | 3.6 | 279.9 → 275.8 |
| 06 R81 | 4842.0 / 517 | 531.9 | 6064.6 / 360 | 1.6 | 270.0 → 270.6 |
| 07 R82 | 1073.4 / 490 | 502.4 | 6185.1 / 388 | 3.5 | 247.8 → 235.8 |

- **Reveal stack, all eight.** `City.frame → EffectComposer.render → RenderPass.render → WebGLRenderer.renderBufferDirect → setProgram → WebGLProgram.getUniforms → onFirstUse`. City submits colour before resolving reveal (`web/src/city/city.ts:3488–3506`, `web/src/city/white-model.ts:245–272`). Three.js 0.180 links at program creation. First use reads link diagnostics and populates uniform and attribute locations (`three/build/three.module.js:6489–6590`). The profiles show shader startup on the colour frame and do not isolate an individual GL query. The reveal tasks contain at most 5.3 ms of main-thread V8 GC, all minor. The trace recorded zero MajorGC and zero incremental-marking events in those tasks.
- **Largest task, R81 (00, 03, 05, 06).** Between the MARTA stage and renderer setup, with the lights mark inside the task. Sampled stacks include `createCity → stationBerths → sOnPath` (`web/src/city/ghost-stations.ts:221,241`) and `createCity → CityBuses → busGeometry → box → geo` (`web/src/city/buses.ts:76`, `web/src/vignette/xcelsior.ts:79,89,154`).
- **Largest task, R82 (01, 02, 04, 07).** The first downtown landmark build step follows the alignments mark. Sampled stacks include `createWestin → facadeMaps / skylineReflection` and `createPeachtree191 → graniteWindowAtlas → atlasPixels` (`web/src/city/city.ts:802`, `web/src/city/westin.ts:17,91`, `web/src/city/peachtree-191.ts:37,129`, `web/src/city/johnson-burgee.ts:44,79`).
- **Host load.** Accepted start/end 1-minute load averages span 2.1–10.3. Metadata indexing reached 122% of one core and media analysis reached 166% at those snapshots. VM readings were 1.5–43.1%. The accepted pairs were all within 2× and no accepted load had a detected competing project worker at a sampled check.

R82 renders one held Streetcar at the pinned April clock, `marta:terminal:0-49620-20270405`. Its three visible meshes total 2,112 faces. Each R82 load links 42 programs during reveal and has 47 resident keys. Each R81 load links 41 and has 46 resident keys. The additional key is the `stockLight`/`stockNight` Lambert program. City adds the inferred terminal states in `web/src/core/trains.ts:39–56`, holds the Streetcar across the terminal gap in `web/src/sched/public-terminals.ts:302–315`, and draws it using the S70 passenger material (`web/src/city/streetcar-cars.ts:99–106,125–153`, `web/src/vignette/streetcar.ts:50`, `web/src/vignette/crescent-stock.ts:336–349`). This is the visible #1365 timetable difference at 14:00 EDT. The Studio run establishes the extra shader and a small reveal delta. It cannot attribute the larger phone delta to that shader or to GC.

## R83 release gate

The held car uses its existing passenger material. City queues one visible section for the existing scratch warm-up while the white model settles. If a held car first comes into view on the colour frame, the still holds for that warm-up step.

Run April in the R83 gate with eight loads per arm, R83 against R82, at Low, clear, full board, and a fixed clock of April 5, 2027 at 14:00 EDT. Apply the **900 ms worst-gap limit** to R83. There is no separate phone A/B for this change.

Before the measured loads, run one arm-check at the same URL on each arm. At the colour reveal, find the visible sections of `marta:terminal:0-49620-20270405` under City’s `Atlanta Streetcar cars` group. Confirm all three sections are drawn and project into the viewport using the active camera. Save the check with the arm metadata. The warm-up comparison is invalid if either arm omits the car or changes the clock, Low tier, or camera.

The browser regression uses the same pinned clock and camera. Before the fix, the held/no-held comparison linked 42 versus 41 keys in the reveal frame. With the fix, the two sets match, with the three held sections still visible and their passenger program resident. Matched stills use `cam=-45,-616,32,53,155` and Low at the April clock.
