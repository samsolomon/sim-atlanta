# Low handover decision · 29 December 2026 · Refs #1244, #1309, #1390, #1393

**Hold the Low opening for a combined test.** With the junction repair, admission has 1,785 triangles left on the east return and 171,594 bytes on the west entry. Its 1.5M planning limit counts shadow casters twice. The separate `test:perf` gate judges the settled sample median of submitted triangles, including ink, post and any shadows redrawn in those frames. A single refresh at 2,102,540 triangles is diagnostic. It does not breach either limit. Of those submissions 2,071,882 were outside the strip.

Codex measured `samsolomon/strip-low-squares` code `cc32ae192` on `9b7706f35` plus the [repin2 road overlay](strip-low-squares.md). The Studio lead owns integration. Rendered readings are from the original candidate. The admission bytes below include the review repair. The newer owner heads below were read separately. No combined bake or phone run.

**Review repair.** The five junctions add **22,360 retained bytes**, zero triangles and zero calls. That covers 20,480 B for restoring 16,743 B of painted RGB plus 470 extra manifest bytes charged four times. The 141 additional circle references fit the existing 18,000-index ticket (14,777 used). Roof paint raises the staging PNG from 35,728 to 42,621 B. Its decode size is unchanged. That transfer completes before the R16 and S1/S2 peaks. The fresh bake passed all eight handovers. The table gives admission at each named event. The east route also reached 91,954,492 B during spring loading and 91,931,388 B during winter loading, before the return reservation.

## One ledger for both directions

W↓ goes from the strip into R16, W↑ returns north. E↓ goes into S2, E↑ brings S1 back while S2 is still mounted. The four pose columns give **actual triangles / calls** in the same March daylight refresh or return frame within each column. Zero means absent in that frame. The first block gives whole-frame readings. The second reconciles the physical draws. The third reconciles the reservations and prices pending work. Do not sum across blocks. Bytes are selection bytes, including staging where specified. Heap is process-wide used JS heap after forced collection in MiB, given as last / highest sample on each leg. No per-object heap was measured. An em dash means covered by another row or unavailable. E means estimated where owners gave no figure.

