# Buckhead lamps, pools and signals: round 3 · 29 December 2026

Refs #1309 #1228 #1244. Branch `samsolomon/buckhead-lamps`. **Not pushed, no PR.** Behind `__CITY_STRIP__`.

**Deploy:** needs `pnpm data:bake` (a `web/src/terrain` change), a web rebuild and a new strip pack (bake 2). The pools are in the ground sheets, so without bake 2 nothing lights and nothing breaks. `street-spots.json` must be generated before the bake, because the bake reads it.

## What changed

- **Light on the ground:** `pipeline/scripts/strip_pools.py` writes each pool into the alpha of the 192, 512, 800 and 1152 ground sheets (alpha 255 is no lamp). The shared ground material adds Midtown's light formula. Radius 11.5 m against Midtown's 17 m.
- **Evergreen crowns:** the alpha used to mark crowns that stay green. Strip sheets now tell them by their dark colour. Other ground is as before.
- **Signals:** one crossing, one clock, one head to a corner, crossing streets on opposite phases. No two heads within 20 m face the same way. Now 1,200 lamps, 43 crossings, 133 heads (10 crossings with four, 27 with three, 6 with two).
- **Near trees:** unchanged, as the coordinator's round 2 note asked. A High version (at most 278 trees away from the join) is parked on the local branch `samsolomon/buckhead-near-trees`, without a fade or timing.
- **Upload test:** now fails if a phase change stops bumping the colour version.

## Measured (test packs on bake 1's world)

- **Programs:** the same count before and after, day and night (96 High, 82 Low in these views). Three keys are replaced in each: two are the ground material, whose source is part of its key, and one differs only in minified names.
- **Brightness:** brightest pool pixels, luminance of 255: Midtown 189 to 198, Buckhead 186 to 196.
- **Midtown:** apart from a toolbar icon, before against after differs about as much as one build rendered twice.
- **Winter:** old against new, the ground is the same; the differences are the moved heads and posts.
- **Season change in one session:** May to January and back (and January to May and back) matches to the pixel on both tiers, and the pools stay.
- **Draws and triangles:** pools add none.
- **One visit's strip download** (default view, then the join, then Buckhead Village at 400 and 150 m): High 4.34 to 4.63 MB at the join, 6.65 to 7.17 MB at Buckhead Village. Low 3.76 to 4.00, then 4.81 to 5.17 MB. The default opening fetches no strip file.
- **Whole pack on disk:** 97.7 to 102.5 MiB.
- **All 36 sheets by size:** 192: 1.60 to 1.77 MB. 512: 4.23 to 4.92. 800: 7.36 to 8.82. 1152: 13.56 to 16.14.

## Stills

[Pools beside Midtown](../log/buckhead-lamps/pools-beside-midtown.webp) · [Low](../log/buckhead-lamps/pools-beside-midtown-low.webp) · [Three crossings](../log/buckhead-lamps/signals-three-crossings.webp) · [Far and winter](../log/buckhead-lamps/pools-far-winter.webp) · [Day](../log/buckhead-lamps/pools-day.webp) · [GA 400](../log/buckhead-lamps/pools-ga400.webp)

## Tests

- Full run before the last two edits (near trees reverted, shader guard): web 3,821 pass, 3 fail, none from this work: `house-upload` fails the same way on the merge base (`__ATLANTIC_DECK__`, from main), and both `holiday-card` cases found port 5173 taken by another worktree. Rust passed in the same run; worker 31 pass.
- Pipeline tests with numpy and PIL: 34 pass, 3 skipped. `tile_strip_audit.py` passes on the pooled pack.
- A terrain edit without a fresh `pnpm data:bake` left R16 never mounting in a test build. Re-baking fixed it.
- Handover budgets on the final build: unchanged. Low 95.6 of 98 MB, 206 of 220 draws, 83 programs. High 98 of 100 programs.

## Limits

- The pool in the middle of the Piedmont junction in the stills belongs to a bake 1 lamp. Bake 2 removes it.
- **The GA 400 road surface takes no light.** It is part of the strip's building mesh, not the ground sheet. Pools show as half circles on the verges beside it. Lighting it would need its own per-vertex light on finer road triangles.
- The test packs swap today's City board placeholder into bake 1's pinned input, which the main merge made stale. Bake 2 regenerates it.

