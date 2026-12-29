# GA 400 on Low · 29 December 2026 · Refs #1244, #1309

Codex prepared `samsolomon/strip-low-road` on `be489995c` from reviewed `56dec87c2`. The measured road build used `samsolomon/strip-low-squares`. Original tested code and gate `cc32ae192` includes main through `9b7706f35` (#1408). The Studio lead owns integration. [Initial inventory and A/B/C comparison](strip-low-squares-pricing.md) used an older pack. Use the captures below for this decision.

**Keep B behind the strip switch.** One resident road draw spans nine squares. The base holds 27,841 vertices, 17,454 near triangles and **4,844 far triangles** in a 634,926 B packet. The ledger reserves 1,512,558 B including the shared source and working buffers. One index buffer selects close sections within 350 m and keeps them until 399 m. The orbit threshold is 1,200 m in and 1,350 m out. At most four sections use near indices at once, so the largest mixed draw is 9,699 triangles. At the original corner it draws 9,501 before and after a detail release. Low still chooses two sharp leaves.

The original road prefix and tail vertices must match before removal. The bake uses the bridges and decks packet from `1e6364791` over `3b7dea1ee`. Both scales keep all 1,896 asphalt faces, 472 wall-top faces, 36 planted faces and the sides of all 36 narrow supports checked. Far drops striping and simplifies other solids. Wall tops and beds use flat colours in the road material, so they lose the ground material's seasonal variation. The road does not duplicate the sharp bank draw.

**Ground and small objects.** The bake clips terrain triangles against the asphalt and wall tops and checks 5 cm of clearance at every intersection vertex. It lowered 1,199 sharp grid nodes by up to 1.65 m, inserted 2,149 overview samples and cut up to another 55 cm in the interior. All shared overview and detail boundary heights match. The check covers the emitted packet, before runtime rail work. It does not certify the survey or independently measure train-to-deck clearance.

Five GA 400 junctions keep 2.5 m/px patches in Low's existing atlas for interior triangles inside each 100 m quadrant. The skyline adds 3,937 triangles including 128 trees, smaller shells, roofs, units and lamps within 120 m. Bare winter crowns use a colour approximation. At memory pressure Low tries 512 px paint before dropping an outgoing pair. These are local fallbacks. Texture sharpness, vegetation and shadows can still change. The rest of the strip retains its normal fallback. This pin has no parked-car layer.

## Review repair

The Studio gallery `strip-low-squares/review1/index.html` compares main `82d834c36`, original B and repaired B with repin2. At `2385,-10385,143,62,640` on 8 January 2027 at 14:04 Atlanta, the mound covers the right carriageway on main. Both B builds clear it. The gallery also shows the five junctions with detail released on 8 January and 8 July. All 24 repaired views had the expected detail state and no ground warning. The two builds differ in other layers, including mall parking.

Low now draws neighbouring roof footprints into all 20 junction charts and replays seasonal circles over their original RGB. See the [ledger](strip-low-ledger.md) for the 22,360 B increase. Rebuild the overlay and camera candidate with the new index `d6a16ed9cca7aa97d459bb21f51fb76443c3918c8cb677ebd3c3980fdb10d379`. Re-run `pnpm data:bake` after source edits so the measured R16 and S1 bounds match the build. The pipeline runner now includes `test_strip_road`. Removing the prefix check in a private copy failed all three altered-input cases. The pipeline suite, 177 tile tests (five skipped), type check and strip-off build passed.

## Original checks

The repo's forced-collection gate used desktop Chrome at 384 × 692, DPR 1, with March 30 daylight. `scripts/perf-run.mjs --peak` collects every second during sampling and once at the end. Heap peaks below are the largest collected samples. Calls are the renderer reading at the end of each run. No device or timing claim.

| Low | Geometry peak MiB | Heap after GC MiB | Peak MiB | Max triangles | Calls |
|---|---:|---:|---:|---:|---:|
| GA 400 route | 137.8 | 304 | 304 | 167,027 | 17 |
| Densest corner (1397, −8098) | 134.3 | 301 | 301 | 194,575 | 23 |
| Road corner (2197, −10498) | 129.6 | 302 | 302 | 156,985 | 21 |
| Ceiling | 210 | 370 | 400 | 1,500,000 | 220 |

All eight day/night R16 and S1/S2 handovers passed on both tiers. The largest Low frame estimate from `Bridge.frameCost()` was 1,425,519 triangles. That estimate misses actual shadow-refresh peaks documented in the [combined ledger](strip-low-ledger.md). The separate handover ledger reached 102,566,494 bytes of 98 MiB, 1,498,215 triangles and 208 draws across those runs. That leaves 193,954 bytes and 1,785 triangles. The maxima come from different runs. The 240 m Low desktop still submitted 152,904 triangles and 22 draws. The 600 m southern bridge still submitted 1,253,228 and 90.

**Motion.** Per tier, capture 79 daylight poses over 3.9 km at 50 m northing intervals, then 25 one-metre steps at each of four seams, all at 240 m. The initial height lookup jumped between two whole-square values even with all four children present. The new camera blends the values within 160 m on each side, including diagonal neighbours. For 96 consecutive step pairs per tier, count large jumps as a mean absolute change over 25 in 8-bit luma on the JPEG crop x 30–1199, y 100–709. This diagnostic separates the four earlier outliers per tier (34–51) from ordinary motion. It cannot rule out small texture changes. The longer pass checks coverage, not frame-to-frame similarity.

**Zero large jumps and zero missing-road frames on either tier.** Low peaked at 14.74 levels and High at 14.73. The close steps changed the Low pair three times (steps 12, 16 and 88). High kept the same set within each close segment. The road triangle count stayed fixed in every adjacent pair. Across the full pass and close steps, the observer saw a nonempty road and at least one sharp child for all 2,046 Low and 2,039 High animation frames. Each tier updated its road index 14 times. These checks follow mesh state, with visual samples at the recorded poses. They cannot detect every small change between captures. The gate logged zero detail misses in all three runs.

Daytime lane dashes stay visible at 400 m through a child swap. The night material has much lower contrast. None of the 48 matched and additional captures triggered the missing-ground warning.

TypeScript, 186 web tests including browser camera input (five skipped), two Python regression fixtures and the strip-off production scan passed. The scan found zero leaks in 45 outputs. No full release suite, independent review, phone test or live deployment. Repeat on the final integrated pin with the traffic, parked-car and station owners before opening.

## Matched views

`cam=2197,-10498,60,60,D`, 3 m west and 2 m south of the crossing. Chrome at 1280 × 800, clear on 8 January 2027 at 14:04 or 21:11 EST. The retained 400 m pairs release all sharp children at a fixed pose. The Studio reports folder holds the full 150, 240 and 400 m comparisons, including the forced distant road, the approach frames and the original report. [Numbers and frame selections](../log/strip-road/readings.json) cover all distances. See the [combined ledger](strip-low-ledger.md) for the separate shadow-refresh risk.

- Low day [sharp](../log/strip-road/low-day-400-sharp.jpg) and [overview](../log/strip-road/low-day-400-base.jpg)
- Low night [sharp](../log/strip-road/low-night-400-sharp.jpg) and [overview](../log/strip-road/low-night-400-base.jpg)
- High day [sharp](../log/strip-road/high-day-400-sharp.jpg) and [overview](../log/strip-road/high-day-400-base.jpg)
- High night [sharp](../log/strip-road/high-night-400-sharp.jpg) and [overview](../log/strip-road/high-night-400-base.jpg)

The offline reducer uses meshoptimizer 1.3.0 (MIT), pinned exactly as a web dev dependency. Only the bake script imports it. No runtime import.

## What else fits

| Item | Decision and incremental price |
|---|---|
| I-85 | **No at present.** The same kit fits the draw and 16-bit pool. The separate `a50bfc916` packet has 17,806 vertices and 11,707 near triangles, of which 1,559 are asphalt. Allow roughly 3,200–4,200 far triangles including guards and supports and 0.98 MB resident, before cuts or staging. Three touching leaves already total 10,778 near triangles. Reclaim memory and triangles first, then repeat the crossing and grade checks. Estimate from packet counts only. |
| Existing MARTA track and Lindbergh | **Yes as they stand.** Zero extra triangles, bytes or draws. The shared North Line mesh in `north-way.ts` owns the track and station. Keep its rail and lighting logic. |
| Buckhead and Lenox stations, missing extensions | **No automatic coverage.** No such station geometry in this pin. A simple 12-edge platform shell alone costs 24 side triangles plus roughly 10 top triangles. Even two parallel unlit track ribbons cost four triangles per segment. Budget the actual shared kit separately once its alignment and platform sections are available. |
| Lenox Square, Phipps and Financial Center skirts | **Yes in their own persistent far meshes.** Zero cost for existing bases. To close visible gaps budget two triangles per vertical edge. A 100-edge allowance across all three would add 200 triangles and about 20–40 KB for simple CPU and GPU buffers, zero extra draws. Check each footing on both grounds. No new skirts or other corridors were built. |

## Reproduction

Use a writable copy of repin2 input with its own `pin.json`, the matching world directory, City Python environment and installed workspace dependencies. Preserve the source pin. The overlay binds to its strip hash and keeps the look hash. Follow Studio locking and timeouts for builds and renders. Production launch gates stay in place.

```sh
git show 01130a896:pipeline/prototypes/ga400/mainline.json.gz > "$WORK/original.gz"
git show 1e6364791:pipeline/prototypes/ga400/mainline.json.gz > "$WORK/decks.gz"
python pipeline/scripts/strip_road.py "$CITY_STRIP_ROOT" "$WORK/original.gz" "$WORK/decks.gz" "$WORLD"
pnpm data:bake
export CITY_STRIP_ROAD=1 CITY_STRIP_ROOT
pnpm --filter web exec vite build --mode camera-test --config scripts/tiles/candidate.config.ts --outDir "$CITY_STRIP_ROOT" --no-emptyOutDir
node web/scripts/tiles/road-budget.mjs "$CITY_STRIP_ROOT" "$WORK/route"
node web/scripts/tiles/join-budget.mjs "$CITY_STRIP_ROOT"
node web/scripts/tiles/road-check.mjs "$CITY_STRIP_ROOT" "$WORK/pairs" low-day low-night high-day high-night
ROAD_WALK=1 node web/scripts/tiles/road-check.mjs "$CITY_STRIP_ROOT" "$WORK/walk" low-day high-day
```

Look `d49fe16ffdfd6a65d004095067aa3fd1004051a6018081bdd17dfb7509bf713b`, source strip `e292e15b9f5e22ea6f5d6536a2f0570dc778b19254620e3191ab63b6b1ebc9cc`, derived strip `396808886b19aa9dfd07bbfd83cc90ec2712dc4bc8794b4cb4f8169e7990d838`. No pack or third-party imagery in git.