| Item or check | W↓ | W↑ | E↓ | E↑ | Reserved triangles / draws | Bytes | Heap or evidence |
|---|---:|---:|---:|---:|---:|---:|---|
| Target x,z at sampled render peak, 1440 × 900 | 1000,−6400 | 1000,−6900 | 2000,−5300 | 2000,−5590 | — | — | Bearing 0°, tilt 53°, distance 540 m |
| 384 × 692 main off, median / shadow peak | 1,042,614 / 1,796,792 | — | — | 649,133 / 1,669,822 | — | — | 339 / 321 MiB after GC west / east |
| 384 × 692 main on, median / shadow peak | 1,005,423 / 1,688,169 | — | — | 635,233 / 1,616,300 | — | — | 342 / 328 MiB after GC west / east |
| **Rendered, all passes** | **1,748,102 / 104** | **619,715 / 48** | **2,024,515 / 116** | **2,102,540 / 123** | — | — | Wide spring |
| Of which shadow triangles | 680,665 | 0 | 971,363 | 1,051,275 | — | — | Depth material. W↑ peak in this pass had cached shadows |
| Wide spring heap | 342 / 344 | 306.5 / 320.5 | 311.9 / 311.9 | 310.9 / 330.9 | — | — | Winter peak 352 west, 330.1 east |
| Wide winter night, separate run | 1,713,925 / 118 | 767,618 / 48 | 2,066,973 / 131 | 2,093,909 / 139 | — | — | E↑ at z −5570 |
| 384 × 692 spring, separate run | 1,731,201 / 98 | 1,188,511 / 79 | 1,375,437 / 93 | 1,691,254 / 111 | — | — | E↑ at z −5590 |
| Narrow spring heap | 343.6 / 345.3 | 306.8 / 339.4 | 311.7 / 311.7 | 310.2 / 329.9 | — | — | Winter peak 340.7 west, 329.8 east |
| Narrow winter night | 1,642,505 / 111 | 765,550 / 47 | 1,411,300 / 109 | 1,690,177 / 128 | — | — | E↑ at z −5600 |
| **Drawn together, wide spring** | | | | | | | |
| Midtown Upper | 155 / 5 | 81 / 3 | 134,379 / 14 | 134,231 / 13 | Shared host | — | E↑ 134,150 depth |
| Brookwood South | 546,692 / 20 | 3,868 / 1 | 476,989 / 18 | 272,682 / 11 | Shared host | — | E↑ 272,398 depth |
| Brookwood Station, #1404 already in | 283,283 / 18 | 38,396 / 6 | 716,376 / 33 | 682,843 / 28 | Shared host | — | E↑ 255,554 depth |
| R16 actual group | 803,471 / 38 | 527,037 / 20 | 0 | 0 | See west below | — | Includes ink and any redraw |
| S2 actual group | 0 | 0 | 555,881 / 26 | 555,783 / 25 | See east below | — | E↑ 240,902 depth |
| S1 actual group | 0 | 0 | 0 | 349,829 / 25 | See east below | — | E↑ 108,163 depth |
| Unparented to those groups, including backings, city actors and post | 68,130 / 12 | 9,092 / 8 | 110,232 / 20 | 76,514 / 16 | Shared host | — | Residual by scene ancestry |
| North Line, Lindbergh, Armour, crossings and trains | 15,478 / 2 | 15,478 / 2 | 17,710 / 2 | 17,710 / 2 | 98,312 / 8 plus 6,200 / 0 | 1,335,296 + 655,360 | Shared way and stock. E↑ 14,950 way + 2,760 distant cars |
| GA 400 #1408, walls, piers, tops, decks and lane detail | 4,844 / 1 | 4,844 / 1 | 4,844 / 1 | 4,844 / 1 | 9,699 / 1 | 1,512,558 | 17,454 source faces. Far at all four peaks |
| Ground atlas, paint, crown replay and indices | 23,270 / 5 | 17,582 / 4 | 8,104 / 2 | 8,104 / 2 | 44,044 / 9 | 6,785,794 | Includes degenerate hidden runs submitted to GPU |
| Skyline and corner objects | 2,779 / 3 | 3,337 / 3 | 0 | 0 | 30,854 / 19 | 2,033,822 | Includes 3,937 corner triangles. Skyline halves culled separately |
| Lenox Square, Phipps, Financial Center far | 0 | 0 | 0 | 0 | 100 + 110 + 104 / 3 | 16,384 + 24,576 + 19,456 | Held even when culled. No additional near form at these poses |
| **Admission accounting, March** | | | | | | | |
| Shared host, cover, parents, rim, map and actor allowance | all | all | all | all | 486,990 / 58 | 36,921,188 | Includes 276,941 cover, 59,238 parents, 787 rim and 150,024 lump sum. Host meshes above have no individual ledger lines |
| Manifest and three styles | all | all | all | all | 0 / 0 | 855,620 | 688,940 + 166,680 |
| **Fixed total including strip and shared groups** | all | all | all | all | **676,413 / 98** | **50,160,054** | Shared 591,816 / 69 plus base 84,597 / 29 |
| R16 staging then held | staging | held briefly | 0 | 0 | 816,169 / 110 → 815,025 / 99 | 52,428,800 → 50,639,524 | W↓ reserves at clamped x 1800 before R16 appears |
| S2 enlarged staging then held | 0 | 0 | staging | held | 490,707 / 52 → 490,707 / 37 | 20,971,520 → 17,839,276 | E↓ initial 470,000 grows at validation |
| S1 staging then held | 0 | 0 | 0 at peak | staging | 331,095 / 52 → 331,095 / 29 | 20,971,520 → 13,510,036 | E↑ reserves at z −5310, draws later |
| **Peak reservations, triangles / draws** | **1,492,582 / 208** | **1,491,438 / 197** | **1,167,120 / 150** | **1,498,215 / 187** | Limit 1,500,000 / 220 | See below | Draw maximum and triangle maximum can differ in time |
| **Peak bytes** | **102,588,854** | **100,799,578** | **71,131,574** | **88,970,850** | — | Limit 102,760,448 | Remaining minimum 171,594 B and 12 draws |
| **Owner deltas against the candidate** | | | | | | | |
| Latest decks `a8345203d` | included | included | included | included | +0 / 0 at same 17,454 source count | E −1,218 before reduction | The three streets are already in B. The former 2,900 allowance would duplicate them. New guards need a rebake |
| I-85 `05f1bb345` | E far | E far | E far | E far | E 3,200–4,200 / 0 in road draw | E 977,778–983,778 resident | 11,707 near, 17,806 vertices. No figure for heap, E 0.5 MiB CPU buffers |
| Ramp head `58055781d` | E far | E far | E far | E far | E 2,000 / 0 in road draw | E 482,772 including updated approaches | Owner now +4,916 against 29,209, replacing 5,707. No far figure. E 0.24 MiB CPU. Count both updated packets once |
| Through rail `4a652447a`, including bank and freight crossing allowance | E far | E far | E far | E far | E 1,860 / 0 | E 223,200 | Owner join estimate at 1428,−6505, shared way. No measured figure, E 0.11 MiB CPU. Nearby detail separate, up to 20,439 / +1 at median |
| Stations `161cebe57`, Lenox cuts `0860dc40f` | far | far | far | far | 114 + 68 / 0 | E 17,472 | Buckhead pyramids supersede 74. Near 1,538 + 774, E 221,952 B, no near allocation assumed until selection. E 9 KB CPU far. Portal cap edits heights |
| Lamps, pools and signals `528c480fb` | 0 | 0 at peak | 0 | 0 | 0 here, 2,792 / 1 with children | 0 here, 242,832 with children | Owner +1 MiB GC at its join, +1,120 submitted. Pools use paint alpha, +0 calls. Its 1,480,312 is a different build total |
| Sharp ground, plain trees and lot fixtures | 0 | 0 at peak | 0 | 0 | 0 here. Up to +41,504 / 11 for 200 tree upgrades | 0 here. 65,536 + 640 per tree + 1,900 per upgrade for tree budget | Count sharp meshes only with children. E up to 48 lot-lamp triangles per Low leaf. Corner copies already in skyline |
| Lenox, Phipps and Financial Center near forms | 0 | 0 | 0 | 0 | 0 here. Local caps 3,600 + 2,600 + 3,300 / 0 additional | Local 655,360 + 524,288 + 604,160 | No heap figure. E half the geometry allowance on CPU. Patio lights `c92c1e016` add 84 / 0 and 15 KB locally |
| Financial Center hedges #1412 | 0 | 0 | 0 | 0 | +0 / 0 | +0 reservation | Recolours existing vertices. No heap figure, E under 4 KB for marked indices |
| Lenox parking #1410, now merged `82d834c36` | 0 | 0 | 0 | 0 | 0 here. 40,390 / 3 locally, reserves 41,500 / 3 | 98,304 when selected | Earlier 342-car test +0.3 MiB GC locally. Final 323 cars. Kit and list 49 KB before gzip |
| Traffic paths `9f2b1f5a6`, sampler `24fe7cb97` | 0 | 0 | 0 | 0 | 0 / 0 | 0 runtime today | Catalogue 725,115 B raw, 227,859 gzip. No heap figure. E 1–3 MiB parsed plus up to 1 MB lane profiles if all loaded |
| Moving cars, traffic-foundation plan | E 2 | E 2 | no figure | no figure | E 766 / 0–2 Peachtree, allow same provisionally east | E 160 B for two instance records, existing bodies | No per-route figure east. Verify 800 m limit and busy-hour counts. E under 1 KB for two records before path data |
| New pedestrians and mall activity | E 0 | E 0 | E 0 | E 0 | 0 if gated. Local 40 × 176 = 7,040 / 1 | E 3,200 B instance data plus shared model | Plan 600 m. Lindbergh centre z −7615 lies 715 m north of return end. No figure for path endpoints. E 4 KB records, require actual position check |
| Additional buses, weather and other activity | unknown | unknown | unknown | unknown | No figure. E 1,000 / 1 per simple bus | E 0.1 MB per unique body | Existing actors pooled. E 50 KB CPU per body. No new service, frequency or weather load established by these tests |

