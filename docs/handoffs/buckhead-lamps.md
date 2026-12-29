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
