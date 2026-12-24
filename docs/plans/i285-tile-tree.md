# Buckhead is the first slice of the I-285 tree

24 December 2026 · #1157 · #1050 · #1076 · Sam approved the mask and 5A only. Studio lead owns integration.
**Build the shared surface and a coloured replacement for today's board first.** Prove it at Cherokee Avenue and on real towers before adding Buckhead. Leave the rest of the BeltLine, full production bake and larger desktop cache for later.

M means measured or checked against the named input. E means projected. Limits and acceptance rules come from v4, its decision brief and the Studio gates.

## Same address everywhere

M · Main `4e0f9452a`, `web/src/square-board/sections.ts` and R72 staged `square-board/{r16,east-s1}/context.json` agree. R16 spans x −1,000…1,800 and S1 continues to 3,500. Both start at **z −6,500** and end at −5,700. North is decreasing z.

M · [Spike lattice](https://github.com/samsolomon/sim-atlanta/blob/ad8f89e8c/web/src/city/tile-spike/pack.ts) and v4. One root 64 leaves across starts at (−30,600, −32,100). Keep indices 16…59 on each axis at 800 m, covering 1,239.04 km². Levels L0 through L6 contain 1,936 / 484 / 121 / 36 / 9 / 4 / 1 nodes, 2,591 total.

The approved addition is **21.6 km²**, x −1000…3500, z −11300…−6500. The north boundary moved 300 m to keep Phipps Plaza whole. Use columns 37…42 and rows 26…31, **36 street leaves**, with no north mask. Only x 3500…3800 remains masked. Draw Park Avenue Condominiums whole with one stable owner and bounds extending into the neighbour. Keep the boundary fixed despite cuts through part of Lenox station parking and the west side of Bobby Jones Golf Course. Integer-divide both indices by two per level to rebuild 12 + 4 + 2 + 1 + 1 + 1 ancestors, plus neighbours and their ancestors affected by edge work. Merge existing coverage into shared ancestors. Never renumber when the mask grows.

## Proposed PR order, all behind one default-off flag

1. **Offline world and index.** Extend the existing data bake. Extract terrain, roads, land use, buildings, trees and routes beyond the mask by their widest influence. Grade, carve, drape and paint once in world coordinates. Intersect before clipping final triangles. Give overhangs one stable owner with bounds extending into neighbours. Cost is extra border work and invalidation. Compare clean and incremental hashes, shared positions, normals, colour, stripes, sidewalks and deck joins at equal and mixed levels. Replay #1142 at z 700. M · v4 found all 401 heights agreed while nine crossings went missing.
2. **Coloured packs and look test.** Premerge upper levels offline. Keep relief and skyline resident at L6/L5. Compare compact Worker inputs against baked hot L0 leaves under the same decoder contract. Preserve roof shapes, window style, spires, crowns, decks and landmark lighting. Rank landmarks by their own projected error in the same queue. Test painted facades on tower, house and edge tiles (#1050), correcting the spike's single-corner occupancy sampling. M · Cherokee trial added 2,522 triangles and about 24 MiB textures, despite only 5,495 compact vs 68,768 baked bytes for both detail packets (corridor report). Compare current default, equal L0 and candidate day/night on both tiers. Repeat Cherokee x 1795 → 1990 → 1795 at z 1170 against merged #1215. Score against repeat captures in the central crop (max RGB delta >24/255 per corridor protocol). Include BofA, Ansley, Centennial, east houses, Brookwood, South Band, Gulch and full board. Above 4% changed pixels requires review. Any lost landmark vetoes. Get Sam's visual sign-off before wider work.
3. **One admission decision.** Start with materials alone, root first, then try a second Worker. M · A16 order test median root/all five 229/645 ms used repeated packs and canvas. It excludes real startup. Traverse by projected error including height, then prioritise opening coverage, centre and predicted motion. Reserve at dispatch for old and new draws, decoded buffers, upload, textures with mips, shadows, agents and post passes. Publish only complete visible quadrants with ground, masses and moving traffic ready. Reject stale generations. Keep the parent on failure or reversal. Retain hidden detail until pressure, then stop speculation, release least recently used invisible detail backed by colour, finally soften the least visible benefit per byte. Test real 3 and 10 km cuts, per-cell culling and category/pass counts within 20% of control triangles, forced uploads off. Reject late compiles. Log rejected bytes and reason, visible coverage and time to first colour from navigation.
4. **Replace rows under that limit.** Use existing sections as bake inputs. Keep the flag-off renderer intact. On the flagged path start with coloured coverage everywhere. Charge any retained hand-built batch once against the same limits, mask its duplicate and skip it if overlap cannot fit. Preserve the nearest east seam pair as a priority. Export R16/Brookwood Station, S2/Station, S3/Brookwood South and Summerhill North/South Band joins together so no parent chain must mount. Preserve S1 and S11 independent loading. Remove white floors and special eviction lists from this path. Fingerprint terrain, replacements, decks, trees and route ownership after unload and return. Gate on default S1–S11 parity, jumps, pan, zoom, reversal, context recovery, Safari repaint and holiday changes mid-load. Apply the latest season at publication. Test both ends and midpoint of blends.
5. **Open the strip.** Run the same bake and publish only indexed coverage. Drive camera, full-board bounds, follow, core/carry.ts and the North Line continuation in midtown-marta-rail.ts from the same mask. Otherwise a train can still end at −6,500. Stream connected rail and lane intervals by stable ID ahead and behind by consist length plus braking and load margin. Charge samples through the same admission decision. Clip only at true endpoints. Sweep all cars, both ends and centres, rail, buses and traffic both ways under eviction across −6,500 and every new seam. Replay #1144 near (−605, −1300). Preserve per-attribute truth tiers and clock rules. Require the full gates below before any default change.

## What the full square might cost

* M · [Spike 0](https://github.com/samsolomon/sim-atlanta/blob/ad8f89e8c/docs/handoffs/tile-spike.md) built a board in headless Chrome in about 110 s and exported a form for 40 leaves in 3 s. [0b §1c](https://github.com/samsolomon/sim-atlanta/blob/ad8f89e8c/docs/handoffs/tile-spike-0b.md) took 46 s for a capped bake with 60 configured board slots and repeated fill. E · Serial two-tier proxy with six forms each, 49 batches × 2 × (110 + 6 × 3) s plus 33 × 46 s packing ≈ **3.9 hours** from staged inputs. Excludes acquisition, grading, validation and upload. Reprice on real housing, towers, park, interchange and airport cuts before committing to the square.
* M · [v3](https://github.com/samsolomon/sim-atlanta/blob/a31ad7e12/docs/scaling-plan-v3.md) measured 5.6 MB over 36 km². E · About 193 MB shared ordinary source at that density, within v3's rough **0.8 GB** current payload. Allow 1.6 GB for complete turnover before hot packs. M · Spike Low samples ranged 0.41–3.99 MB gz each. E · Even 100 extra hot leaves add 41–399 MB for Low alone.
* E · At most three files per leaf, two per upper node and 1,000 for indexes, landmarks and other assets gives **8,118 files**, 16,236 with a fully distinct rollback. Count the actual staged union including previews. Stop at 17,000 or any file above 25 MiB under the 20,000-file free limit. Use immutable hash paths and release indexes listing bounds, coverage, error, tier, costs, bytes and hashes. Fetch listed assets only. Validate every reference before publishing. Pin each tab to one schema and release. On a missing or corrupt child retain colour, retry once and stop requests for an expired version. Recover on reload. Bundle a tiny coloured root with the app for a failed first fetch. Keep previous hashes and roll back index and app together. No visitor-side server work. Shipping requires pnpm data, bake, web rebuild and redeploy.

## Release stops

Tile totals across the entire selection are Low 100 MiB / 1.5M triangles / 220 draws and High 210 MiB / 5.5M / 380. All scene ceilings also hold. Low walk settled heap (including April and July) ≤345 MiB, High east walk peak ≤460 MiB with no added cost and end heap after GC within +2 MiB of same-session main. Report all three interleaved pairs and medians. Zero new programs (sweeps 97 High and 82 Low, existing 83 Low exceptions only), calls no higher than main, Midtown Christmas ≤1,528,000 triangles. Require full perf suite and nine stable distinct frames including mounted IDs, geometry and generations after queues drain.

Stop on gaps, white fallback, visible seams, lost vehicles, unapproved regressions or any budget breach. On Studio require colour and refinement within 8 s, no frame gap over 400 ms and at least 30 fps. On A16 compare candidate with current in the same alternating ABBA run. Ready may be at most 0.5 s later, the count of stalls over 150 ms at most 20% higher and the median of per-load maximum gaps at most 100 ms higher. Also list the single highest gap. Repeat cold, warm, reload and same-tab navigation on A16 via coordinator with hashed serve trees. Include Worker bytes in the 12 MiB opening trial. Separate true reloads from navigations retaining prior documents. M · Decision brief found ≤6.94 MiB yet first complete S11 took 30.4–40.7 s by day. Later R72 trials saw 7.8 s with early loading before combining fixes. Verify combined startup and return independently.

**Sam's decisions** — Price the interchange, malls, towers and housing first. Stop before baking the strip if the four samples cannot fit. Keep transport (5B) and camera expansion (5C) for separate approvals. Hold rollout for a separate go.

### Architect review · 23 December 2026

Blocking · A stale route clip can cut the first northbound train. Added carry and North Line to the strip gate. Significant · An expired tab can exhaust retries without a drawable root. Added release pinning, bounded recovery and bundled colour. Defer desktop cache growth until measured pressure warrants it.

### Architect review · 23 December 2026 · Admission

Significant · PR 2 starts both coarse fetches together. On a slow root this
lets L5 and detail consume the opening budget. Reserve the fallback first and
finish L6 before dispatching L5 or leaves. A reversal invalidates publication,
but its buffers still count until the Worker exits. Count a joined row once,
including the temporary copies used while merging its parts. Test a failed
sibling and a stale completion while the old selection remains visible.

### 5A civil reservations · 24 December 2026

The study index pins nine inferred footprints in one hashed packet. The bake
uses the GTFS stop centres and local Overture subway tangent, reserves ground
before cutting leaves and excludes overlapping generic buildings and crowns.
Bounds below are rounded metres in City x and z. Grades are ground elevations
in the DEM datum, before subtracting 323.8 m for City. The stored polygons,
rather than these bounding rectangles, define the reserved land.

| Site and owner | Platform or main footprint (x, z) | Concourse or lead (x, z) | Ground grade |
|---|---|---|---|
| Buckhead 0/41/27 | 2150…2274, −10552…−10347 | 2156…2268, −10501…−10399 | 292.8 m |
| Lenox 0/42/27 | 2978…3176, −10239…−10099 | 3024…3131, −10225…−10112 | 283.5 m |
| Lindbergh Center 0/40/30 | 2011…2107, −7843…−7626 | 2008…2110, −7778…−7691 | 265.6 m |
| Armour Yard 0/40/31 | 1497…2288, −6823…−6585 | 1433…1877, −7065…−6500 | 249.6 m yard, local lead |
| Guideway 0/41/29 | 1418…3500, −11300…−6500 | Both branches | Local |

Platforms have 210 × 36 m of ground, widened to 54 m at Lindbergh.
Each transverse hall has 70 × 90 m at platform ground grade. The yard
and stations use median ground with a 20 m transition. A 6 m buffer per
alignment follows smoothed terrain with a 20 cm cut. Flat pads take priority
and roads retain paint through crossings. The archived inclusive boundary
wins at −6500. Use these ground surfaces for future supports without a new
terrain pass. Railheads, platform decks and vertical clearances still need
their own profiles. No station models or vehicle paths ship in 5A.

### 5B acceptance · held for approval

Extend the shared row and Midtown kit for median clearance on GA 400,
a directed Lindbergh junction with both branch pairs and stop offsets,
and reusable turnout ladders at Armour beyond the existing R16 lead.
Generalise station alignment, support, platform and hall dimensions for
aerial stations. Keep the shared ballast and rail appearance.

Trace every car on every MARTA route in both directions across −6500 and
each internal edge. Position, height, spacing and appearance must match
the existing track. No cut-off cars, gaps, height jumps or spacing changes
are acceptable. Check stops at all three stations including both branches
through Lindbergh. Supply matched day and night views of the −6500 rail
crossing and all three station sites. Preserve whole consists and picks
(#1144), bus road and height continuity (#1152) and guideway-backed
train extent (#1153).