## Same camera on main

On `9059b0c39`, the two main rows use repin2 before B, March daylight, 384 × 692 DPR 1. Each Studio `perf-run.mjs` still reached the target and settled with zero shadow updates. Three forced refreshes after each sample gave identical counts at that pose. Studio p95 was 16.8 ms west and 16.7 ms east both ways. The phone comparison remains open.

`city.ts` batches east placeholder S1–6 together on the live map. The strip renders rows independently. `DistantMasses` skips distant rows only outside both the view and the light. Ordinary per-row frustum culling can also drop a colour draw. The old 72,696 ledger omission counts shell faces and cannot substitute for submitted triangle counts.

West removes 71,432 placeholder triangles and adds 34,329 strip triangles. A separate unnamed host draw drops from 100 to 12. Net −37,191. Brookwood South stays at 384,375, Brookwood Station at 48,531 and R16 at 527,037.

East replaces 51,630 placeholder triangles with 12,008 for S3 and adds 25,814 strip triangles. A separate unnamed host draw drops from 104 to 12. Net −13,900. Brookwood Station stays at 15,737, S1 at 256,146 and S2 at 314,881. These are submitted counts. A row with no colour draw can still cast into view.

## What can overlap

The ledger checks admission, not GPU submission. `Driver.measure` counts two passes for a shadow caster. Actual frames can also draw ink. A shadow update can include off-camera casters from older rows. `Bridge.frameCost()` subtracts 72,696 triangles of omitted exterior shells, leaving 1,425,519 at the largest reservation. I previously described that estimate as a submitted frame. The direct counts above correct that mistake. The 98 MiB selection pool differs from the 210 MiB geometry ceiling. The [road gate](strip-low-squares.md) measured 137.8 MiB geometry on the road route, not during this transition.