# Round 2 (superseded where the two differ)

Refs #1309 #1228 #1244. Branch `samsolomon/buckhead-lamps`. **Not pushed, no PR.** Behind `__CITY_STRIP__`. The lamps and signals need a web rebuild only. Removing the old tan lamps from main streets needs bake 2. The design and price below this section are the first proposal.

## What changed

- **Posts off the road:** lamps stand 2.6 m beyond the kerb. None goes on a median, a small splitter island or a junction corner. The one island that passes the rules is named in `KEEP_OUT`.
- **One signal head per corner:** no two heads within 6 m, so no spot shows two colours.
- **Warm lamp heads:** Midtown's colour, coming up with night.
- **About** now says the timing of traffic signals is illustrative or inferred. That line shows to visitors now, and Midtown's signals are covered by it.
- **Old tan lamps:** `tile_finish.py` no longer bakes a lamp on a primary, secondary or trunk road, or at its corner. They stay in the current pack until bake 2. The rule covers 165 of bake 1's 1,139 baked lamps, including the one in the Piedmont junction. The bake refills each square to 32, so the total may not fall.
- **Now:** 1,197 lamps, 48 controllers, 120 heads.

## Light on the ground (not built)

The strip ground has no night light channel. Midtown paints pools into a light map when a board loads (`World.buildLights`), and its ground adds that light at night.

**Bake 2 can carry the pools** in the alpha channel of the ground sheets. The ground is opaque, so alpha is unused today.

- No draw or triangle, and no extra GPU bytes.
- Pack: the 36 sharp 1152 sheets grow from 13.3 to 15.8 MB, about 70 kB a square.
- **One more program** in the mock-up (High 96 to 97, Low 82 to 83), because the mock-up gave the sharp ground its own shader key. The handover run stood at 98 of 100 on High. Putting the light term into the shared ground material might add none. To settle it, do that and compare the program keys.
- Not checked: a day still with pools on, and the bytes for the 800 and 512 sheets.
- Still to solve: the far atlas and its season repaint (the mock-up covers the sharp squares only), and pools under road-kit decks such as GA 400's.

[High](../log/buckhead-lamps/ground-pools-high.webp) · Low (still dropped to keep the PR under the 2 MB image limit): Midtown, the branch, and a throwaway mock-up at 150, 250 and 400 m. The pools are a little brighter and wider than Midtown's and need tuning.

## Near trees (stills only)

The strip already upgrades trees, but only within 300 m of the join (`near-trees.ts`). The mock-up lifts that limit.

- **Where there are trees, it is a large change.** At the GA 400 stop the simple crowns become Midtown's trees with shadows: High (still dropped to keep the PR under the 2 MB image limit) · Low (still dropped to keep the PR under the 2 MB image limit).
- At Buckhead Village it changes little, because few trees are mapped there: High (still dropped to keep the PR under the 2 MB image limit) · Low (still dropped to keep the PR under the 2 MB image limit).
- **Drawn triangles at GA 400, 150 to 400 m:** High about +55,600 (cap 80,000). Low from less than none to +23,200 at 250 m, over its 12,000 cap.
- **The reservation is over both caps:** the mock-up kept today's limits of 800 and 200 trees (229,744 and 41,504 triangles). The hard caps allow about 278 and 57 trees, so a built version would upgrade fewer trees than these stills show.
- **Recommendation: High only.** Low is over its cap, and at the join it has about 19,700 triangles, 13 draws and 2.4 MB left.

## Stills and limits

- [Poles, after the fixes](../log/buckhead-lamps/poles.webp). Against bake 1's ground paint, none of the 1,197 lamps or 120 heads sits on road. The ground and tree sheets were shot before the last pole moves.
- The price table and handover run in the first build section below were measured on 1,051 lamps and 118 heads. The caps are unchanged, so the ledger charge is the same. The handover run was not repeated.
- The first build's before and after stills are superseded.
- On the final code: switch-off scan 45 outputs, 0 leaks; city tile and panel tests 198 passed, 8 skipped; web type check clean.
- Not run: `test:perf`, `pnpm review`, the full suite, a phone.

