# GA 400 overlap · 27 December 2026 · Refs #1244

Road study owner on ga400-overlap from 627875e98. Coordinator owns push and integration. **Stop at this junction.** **The native ledger refuses near S1 plus full R16 even with GA 400 removed.** The fixed-camera replay fits the existing selection and forced-GC gates only with S1 kept far while R16 builds and road detail deferred until R16 retires. No changes to City, the frozen kit, production packets or ceilings.

[Stack High](../log/ga400-overlap/junction-high.webp) · [Low](../log/ga400-overlap/junction-low.webp) · [Round trip High](../log/ga400-overlap/jump-high.webp) · [Low](../log/ga400-overlap/jump-low.webp) · [Per-phase ledger](../log/ga400-overlap/ledger.json) · [Raw frames, reservations and controls](../log/ga400-overlap/samples.json.gz)

## What actually ran

Fresh Studio Chrome tabs, mobile viewport 384 × 692 at DPR 2.8125, daylight, frozen camera-test kit 1d92fa5e28ba6f528e735606fcc4026b1e975125. Untimed lock. The injected study uses the populated 5A scene, native lookAt, projection and admission, and the same [first placement and source tiers](../log/ga400-first/README.md). Both full grids, kit roads, expanded piers and AFC shell and lights draw even when off camera. No credit for displaced terrain. The road ends and triangular ground intersections in the stills show where the grids overlap. This proves cost and handover only. Production needs terrain replacement, lighting parity and ground checks.

Open S1 at (2650, −6100), request (1000, −6400), look north at (1000, −6450) from 540, 800, 1600 and 2200 m, then the stack and (200, −9300). Jump to (1000, −6400) and back at 1600 m, tilt 53°, bearings 180° south and 0° north. Both targets landed, released pending requests and restored identical inside selection after readmission. Zero parent share or missing/duplicate strip coverage in 1,253 Low and 1,298 High sampled frames. This is the kit's projected area test, not pixel segmentation.

1. **Cover before dispatch.** Seven known leaves use existing skyline and 192 px ground paint baked into vertex colour, 10 m interiors and 5 m seams. Reserve twice packet bytes before fetching, publish and pin until projected or replaced. The control cut from S1 exposed 40.00% parent ground and the later stack cut reached 100%. Waiting for the next refresh still missed one frame. Prepublication brought both to zero. At the first R16 landing Low changed from 100,972,132 B / 1,316,899 triangles / 194 draws to 100,973,430 / 1,329,563 / 193. High went from 178,733,633 / 2,209,189 / 202 to 178,734,931 / 2,221,853 / 201. The single incoming cover used 211,662 B decoded plus 211,662 B uploaded. At reversal the covers together reached 851,670 + 851,655 B.
2. **Shed optional detail first.** Near S1 with road detail held 68,118,514 / 109,947,435 B Low / High. Adding R16 on paper would exceed capacity by 20,932,594 / 15,575,595 B. Even after dropping detail both first requests were rejected. With S1 far, full construction reservations of 53 / 118 MiB, 800k / 1.6M triangles and 110 draws were accepted at 101,589,922 / 182,101,282 B total. High retained the east-s1 ticket. Low released it and kept the opposite far representation. On the jump back into R16, Low retried after dropping the optional child, index and atlas. High admitted immediately at 212,238,652 B. R16 was pending for 174 / 205 sampled frames on that jump. The return held R16 for 7 / 6 frames while moving onto cover. Only after retirement did the two batches return.
3. **Batch by window.** The same facade material carries warm lamp faces. Direct typed views of one packet cost 2,290,876 / 2,574,118 B decoded and WebGL bufferData received 2,290,860 / 2,574,102 B. Charge twice the larger amount including padding. At the inside pose with covers the observed combined road and cover payload was 5,402,650 / 5,969,134 B. These counts exclude driver staging. No extra program or texture at either matched mount.

| Stack selection | Bytes | Triangles | Draws | Rendered triangles / calls |
|---|---:|---:|---:|---:|
| Low ground | 68,043,905 | 759,566 | 102 | 96,803 / 14 |
| Low detail | 72,625,657 | 850,708 | 117 | 187,945 / 29 |
| Low batched | 72,625,657 | 850,708 | 104 | 187,945 / 16 |
| High ground | 94,201,394 | 817,748 | 104 | 106,580 / 20 |
| High detail | 99,349,630 | 924,163 | 119 | 212,995 / 35 |
| High batched | 99,349,630 | 924,163 | 106 | 212,995 / 22 |