- **Ground, lamps, trees.** `Driver.section` reclaims children before R16 admission and on a required S2 that cannot fit. S1 can coexist with S2. `Street` belongs to the child group and requires its live ground. The four spring snapshots have no children. During a later return the children can reappear, including street furniture. See `bridge.test.ts`, `street.test.ts` on the lamp head and `join-return.mjs`. Assert no orphan street charge or live mesh after reclaim in the combined run. The road stays resident. `strip-road.test.ts` bounds the adjacent block.
- **Landmarks.** Camera distance from the malls exceeds 2,100 m here, and from Financial Center exceeds 1,800 m. `StripLandmark.update` unloads the near form and parking at those exit distances. See `strip-landmark.test.ts` and `lenox-cars.test.ts` including the release and refused-charge cases. Far geometries still hold memory. At the four poses no landmark submitted a draw.
- **Rail and activity.** `north-way.test.ts`, `north-batches.test.ts` and `armour-track.test.ts` cover shared geometry. The new station swap enters at 800 m and exits past 900 m. Its collapsed far indices still count. Check `buckhead-stations.test.ts` and instrument near allocation on both legs. Track, cars and people are projections from the respective handoffs and `docs/plans/buckhead-traffic-people.md`. No implemented joint exclusion yet. Require per-layer count, location, draw and release checks at rush hour, night and in rain before relying on zeroes.

At the upper working estimate the east peak becomes **1,507,223** if 4,200 road, 2,000 ramp, 1,860 track, 182 station and 766 traffic triangles overlap. This is a screening sum, not a new bound. The final adjacent-block maximum must be computed from the merged road packet. Its 54,810 vertices and 34,125 near triangles give about **1.47 MB extra** with 6,200 extra far triangles under the current allocation, before ground changes. No lamp or Lenox parking block belongs in this sum.

## Savings in descending order of estimated benefit

These are independent candidates, not bankable credits. The renderer probes used separate spring refreshes at 1000,−6400 (1,706,195) and 2000,−5610 (2,000,162). For static meshes I checked 64-triangle runs against common clip planes. For instances I checked all eight transformed box corners. The whole-mesh test clips the camera frustum to the world box's height interval, with one metre of padding, then tests horizontal overlap. Use the light camera separately. The probes observed submissions without suppressing them. Validate shader displacement, seasonal bounds, reversed depth, shadow maps, ink and identical before/after images before taking credit.

1. **Whole batches, up to 825,661 west and 228,555 east.** On the west, Brookwood South alone offers 384,375 colour and ink triangles over 12 calls, larger than #1404's 362,508. Another 77,298 colour triangles and 363,988 shadow triangles failed the height-limited test. East offers 215,607 depth triangles, including 125,728 Midtown Upper and 89,879 Brookwood South, plus 12,948 colour. No intended image change. Start with colour and use `brookwood-cull.test.ts` and a full bearing sweep. Do not suppress a caster merely because its colour is invisible.
2. **Instance selection among surviving batches, up to 761,656 east and 284,080 west.** East splits into 482,860 colour/ink and 278,796 shadow. Brookwood Station supplies 215,988 colour/ink. Filter matrices per pass or spatially group them. Risk is clipped moving branches, missing winter ink and new CPU work. Never count ink twice.
3. **Smaller static groups, up to 582,715 east and 364,662 west.** East includes 211,301 Brookwood Station colour triangles and 133,557 S2 colour triangles. Raw 64-triangle runs could need 90 colour and 110 depth ranges, too many calls. Prefer spatial bins or a compacted index inside the existing draw. Risk is seams, extra upload and frame stalls. The three lists use separate object categories in the probe. They are upper estimates at those poses, not guaranteed across motion.
4. **Only then simplify shadows.** In the largest spring east frame 589,596 depth triangles had no same-object colour call. This overlaps the opportunities above and does not show that their shadows are invisible. A simpler distant caster loses detail. Removing all shadows would change the whole scene and still would not release the current selection charges.
5. **Reservation and memory changes need code and new proofs.** Keep one compact far road while host rows turn over. At 8,038 far vertices and 4,844 faces, two 21-byte vertex and 16-bit index copies cost 395,724 B. Potential saving 1,116,834 B and 4,855 reserved triangles. Keep stripes wherever visible and retain the mixed packet until the far draw is ready. Risk is a stripe pop. Alternatively shrinking only the working index saves 93,060 B. R16's verified 51,914,768 B and 102 calls sit 514,032 B and eight calls below its ticket. Verify all staging and fallback paths with `r16-budget.test.ts` before narrowing it. No automatic credit for the 72,696 already culled shells. They can return on a turn while an asynchronous reservation is outstanding.
6. **Small or zero gains at the handover.** The entire corner fallback costs 3,937 triangles including 1,664 in trees. Dropping it reintroduces popping. The sharper 200-tree allowance, 2,792 street triangles, parking, patio lights and sharp lot lamps were absent at the four peaks. Far tree circles use paint. Removing any of these from other views does not repair this peak.

