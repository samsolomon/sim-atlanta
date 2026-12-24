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

The index pins 27 footprints in one hashed packet. Grade once before
subdivision, then exclude conflicting crowns and generic buildings. Keep
the archived inclusive edge at −6500. The bounds below are rounded City
metres. Grade is in the USGS DEM datum before subtracting 323.8 m for City.
The packet stores exact polygons, owners and inferred levels. These are
ground and clearance reservations for later kit parts. They establish
neither boarding faces nor surveyed railhead elevations.

| Footprint | Owner | x | z | Treatment |
|---|---|---|---|---|
| Buckhead platform | 0/40/26 | 2077…2199 | −10689…−10483 | At grade, 290.8 m at centre |
| Buckhead concourse | 0/40/26 | 2082…2194 | −10637…−10535 | Surface reference 291.7 m |
| GA 400 median | 0/41/27 | 2073…2389 | −10697…−10182 | 289.7 → 292.4 → 286.3 m |
| Peachtree entrances | 0/41/27 | 2182…2271 | −10450…−10356 | 302.4 m local reference |
| Lenox platform | 0/42/27 | 3044…3242 | −10275…−10135 | Below ground, no assigned track height |
| Lenox concourse | 0/42/27 | 3090…3196 | −10262…−10148 | Surface reference 283.6 m |
| Lenox tunnel | 0/42/27 | 2908…3359 | −10347…−10040 | Surface preserved above platform |
| East Paces Ferry entrances | 0/42/27 | 3031…3134 | −10243…−10172 | 289 m local reference |
| Southwest cut and mouths | 0/41/27 | 2840…2927 | −10063…−9965 | 277.4 m |
| Northeast cut and mouths | 0/42/27 | 3337…3447 | −10401…−10318 | 280.8 m |
| Lindbergh Center platform | 0/40/30 | 1981…2079 | −7723…−7507 | Island and side, open cut |
| Lindbergh concourse | 0/40/30 | 1979…2081 | −7659…−7571 | Surface reference 265.2 m |
| Lindbergh cut | 0/40/30 | 1981…2104 | −7874…−7507 | 259.7 m |
| Uptown covered reach | 0/40/30 | 2006…2154 | −8110…−7570 | Retain cover footprint above cut |
| Canterbury Junction | 0/41/29 | 2559…2681 | −8689…−8570 | Preserve 276.5 and 276.8 m |
| 400 Line bridge | 0/41/28 | 2650…2974 | −9479…−8652 | Reserve span above existing terrain |
| North Line allowance | 0/41/28 | 2647…2941 | −9950…−8650 | Grade-neutral, bridge at fork unconfirmed |
| Armour Yard | 0/40/31 | 1497…2288 | −6823…−6585 | 249.6 m |
| Armour lead | 0/40/31 | 1433…1877 | −7065…−6500 | Smoothed ground |
| Remaining guideway | 0/42/27 | 1418…3500 | −11300…−6500 | Smoothed ground |

The mapped platforms sit up to a train length away from their GTFS stop
coordinates. Use the mapped centres and local track tangents for 210 × 36 m
reserves, widened to 54 m at Lindbergh, and 70 × 90 m transverse halls.
Reserve the two access points at each of Peachtree and East Paces Ferry
as inferred 14 m circles. The median has six cover intervals (three per
direction) and a separate openings mask. Their owners in packet order
are 0/40/26, 0/40/27, 0/41/27, 0/41/27, 0/41/27 and 0/40/26. The openings
belong to 0/40/27. Leave the floor under future covers. Build no aerial
station pads or piers. Use a 10 m cut shoulder and a 20 m transition for
the yard and the 6 m guideway buffer with its 20 cm bed. Crossing roads
retain their paint. No station, deck or track models ship here.

#### Elevation evidence

Compare [USGS bare-earth samples](https://prd-tnm.s3.us-west-2.amazonaws.com/StagedProducts/Elevation/1m/Projects/GA_Statewide_2018_B18_DRRA/TIFF/USGS_1M_16_x74y375_GA_Statewide_2018_B18_DRRA.tif)
on the nearest 5 m vertex with Overture 2026-11-18.0 rail flags, mapped
levels and the station references below. All depths, approach grades and
transition distances are inferred. The DEM can drop the Peachtree and
Uptown decks. Do not raise the formation to fill in those decks.

* [Buckhead](https://itsmarta.com/pdfs/Buckhead%20Station%20Profile.pdf)
  is at grade in the median. The [island](https://www.openstreetmap.org/way/319512573)
  centre at (2138, −10586) samples 290.8 m. Preserve that value. Follow
  the two different sets of cover intervals from −10693 to −10188.
* [Lenox](https://itsmarta.com/pdfs/Lenox%20Station%20Profile.pdf) describes
  subsurface track on page 3. The [two](https://www.openstreetmap.org/way/83179427)
  [alignments](https://www.openstreetmap.org/way/38985801) are layer −1.
  The west mouths (2919, −10048) and (2915, −10054) sample 278.6 and
  278.5 m. The east mouths (3353, −10327) and (3346, −10339) sample
  281.8 and 280.9 m. Cut 1.2 and 1.1 m west, 1.0 and 0.1 m east to
  allow the paired approaches. Keep the 283.5 m surface at (3143, −10205).
  The terrain stops at the portal slope. Future fascias and underground
  running remain separate work.
* [Lindbergh Center](https://itsmarta.com/pdfs/Lindbergh%20Station%20Profile.pdf)
  has an [island](https://www.openstreetmap.org/way/697038157) and
  [side platform](https://www.openstreetmap.org/way/697038158). Mapped
  openings at (2016, −7575), (2027, −7572) and (2048, −7722) sample 260.1,
  259.3 and 259.9 m. Use 259.7 m in the cut, 5.5 m below the surface
  sample at (2030, −7615).
* [Canterbury](https://www.openstreetmap.org/node/945507928)
  [switches](https://www.openstreetmap.org/node/2074265178) lie at
  (2656, −8659) and (2669, −8677). Only the 400 Line has level 1 spans
  at the fork. The continuing [North](https://www.openstreetmap.org/way/9254055)
  [tracks](https://www.openstreetmap.org/way/9254401) have no such tags
  there. A later span farther north does not establish one at the split.
  Map evidence © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

### 5B acceptance · held for approval

Extend the shared row and Midtown kit for median clearance on GA 400,
a directed junction at Canterbury about 1.1 km northeast of Lindbergh,
and reusable turnout ladders at Armour beyond the existing R16 lead.
Generalise station alignment, support, platform and hall dimensions.
Keep the shared ballast and rail appearance.

Trace every car on every MARTA route in both directions across −6500 and
each internal edge. Position, height, spacing and appearance must match
the existing track. No cut-off cars, gaps, height jumps or spacing changes
are acceptable. Check stops at all three stations including both services
at Lindbergh and the correct onward split at Canterbury. Supply matched
day and night views of the −6500 rail crossing and all three station sites.
Preserve whole consists and picks (#1144), bus road and height continuity
(#1152) and guideway-backed train extent (#1153).