---

# First build (superseded where the section above differs)

Refs #1309 #1228 #1244. Branch `samsolomon/buckhead-lamps`. Built to the coordinator's order: lamps and signals now, near trees later. **Not pushed, no PR.** Behind `__CITY_STRIP__`. It needs a web rebuild only: no bake, repack or new pin. The design and price below are the earlier proposal.

## What is in it

- **Lamps:** main streets and GA 400 (outer shoulders only), in Midtown's shape and colours. 1,051 spots.
- **Signals:** 50 controllers and 118 heads from 104 mapped OpenStreetMap signals, on Peachtree, Piedmont and Lenox Road only. Nearest the camera first. Timing and posts are illustrative.
- **One mesh** on the strip's mass material: one draw, no new program, no shadows.
- **Caps, nearest first:** Low 100 lamps (2,000 triangles) and 33 heads (792). High 545 lamps (11,990) and 100 heads (2,400).
- **Data:** `pipeline/scripts/strip_street_spots.py` writes `tiles/street-spots.json` (26 kB) from the pinned strip roads and buildings and `strip_signals.json` (fetched from Overpass on 29 December).

## Stills

Bake 1's pack, on a throwaway tree of the bake commit plus this change. Before and after, High and Low, day and night:
[150 m](../log/buckhead-lamps/piedmont150.webp) · 400 m (still dropped to keep the PR under the 2 MB image limit) · Peachtree at Lenox (still dropped to keep the PR under the 2 MB image limit) · GA 400 (still dropped to keep the PR under the 2 MB image limit) · Join (still dropped to keep the PR under the 2 MB image limit) · [Beside Midtown](../log/buckhead-lamps/beside-midtown.webp)

- **Streets and GA 400 stay nearly black at night.** Lamp heads glow, but there are no ground pools. Low has none by order. High pools are not built, because I have not shown they add no program.
- The glow is a little whiter than Midtown's warm head.
- "Some ground colours couldn't load" shows before and after alike, in this test pack.
- The stills were taken before the last two fixes (colour upload after a camera move; 15 spots moved off road paint). A later still after three camera moves shows the right colours.
- No Buckhead lamp or signal shows from the Midtown side: they stand only on the strip's sharp squares.

## Price, measured (Studio, 1280 x 800, before to after)

| | Low join | High join | Low 150 m | High 150 m |
| --- | --- | --- | --- | --- |
| Triangles drawn | +1,120 | +1,220 | +2,304 | +3,752 |
| Draws | 45 to 46 | 54 to 55 | 17 to 18 | 23 to 24 |
| Programs | 82 to 82 | 96 to 96 | no increase | 89 to 89 |
| JS heap after collection | 107 to 108 MB | 112 to 113 MB | 210 to 211 MB | 220 to 221 MB |
| Array buffers | +0.1 MB | +0.6 MB | +0.2 MB | +1.1 MB |

- **Join** in this table: the camera is 700 m out, north of the line, with R16 unloaded. **150 m:** Peachtree at Piedmont.
- **Strip ledger charge** (full buffers, both copies): Low +0.24 MB, 2,792 triangles, 1 draw. High +1.2 MB, 14,390 triangles, 1 draw.
- **Heap is this test build's,** not comparable with the 370 MB ceiling. At 150 m, used plus array buffers is already about 590 MB before this change. `test:perf` was not run.

## The handover itself

`web/scripts/tiles/join-budget.mjs` passed on the final build, both tiers, both dates, both routes. It has no run without this change, so these are totals, not the change.

| Ledger peak | Low (limit) | High (limit) |
| --- | --- | --- |
| Triangles | 1,480,312 (1,500,000) | 2,424,230 (5,500,000) |
| Draws | 207 (220) | 207 (220) |
| Bytes | 95.6 MB (98) | 185.8 MB (208) |
| Programs | 83 | 98 (ceiling 100) |
| JS heap after collection | up to 341 MB | up to 430 MB |

## Checked