## Cut line and acceptance

**Low after the gate passes:** continuous GA 400, I-85 once savings are banked, essential ramps, walls, decks and matching cuts, legible road edges, through track, all stations and far landmark silhouettes. Keep scheduled service and basic street life. Retain the two sharp squares, cheap ground pools, distance-gated lamps and signals, local Low station detail and Lenox parking when its own ticket fits. A missing road, station or train is a blocker. Ask Sam before omitting an opening checklist item.

**High only:** the dense parked-car population, extra tree upgrades, full distant vehicle bodies, higher lamp and signal counts, finer rail furniture and station trim. On Low first defer optional near-tree upgrades and extra parked rows on local refusal, then thin distant fixtures and distant dashes. For the actual join, first cull the invisible host geometry and split the road reservation. If still short, simplify far shadow casters and distant ramp detail before reducing visible traffic. Do not raise a ceiling.

**Check again** on the combined pin. Run `join-budget.mjs`, `join-return.mjs` through that script, both east and west reversals, `s1-bake.test.ts` and `r16-budget.test.ts`. Record renderer medians and shadow peaks separately. Exercise trains, cars and people together at rush hour, at night and in rain. The Studio lead compares phone medians and pacing against main before opening. Use `scripts/perf-run.mjs --peak` for final collection gates and let the coordinator run the phone last.

The Studio reports folder under `strip-low-squares/road-cc32ae192` holds the private read-only probes and results (`detail.jsonl`, `narrow.jsonl`, `slab.jsonl`). These instrumented the built camera-test page at DPR 1 on the two join-budget dates. The west reverse jumps to z −6900 after R16 mounts. East moves in 10 m steps. Every frame resets renderer counters and the pass totals reconcile to them. Because charge and draw happen on different frames, peaks can shift with scheduling. A separate unforced exploratory run saw up to 2,114,036 east, so do not treat a sample as a guaranteed maximum. During the detailed runs DevTools forced collection roughly once per second after initial detail, and once at the end. No per-feature heap attribution or cold-start peak follows from those samples.

## PR body text

Refs #1309, #1244

### Change

Keep GA 400, its walls, decks and piers in one draw across the two-square Low detail boundary. The far mesh uses 4,844 triangles. Both terrain scales yield to the road. Low replays seasonal crowns and paints roofs across five junctions. The visitor switch remains off.

The offline reducer uses **meshoptimizer 1.3.0 (MIT)** pinned exactly in web dev dependencies and the lockfile. Only `web/scripts/tiles/road-indices.mjs` imports it. No runtime import.

### Checks

- Pipeline suite including the new road tests. Removing the prefix guard failed three cases.
- Tile tests and web type check. The strip-off scan passed on the reviewed road branch.
- Matched 400 m pairs on both tiers by day and night in [the handoff](strip-low-squares.md). Separate Low January and July checks cover the Lenox mound and five junctions with detail released. No ground warning in the 24 repaired frames.
- [Low handover ledger](strip-low-ledger.md). The repaired junctions add 22,360 retained bytes. There is no ceiling change.

### Integration

Deploy requires `pnpm data:bake`, a rebuilt strip pack from repin2 and the matching road sources, and a candidate build against that pin. Changing the pin alone does not turn this on for visitors. The combined opening test and phone pacing check remain with the Studio lead.