## Limits and gaps

Independent maxima include held, pending and replacement reservations. Selection differs from whole-renderer counters, which include the rest of City.

| Measurement | Low | High |
|---|---:|---:|
| Selection peak B against 98 / 208 MiB | 102,253,446 | 214,998,499 |
| Peak triangles against 1.5M / 5.5M | 1,378,352 | 2,346,100 |
| Peak draws against 220 | 205 | 211 |
| Minimum frame spare B / triangles / draws | 507,002 / 121,648 / 15 | 5,865,156 / 3,162,532 / 9 |
| Minimum spare including between-frame events | 507,002 / 121,648 / 15 | 3,105,309 / 3,153,900 / 9 |
| Sampled scene geometry MiB | 170.90 | 259.86 |
| Largest phase-end heap after GC MiB | 336.19 | 416.35 |
| Forced-GC peak MiB | 337.24 | 435.92 |
| Raw frame heap peak MiB | 454.61 | 549.82 |
| Whole renderer peak triangles / calls | 2,047,576 / 127 | 6,598,297 / 197 |
| Peak programs / textures | 81 / 85 | 96 / 102 |

Low stays below 210 geometry, 370 after GC and 400 peak, High below the 460 HEW comparison using the repository's one-second forced collection convention plus phase ends. Raw readings between collections exceed those numbers. No continuous heap guarantee. Geometry is sampled at collections and phase end. The dedicated HEW route and normal High visit were not rerun. No draw on the ten-program reserve, no change to the 98/100 policy. Existing R16 and strip assets change counters across poses.

Maximum rAF gaps for initial construction, back and return were 66 / 55 / 57 ms Low and 62 / 57 / 52 ms High. Forced collection round trips in those windows took 43–68 / 51–65 ms. These include CDP overhead. No attribution to natural GC or timed phone claim. The instrumented tab sampled actions through settle, excluding still capture. Full R16 is charged while pending. Existing scene resources use native ledger prices. Driver residency, exact concurrent allocator copies, near S1 plus R16, and road detail during R16 construction remain unmeasured.

**Paper check.** Replaying the 1,629 / 1,630 archived checked events with the original single-copy placement missed Low by 2,500,355 B and High by two draws. Adding the new double charge everywhere would reach 107,112,853 / 195,268,007 B and 219 / 222 draws before batching, 206 / 209 after. Batching alone still fails Low. Do not extrapolate the measured spare to unknown destinations. A general design needs projected destination selection, cancellation under repeated input and a measured device run.

## Before any rollout (coordinator read of the High still, 27 December)
- **Clear the old paint.** In the High stack still the old painted roads show as ragged dark patches through the new ground beside the junction. The study does not clear them (no displaced terrain). Before any rollout the old paint must be cleared under the packed roads.
- **Run the edge into the road.** The highway stops dead at the window edge. The packed road must run into the painted road at the window boundary instead.

## Repeat offline

Use the frozen camera kit directory K, a fresh scratch directory T and the checked 5A archive E containing both south-peak files. Run heavy commands with the untimed Studio lock after listing holders. In this example heavy wraps each command with the lock and a timeout.

```sh
(cd web && heavy env GA400_PACKET="$T" pnpm exec vitest run --config scripts/tiles/roads/config.ts)
heavy .venv/bin/python web/scripts/tiles/roads/overlap-cover.py "$K" "$T"
for tier in low high; do
  heavy node web/scripts/tiles/roads/overlap.mjs "$K" "$T" "$T/$tier" "$tier"
done
node web/scripts/tiles/roads/overlap-check.mjs "$T/low" "$T/high" "$E"
```

For the opening control append control after the tier and use a different output directory. Both scripts now require zero bare ground and exactly one covering layer in every sampled frame of every phase. Removing `0/41/30` from the stack destination exposed 0.2233% bare ground on Low. Both scripts rejected that cut even though the kit counted zero bad frames. The control is expected to stop at the first uncovered phase after saving its samples. The saved controls predate periodic collection and cover upload instrumentation. Compare their coverage and selection only. Ledger arrays use bytes, triangles, draws for selection, triangles, calls, programs, textures for render, and decoded then uploaded bytes for payloads. Extra means remaining reserve after the hypothetical addition. The compressed samples include each frame's free capacity and all native ledger events.