- Five unit tests for the mesh, four for the script, the strip runtime, bridge, residency, rim, release and near-tree tests, and the web type check.
- The switch-off build scan: 45 outputs, 0 leaks (it failed first on three colour constants, now fixed).
- Positions against the baked paint: no lamp or signal head sits on road paint.

## Left

- **Near trees:** not started. Stills at 150, 250 and 400 m come before wiring.
- **About** already calls park lamps, walkers and road traffic illustrative or inferred. It does not mention street lamps or signal timing. I left that line alone, because the visitor build shows it.
- The baked lamps stay, so a few main-street spots have two lamps of different shapes.
- Lamps and signals exist only on the sharp squares. Raised and tunnel spans have none.
- No phone, `test:perf`, `pnpm review`, full test suite or reduced-motion check.

---

# Buckhead street lamps, signals and near trees: price and design · 29 December 2026

Refs #1309 #1228 #1244. Branch `samsolomon/buckhead-lamps`, from main `2cf9dee5f`. **Design only. Nothing was built, baked, rendered or timed. Waiting for the lead's go.** Every cost below is an estimate unless it says it was read from code or data.

## What is wrong today

- **Lamps exist, but few and unlit on the ground.** The tan diamonds in the Buckhead stills are lamps. `tile_finish.py` `fixtures` places them on primary to residential streets and parking aisles, never on motorways. `tile_strip.py` `spread` keeps 32 per 800 m square, and `strip-bake.mjs` keeps 12 of those on Low. Main streets get no priority. The last Resurgens bake output has 1,139, with 35 of 36 squares at the cap. A lamp is 4 triangles with a flat cap that glows at night. There is no light pool, so the road stays black.
- **Signals do not exist** in the strip. Midtown's posts are built per traffic course (`road-traffic.ts` `buildHeads`), and the strip has no traffic layer yet.
- **The lollipop is the square's own simple mesh tree** (`expand.ts`: a five-sided crown and a three-sided trunk, bare and faint in January), not the painted circles of the far form. `tiles/near-trees.ts` upgrades it to City's tree only within 300 m north of the join:
  - `priority()` returns 0 when `-6500 - z` is 300 or more.
  - `hostTrees` has fixed bounds, z −6802 to −6498.
  - `runtime.ts` sets a tree cap only when a loaded square touches the join. Elsewhere the cap is 0.
- The upgrade uses City's `World.buildTrees`, which picks broadleaf, pine or magnolia from each tree's position, so it gives the same layered evergreens and branches as Midtown.
- I found no written "near trees everywhere" approval in `docs/art-backlog.md`. The nearest entry is in the build log: Sam chose the generic low-poly tree everywhere. I take the brief's word for the rest.

## 1. Lamps

**Where (recommended): runtime, no bake.** A small committed file of lamp spots, imported only behind `__CITY_STRIP__`, written by a script from the pinned strip roads. One instanced pair with Midtown's geometry and materials (`World.lightSteps`: tapered post, box head, grey by day, warm at night). Refilled when the sharp squares change. Height from `RailArea.groundAt`.

- **Spacing:** Midtown's rule. Every 28 m, alternating sides, on primary, secondary and trunk (Peachtree, Piedmont, Lenox, Roswell and the rest). Every 50 m on GA 400 and I-85.
- **GA 400:** outer shoulders only, because MARTA runs in the median (`north-track.json`). Per the 28 December GA 400 handoff, its road code is not written (I did not check later branches), so positions would come from the measured centreline and be checked against the drawn edges later.
- **Left out:** raised and tunnel spans, until a deck owner gives a height. That is 3.9 of 17.1 km of motorway and 0.9 of 36.1 km of main street.
- **Midtown's own I-75/85 has no lamps,** going by the lamp code (not checked on screen). Lighting the strip's motorways follows the downtown rule, so the strip will differ from Midtown there.
- **Count, a ceiling:** centreline length divided by spacing gives 1,632 for the strip. The busiest square has 220, the busiest two 388, the busiest four 645. The median square with main roads has about 52.
- **Old baked lamps:** they would sit beside the new ones on main streets. They are a tail of the square's index list that `near-trees.ts` already rewrites, so the runtime can leave out those near a new spot, with no bake. This is from reading the code. A cleaner fix is one line in `fixtures` at the next shared bake.
- **For the lead:** the remaining baked lamps are on side streets and car parks, which Midtown leaves dark. Keep them (my choice) or drop them?

