# Shared triangle builder pricing · 28 December 2026

Refs #1335. **Parked at the price checkpoint.** Budget zero peak savings. Revisit only if the coordinator prioritizes cumulative allocation reduction and a phone comparison. Source is `04781340a` in the `quad-scratch` worktree under codex-lead. The scalar arm is an isolated diagnostic copy. All new runs were untimed under the Studio lock.

## Attribution

I traced the launch samples back to `web/src/vignette/geom.ts` lines 204–212. The exact locations in season-DOyaILKH.js line 49 are 4132 and 4250. This excludes another class's methods with the same names. In Chrome, a call to quad issues two calls to tri. Each tri spreads three arrays into pos.push and pushes RGB three times. The spread creates argument and iterator work on every face, while the growing number arrays also allocate backing stores. The numbers below are cumulative sampled MiB including discarded objects. Each sampled stack contributes once under the outermost Builder.tri or Builder.quad, avoiding double counting nested tri. The self, push and iterator columns are inside the inclusive column. No snapshot can by itself identify garbage that was already collected.

| Load | All JS | Builder inclusive | Builder self | push below builder | iterator next below builder |
| --- | ---: | ---: | ---: | ---: | ---: |
| Strip west, main | 9812.0 | 1616.6 | 678.6 | 649.1 | 231.9 |
| Strip east, main | 8678.5 | 1698.7 | 702.9 | 685.0 | 249.8 |
| Live downtown, main | 9895.4 | 1793.1 | 828.7 | 773.2 | 165.9 |
| Live downtown, scalar | 9069.2 | 941.3 | 530.6 | 385.0 | 0 |
| Live north, main | 12869.6 | 2236.3 | 999.3 | 939.0 | 240.3 |
| Live north, scalar | 12196.9 | 1174.5 | 647.4 | 470.5 | 0 |

The live lab changes only the case where all three inputs have length three, passing their nine scalars in original order. This avoids creating a scratch array at all. The old spread remains for other lengths. Sampled inclusive allocation fell 47.5% downtown and 47.5% north. Roughly 16–20% of total allocation in the main traces passes through these methods. The data does not establish that they cause most of the peak. Under buildingSteps the strip had 609.3 / 818.1 MiB west / east, including 308.3 / 489.4 under dressRoof. Those are subsets. Other large allocators include traffic signals and terrain clipping.

## Live paths and snapshots

Chrome headless, fresh profiles, Low, 384 × 692 DPR 1 mobile emulation, strip off, clear, 2027-03-30T18:02:22Z paused. Cameras 100,−350,20,55,540 and 1000,−6400,0,53,540. The first loads City through Brookwood Station, the second also loads R16. This measures the live build on Studio. No phone measurements or extrapolation to Safari. The 32 KiB allocation profiles and forced-GC snapshots used separate sessions from the cold pairs.

- During the downtown opening near Auburn, CDP used plus backing fell 376.4 → 172.6 MiB on forced collection. Snapshot self sum was 179.1, with 98.6 typed backing and 21.3 array stores. Several pending promises had generator paths of about 6 MiB each. This is an early build observation.
- During the northern load before R16 publication, 583.2 → 334.9 MiB, snapshot self 340.5, 206.3 typed backing and 48.8 array stores. A promise retained a 24.96 MiB generator, including 16.85 MiB in carveSteps → buildSteps. The post-collection graph did not show a comparably large permanent triangle scratch pool.
- The launch diagnostics in the local launch measurements recorded 279.7 and 336.6 MiB collectible in separate west and east replays. Their snapshot paths show 8.76 / 2.33 MiB in pending builds. Those measurements establish transient pressure, but neither those differences nor cumulative sampled allocations are additive savings.

## Raw peaks and decision

Three independent cold pairs per view with no allocation sampler and no snapshots. Orders main/lab, lab/main, main/lab. Sampled performance.memory.usedJSHeapSize about every 23 ms through the frozen sample and 2.2 seconds quiet, then forced a single collection. Peak collection timing varies even with the same mesh hash. MiB throughout.

| View | Main peaks | Scalar peaks | Median main → scalar | Collected across all six |
| --- | --- | --- | --- | --- |
| Downtown | 619.9, 652.4, 615.9 | 596.0, 539.7, 608.5 | 619.9 → 596.0 | 288.8–289.1 |
| North | 677.1, 690.2, 660.3 | 692.3, 724.2, 686.2 | 677.1 → 692.3 | 337.5–337.9 |

Every downtown pair improved and every north pair regressed. Use **zero MiB dependable peak reduction** on both live and strip launch budgets. Downtown saw a 23.9 MiB median gain, North a 15.2 MiB median regression. A direct extrapolation from the measured 47.5% cumulative reduction to the launch stacks suggests roughly 770–810 MiB less churn across a whole strip trace if the same share transfers. No strip pilot peak or phone impact is implied. No controlled comparison supports the 240–309 MiB raw peak reduction needed to reach 400. The earlier bounded house staging experiment moved its Low median by just −1.6 MiB. I would park this as a peak fix. Consider it as a separate allocation optimization only with a phone comparison.

Fresh transport bakes used the existing 0.1 mm quantization for plain inputs, yields and extras. The Low Node print was 3581460131 on main (code f05f3642e4193ba9) and 4157903890 in the lab (a484a6a4aa4d23f3). The source hash is included in the print. Each Chrome run asserted its own bake was adopted with zero fallbacks. All twelve cold runs matched the per-view geometry hashes 88a221cd downtown and fdcda957 north, 82 and 83 programs, and the same rendered triangle counts within each view. No new bake format.

## Scope if commissioned

| Step | Low / likely / high active builder hours |
| --- | --- |
| Direct XYZ writes for plain triples in web/src/vignette/geom.ts, preserving non-triple handling, colour use, order, release and post-release guard. Test quad against two triangles, odd lengths, signed zero, colour, byte normals and order in geom.test.ts | 0.25 / 0.45 / 0.8 |
| Optional repeated-corner scratch on measured wall or roof loops in web/src/vignette/world.ts, owned by one buildingSteps invocation. Test interleaving, abort and retained outputs. Require an incremental gain before retaining | 0.4 / 0.9 / 1.7 |
| Fresh bakes and adoption, Low and High hashes and matched frames, repeated live and strip heap checks, review and handoff | 0.5 / 0.85 / 1.5 |
| Total including optional step | 1.15 / 2.2 / 4.0 |

The narrow first step with validation costs **0.75 / 1.3 / 2.3 hours**, excluding queue and phone operator. Direct writes reuse the existing builder-owned destination. A separate nine-number temporary would still need copying. If caller scratch is attempted, reuse four fixed corner triples only where quad copies the coordinates synchronously. Keep double precision until the original Float32 conversion. Never pool a caller's points, or share a mutable scratch across yielded builds. The public pos and col arrays are read, appended and sometimes retained by callers. Returning their backing stores to a pool at release could mutate a previous caller's data. The arrays held by finished geometry must also stay separate. Leave the typed-array pool out.

## Local evidence

The Studio reports directory contains the allocation breakdown, logs, snapshot path summaries and cold traces in `strip-next/quad-price/`. The launch captures are in `strip-next/budget/` and the house experiment is in `heap-1335/retirement/RESULTS.md`. The local `quad-scratch` worktree holds the full live snapshots and allocation profiles in `data/raw/near/quad-price/`. No production code changed.