| Posts and heads | Low (2 sharp squares) | High (4 sharp squares) |
| --- | ---: | ---: |
| Triangles per lamp | 28 | 32 |
| Triangles, busiest squares | 10.9k | 20.6k (+12.9k in the shadow pass) |
| Triangles, per typical square | 1.5k | 1.7k |
| Draws | 2, plus 1 shadow | 2, plus 1 shadow |
| Programs | 0 expected | 0 expected |
| Bytes | about 25 kB file, 50 kB instances | about 25 kB file, 85 kB instances |

**Ground pools, a separate choice.** Midtown bakes a small canvas light map per area and patches its ground material. The strip would do the same for each sharp square's own material: 256 px on Low, 512 px on High.

| Pools | Low | High |
| --- | ---: | ---: |
| Textures | 2, about 1.2 MB with copies | 4, about 9 MB with copies |
| Triangles and draws | 0 | 0 |
| Programs | 0 or 1 | 0 or 1. High is at 98 of 100 |

The program key should match Midtown's lit ground, but clipping planes could split it. This is **not verified**. The textures must be declared in `materials/budget.ts`. Without pools the roads stay nearly black, so I recommend them.

**At the join** (the southern row of squares, 213 lamps in all): the Peachtree square has 33 lamps or fewer (0.9k Low triangles), and the Piedmont side up to 169 (4.7k).

**The other home, in the cell mesh:** 0 draws and 0 programs, and the strip ledger counts it. It needs a repack and new pin, and a shared bake to change which lamps are picked. It can't match Midtown's look: style −3 is one luminance-based glow, so a grey head would barely light. `near-trees.ts` finds the lamps by their 12-index tail, and `compact.mjs` silently stops adding them near 65,535 vertices. I don't recommend it.

## 2. Signals

**Where: runtime, no bake, needs one new input.** A committed file of OSM `highway=traffic_signals` points for the strip. The pinned strip archive has none, and the Midtown-era infrastructure extract stops south of the strip. Fetching them needs network, which I have not used.

- Midtown's mast and head (24 triangles together), one instanced pair, colours from `signalPhase`. A head on each approach, set beyond the road edge.
- **Count unknown.** By road geometry there are about 32 crossings of one main street with another. That is a proxy, not mapped signals. At 20 to 40 intersections with 3 or 4 heads, that is 60 to 160 heads: **1.4k to 3.8k triangles for the whole strip**, the same on Low and High. Per square, about 0.1k to 0.6k.
- **2 draws, 0 programs expected** (same materials as Midtown; clipping not verified). Under 20 kB.
- **Truth tier:** mapped location, illustrative timing, listed in Key and About.
- **Ownership:** signals are PR 5 of `docs/plans/buckhead-traffic-people.md`. I would build the posts now. When that PR adds strip traffic, it takes these points and either removes these posts or places its own at the same spots. No car stops at them until then.

## 3. Near trees

**Where: runtime only, no bake, no repack.**

1. Replace the 300 m north window with a taper by distance from the camera, about 400 m.
2. Take the tree world's bounds from the loaded squares.
3. Reserve a cap whenever sharp squares are loaded, not only at the join.
4. Pick again after the camera moves about 100 m and settles. Today the set is picked once, when the squares load.

| | Low | High |
| --- | ---: | ---: |
| Cap (today's, unchanged) | 200 | 800 |
| Added triangles at the cap | 41k | 230k |
| New draws, away from the join | 10 | 10 |
| New draws, at the join | 0, already counted | 0, already counted |
| New bytes | 0.4 MB | 2.2 MB |
| Programs, textures | 0 expected | 0 |

The ledger already charges each sharp load for the plain trees and one draw (`treeCost(count, 0)`), so only the cap is new.

The cap is whatever still fits the strip ledger, so trees take only the room left. At Lenox and Lindbergh, where landmarks share it, fewer than the cap may upgrade. A 200 m view holds roughly 120 trees, so Low's 200 should cover it.

**The real risk is the re-pick, not the triangles.** A new set needs the small tree world rebuilt, which I guess at tens of milliseconds, more on High. It must be sliced or run only at rest. A16 is not measured.

**Low also shows fewer trees.** Its meshes hold only the dominant crowns, about 14,200 of 43,400 across the strip. Changing that needs a repack and more memory, and it is not in this price.

## Together, against the ceilings

Busiest squares. Trees at the full cap.

| Added per view | Low | High | Room known |
| --- | --- | --- | --- |
| Triangles | about 55k | about 270k with lamp shadows | Low 1.5M; Lindbergh used 768k, High 1.13M |
| Draws, away from the join | up to 15 | up to 15 | Low 220; Lindbergh used 115 |
| Draws, at the join | up to 5 | up to 5 | Low has 16 left |
| Programs | 0 or 1 | 0 or 1 | High 98 of 100 |
| Textures and bytes | about 1.7 MB | about 11.5 MB | Low heap 370, peak 400: **not measured** |
| Geometry ceiling (210 MB) | under 0.5 MB added | under 2.5 MB added | **current figure not read** |

- **The join is the tight place, and it may not fit.** The traffic plan records 22,099 Low triangles and 16 draws left there (the GA 400 handoff says 27,732). The track plan takes 18,000 triangles, leaving about 4,100. Posts on the Peachtree side fit (0.9k). The Piedmont side (4.7k) plus signals does not. Trees are already counted there.
- **If it does not fit:** cap the lamps at the join, nearest first (about 100 lamps is 2.8k), and draw no signals in the southern row on Low. The other way is lamps in the cell mesh for that row: 4 triangles each and no draws, but the older look.
- **Lamps and signals need their own ledger charge.** Taken before trees, so trees give way.
- **Lenox and Phipps have no capture,** so their room is unknown.

## What night looks like at the edges

Lamps, pools and near trees exist only in the sharp squares: the nearest 2 on Low and 4 on High. Beyond them the ground stays dark, and nothing shows north of the join from R16. Midtown keeps lamp heads glowing far away. Matching that needs the coarse-ground height sampler planned for traffic, and is not in this price.

## Cheapest version of each (lead's request, 29 December)

On hold: nothing gets built until the coordinator decides what is wanted and in which order. The baked side-street and car-park lamps stay until then. Same sources and same estimates as above.

- **Near trees:** only within 300 m of the point the camera looks at. That is how I read "the camera path visitors use", because visitors can move anywhere. Cap 80 on Low and 200 on High, which should cover a 200 m view. Steps 1 to 4 above are still needed.
- **Lamps:** main streets only, no GA 400 or I-85, no lamp shadow, no ground pools. 1,289 lamps for the strip; 331 in the busiest two squares and 540 in the busiest four. **Without pools the road stays nearly black.** Pools add 1.2 MB on Low or 9 MB on High, and 0 or 1 program.
- **Signals:** the six busiest crossings, 18 to 24 heads. Picked from road geometry and the traffic plan's daily volumes, so they are candidates until the signal extract confirms them: Peachtree at Roswell and West Paces Ferry, Peachtree at Piedmont, Lenox at Piedmont, Piedmont at Roswell, Peachtree at Lenox, Piedmont at Sidney Marcus. None is in the southern row.

| Cheapest, busiest squares | Low triangles | High triangles | New draws | New bytes, Low / High |
| --- | ---: | ---: | ---: | --- |
| Near trees | 16.6k | 57k | 10 (0 at the join) | 0.15 / 0.5 MB |
| Lamps | 9.3k | 17.3k | 2 | under 0.1 MB |
| Signals | 0.4k to 0.6k | 0.4k to 0.6k | 2 | under 20 kB |
| **Total** | **about 27k** | **about 75k** | **14 (4 at the join)** | **about 0.3 / 0.6 MB** |

- **Programs and textures:** 0 expected, not verified.
- **Join:** main-street lamps are 0.9k on the Peachtree side and 2.0k on the Piedmont side. With the 0.6k of signals that fits the 4,100 left after track.
- **Draws do not shrink with the cap.** The trees' 10 draws are the same at any cap.
- **My time:** about 6 hours, plus Studio waits. Pools add 1.

## Hours

My working time, not counting waits for the Studio lock.

| Work | Hours |
| --- | ---: |
| Lamp spots script, test and instanced pair | 1.5 |
| Ground pools | 1 |
| Signals, after the extract | 1 |
| Near trees | 2 |
| Day and night stills, Low and High, budgets | 1.5 |

**Order if the lead wants to cut:** near trees, lamps with pools, then signals. Near trees need no new data and no bake.

## Risks

- Frame time from High's extra 230k tree triangles and lamp shadows, and from tree rebuilds.
- Low memory and High programs, both unverified.
- GA 400 positions may move when the road kit draws its edges, and ground heights change at the shared bake.

## Not checked

Any render or timing, the phone, heap, programs, draws, the signal count, lamp positions against buildings and tracks, and which squares the stills were taken in.

## Deploy

Run `pnpm data:bake`, rebuild, and bake the strip pack again. A pack baked from an older
`street-spots.json` or before this change has its light pools where the old lamps stood: a pool
with no lamp, and a lamp with no pool. Bake 2 covers it. No test compares a pack with the list.

## The live map, main against this branch (29 December)

The pool terms in `dormancy.ts` and `terrain/model.ts` change the shader of every ground, so both
now sit behind `if (uSheetPools > .5)`: a live ground runs no `pow()` or luminance test. Strip
off, main at 9a2a39f4a against 9128f8567, each with its own data bake. Program counts match (82 and
83 on Low, 96 on High). The cache keys differ, as the shader source does.

[All 24 pairs](../log/buckhead-lamps/live-map-main-vs-head.webp): Piedmont Park, downtown and the
Botanical Garden beds, July and January, 2 PM and 9:11 PM, Low and High, film grain off. Pixels of
1280 × 740 that differ, against main and against a second capture of this branch:

| Tier | View | When | Against main | over 16 levels | Same build twice | over 16 levels |
|---|---|---|---:|---:|---:|---:|
| Low | Piedmont | July, 2 PM | 10,446 | 43 | 0 | 0 |
| Low | Downtown | July, 2 PM | 0 | 0 | 0 | 0 |
| Low | Beds | July, 2 PM | 35,590 | 2 | 0 | 0 |
| Low | Piedmont | July, 9:11 PM | 0 | 0 | 0 | 0 |
| Low | Downtown | July, 9:11 PM | 73 | 0 | 0 | 0 |
| Low | Beds | July, 9:11 PM | 1 | 0 | 9,486 | 0 |
| Low | Piedmont | January, 2 PM | 1 | 0 | 0 | 0 |
| Low | Downtown | January, 2 PM | 3,570 | 0 | 3,619 | 0 |
| Low | Beds | January, 2 PM | 3,415 | 0 | 0 | 0 |
| Low | Piedmont | January, 9:11 PM | 0 | 0 | 0 | 0 |
| Low | Downtown | January, 9:11 PM | 0 | 0 | 0 | 0 |
| Low | Beds | January, 9:11 PM | 0 | 0 | 6,907 | 0 |
| High | Piedmont | July, 2 PM | 119,952 | 154 | 121,314 | 161 |
| High | Downtown | July, 2 PM | 149,845 | 244 | 153,617 | 280 |
| High | Beds | July, 2 PM | 33,867 | 25 | 38,130 | 29 |
| High | Piedmont | July, 9:11 PM | 26,027 | 4 | 25,782 | 2 |
| High | Downtown | July, 9:11 PM | 58,669 | 90 | 58,079 | 73 |
| High | Beds | July, 9:11 PM | 8,790 | 0 | 9,851 | 0 |
| High | Piedmont | January, 2 PM | 101,074 | 147 | 101,804 | 157 |
| High | Downtown | January, 2 PM | 120,309 | 62 | 117,433 | 61 |
| High | Beds | January, 2 PM | 30,390 | 3 | 26,651 | 2 |
| High | Piedmont | January, 9:11 PM | 13,669 | 12 | 13,629 | 14 |
| High | Downtown | January, 9:11 PM | 38,017 | 161 | 38,282 | 159 |
| High | Beds | January, 9:11 PM | 5,505 | 0 | 4,976 | 0 |

The counts above are not all zero, because a build does not always draw a view the same way. High
never draws the same frame twice; its differences from main are about the size of its own, over 16
levels too. Parity is all High can show.

On Low the two July views were captured three more times from each build, alternating, 55 s after
loading instead of 17 s:

- Botanical Garden beds: main drew three different images, this branch two (up to 35,590 px apart).
  Each of this branch's matches one of main's to 6 px, each off by one level of 255.
- Piedmont Park: each build drew one image, and they are 2 px apart, by one level.

So on Low the large differences are load timing. What stays between builds is a few scattered pixels
off by one level in daylight (2 to 6 px in three views), and none in the January night beds view.
The strip-on stills above were not rendered again after the branch. No phone has run it yet.

## Merged with the ramps and I-85 (29 December)

After main's #1433, every strip mesh, including High's new "outer" one, draws all its lamps and
passes the dark-pool check. The strip audit then failed on a seam: the new `-i85-512` sheet had no
pools. `strip_pools.py` now paints it, and a test covers it. With a fresh world bake and pack the
audit passes (60 pairs, 6 joins) and the join budget passes: High peaks at 2,424,245 triangles and
98 programs, Low at 1,472,945 triangles. No stills were rendered of the outer squares.

Low's road overlay (`strip_road.py`) counted only 12 lamps in a corner square and aborted on the
32 these squares now carry. It walks all of them, and ran on the real pack.

**Known open, for the junction PR (`samsolomon/strip-junction-alpha`):** with the overlay, Low's 20
junction patches draw no pool from far off; the pool returns when the sharp square loads. Its change
to `paint_corners` keeps the pool: merged over this branch and run on this pack, alpha at the lamp
at (2978.2, -8867.6) reads 167, against 255 here. Merging it conflicts only in
`scripts/test-pipeline.mjs`.

## Build log entry, for the PR body

The coordinator collects these in one docs-only PR.

### 2026-12-29 · Lamps and signals for Buckhead, in one draw

[Before and after at 150 m](../log/buckhead-lamps/piedmont150.webp) · [Beside Midtown](../log/buckhead-lamps/beside-midtown.webp) · [Price and notes](buckhead-lamps.md)

Buckhead's main streets now have 1,197 lamp spots and 120 signal heads from mapped OpenStreetMap signals. They are one mesh on the material the strip's buildings already use, so they add one draw and no shader program. That material already had a warm lamp face and a self-lit tint, which a signal head could borrow.

Two surprises. Half the signal arms were missing at first, because the map splits roads at junctions and a piece can be 13 m long: the script now walks onto the next piece. And the heads glow but the road stays black. Midtown's night look comes from pools painted on the ground, which Buckhead does not have yet.

### 2026-12-29 · Posts off the road, and a mock-up of light on the ground

[Ground pools beside Midtown](../log/buckhead-lamps/ground-pools-high.webp) · [Poles](../log/buckhead-lamps/poles.webp) · [Notes](buckhead-lamps.md)

The first placement passed an offline "not on road paint" test and still put poles in the road: a 4 m median is painted ground, and at 150 m it reads as asphalt. The rule is now about kerbs: no post where road lies on opposite sides.

The mock-up stored lamp pools in the unused alpha channel of the ground sheet. It looks like Midtown at night, costs no draw or triangle, and added one shader program.

### 2026-12-29 · Lamp pools reach Buckhead's ground

![Midtown, Buckhead before, Buckhead after](../log/buckhead-lamps/pools-beside-midtown.webp)

The pools now live in the alpha of the ground sheets, so they cost no draw, triangle or program, and about 0.5 MB on a visit to Buckhead Village on High. The surprise: the alpha was not spare. It already told the winter shader which painted crowns are evergreen, so those are now found by their colour. Signals moved from one head per mapped arm to one per corner (133 heads at 43 crossings), after stills showed four poles bunched on one corner and every light green at once. [Three crossings](../log/buckhead-lamps/signals-three-crossings.webp).
