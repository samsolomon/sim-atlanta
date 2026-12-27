# Seasonal strip overview · 27 December 2026 · Refs #1307

Codex owns integration on `samsolomon/seasons-strip` from `461ef6dce`. The lead handles review and publication. Code at `724e840ef`. Visual and timed proof complete at `e5af57ea6`. The lead has the window back. Next is coordinator review.

## Reproduction and rollback

Run `pnpm data:bake` for the current City fingerprint. The default build keeps the strip off. For the comparison only, regenerate the pinned strip world with `pipeline/scripts/tile_strip.py`, run `web/scripts/tiles/strip-bake.mjs` and `pipeline/scripts/tile_strip_audit.py`, then package with `node tools/strip-assets.mjs LOOK STRIP CITY_DATA NEW_OUT`. Save stdout as the candidate's private build input `pin.json`. Rebuild with `CITY_STRIP_ROOT` pointing there and `scripts/tiles/candidate.config.ts`. Do not deploy the local comparison.

The v2 schema keeps the immutable URL namespace `/strip/v1/` so untouched assets keep working for older tabs. Stage both generations before changing the app. Roll back the app with its embedded v1 pin, retaining v2 objects for open tabs. A missing address expires that scene. No tab follows a replacement pin.

| Object | SHA-256 | Bytes |
| --- | --- | ---: |
| Look | `ac1b43dda6cf4da371a467c57ff94c0d56f26a298a535b5ea89e04f4e3b8c670` | 48,555 |
| Strip | `48d55bd27b3f6c93c2a0cbca895fbd31bcfbf0b856a684e7179322c98ce10236` | 121,563 |
| Decoded overview | `8dff622098541bec5561d7f1e8470bf8a3bb0c01882659a95c60db94a2c24f01` | 2,918,435 |

## Design review

The 27 December architecture review found that a retained copy of even the Low sheet exceeds the 1,065,182 B available at R16 construction. Save just the underlying RGB in each circle's bounding rectangle and restore opaque alpha before painting. A single 192 × 192 readback costs 147,456 B. Low reserves 792,920 B including 85,176 B of records, 36,000 B of indices and up to 524,288 B of saved RGB. The bundle is 584,917 B smaller than v1. All 36 sharp pairs, terrain packets and skylines are unchanged.

The product design review found that leaf edges can cut real crowns and sharp replacements can hide leaves during a pick. Draw every intersecting circle clipped to the integer atlas slot, including hidden leaves. One pass paints the union of bare crowns at 50% and the existing managed-green mask protects evergreens. Auto and explicit picks use City's own day and helper. Publish the atlas once the latest day covers every leaf. Sharp strip trees still have their original palette.

## Evidence at 724e840ef

The pin above came from the local archive used for the v1 comparison. All 14,196 dominant positions and radii survive in integer decimetres. The six-byte tail stores x and z relative to the mask origin, radius and the original per-leaf shade slot. Species is derived from the restored world coordinates. The 440 extra leaf references cover crowns crossing cuts. Chrome saved 451,578 B of RGB on Low and 931,815 B on High. No season pick downloads another asset.

Daytime controls use 15 January 2027 at 14:00 EST and clear skies. The night pair uses 22:00. Desktop Chrome at 1280 × 800, DPR 1, camera-test builds on both branches, `east=1&eastfar=all&clean`, speed .001. Wait for the R16 and S1 far maps before comparing. Main is `461ef6dce` with v1 pin `cb8b3e65a63606af7f6472e0fc176e9546c49a2c8956feedb983bf6a2f1b559a`. The two builds share the same look hash.

* [Low at the join](../log/seasons-strip/low-join.webp) and [High](../log/seasons-strip/high-join.webp) at `1000,-6800,0,30,3600`. The upper part is Buckhead. Roof edges, street ends and ground paint can still mark the cut at z −6500.
* [Low inside the strip](../log/seasons-strip/low-strip.webp) and [High](../log/seasons-strip/high-strip.webp) at `1050,-8750,0,32,3000`. [Winter at night](../log/seasons-strip/night.webp).
* [Low south of the join](../log/seasons-strip/low-south.webp) and [High](../log/seasons-strip/high-south.webp) at `2650,-4550,0,48,850`. City switches from the shared circle rule to its detailed trees.
* [Pick during detail admission](../log/seasons-strip/swap.webp) at `200,-9300,0,48,850`. The test held the detail fetch, selected Winter at the same camera and released the response. Both tiers recorded day 195 before, day 15 during and day 15 after across all 36 leaves. Returning through Summer, Spring and Auto gave exactly the fresh winter atlas digest on both tiers. The sharp trees retain their original colours.

Mean sRGB luma north minus south in adjacent wooded rectangles. At x [500,695) the north sample spans y [481,548) and the south sample y [566,633). Weights are .2126, .7152 and .0722 on a 0–255 scale. These are different stands with different ground coverage.

| Tier and version | Winter | Leaf-out | Summer | Autumn |
| --- | ---: | ---: | ---: | ---: |
| Low main | −18.4 | −12.7 | −6.8 | −7.9 |
| Low seasonal | −3.6 | −2.7 | −4.1 | −4.5 |
| High main | −17.3 | −11.9 | −6.2 | −7.3 |
| High seasonal | −2.4 | −1.9 | −3.5 | −3.9 |

The staged audit checked all 60 neighbouring cuts and six southern joins. All 12 pipeline, 28 packager and 98 focused web tests passed, including the staged City retention check at both tiers for 2,048 crowns, 512 ground-rail points and 512 KiB road snapshots. The strip carries no separate far rail runs. Its largest leaf has 597 dominant crowns and its largest 192 px base is 60,871 B. Checked both real packet sets through their matching readers. Each loaded its own overview across a deployment retaining both generations. Removing the original generation produced 404. Both readers rejected the opposite pin and a mixed pair.


The City bake, TypeScript and both candidate and switch-off Vite builds passed. The switch-off bundle contained no strip reader path or seasonal replay markers. The default dev page sent zero strip requests. Weather proxy requests had no local worker during that check. The comparison builds use pinned time and clear weather. No art map was present, so these local builds are for verification only.

Eight captioned sheets total 1,436,086 bytes. Reviewed each at full size. The north side retains softer street detail on Low. Near foliage looks brighter at leaf-out on both City tiers. At night the trees are faint against dark ground. The switch remains off.

## Timed Studio check · e5af57ea6

Headless Chrome, 1280 × 800 at DPR 1. Each build and tier used a fresh profile. After R16 and four east far forms settled with 12 City areas, we picked Summer then Winter, moved into detail at 200, −9300, mounted R16 at 1000, −6400 and returned to the join. The first main attempt ended when the harness tried to serialize the Three detail group. The corrected probe returns its presence as a boolean. The rerun completed on both builds. The measured route is narrower than the full release suite.

| Tier | Main → seasonal at R16, heap after GC | Geometry at R16 | Programs | GL textures | Render calls | Strip ledger |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 346.06 → 343.18 MiB (−2.88) | 170.7 / 210 MiB | 83 / 83 | 86 → 86 | 57 → 57 | 97.38 / 98 MiB |
| High | 426.78 → 424.42 MiB (−2.36) | 265.2 / 300 MiB | 98 / 98 | 102 → 102 | 80 → 80 | 180.12 / 208 MiB |

The 210 MiB geometry ceiling applies to Low. High exceeded 210 in both builds and met its 300 MiB budget. High's after-GC ceiling is 460 MiB. Both builds charged 200 draws and 1,318,803 triangles on Low at R16 against 220 and 1.5 million. High charged 206 draws and 1,951,206 triangles against 220 and 5.5 million. The small measured heap decreases should not be treated as savings. The ledger adds 794,852 B Low and 1,319,140 B High including the larger index.

In the run without periodic collections each override repainted 36 leaves with one upload. Low took 28.3 and 29.2 ms from first paint to upload start, with 0.8 ms in each WebGL call. High took 23.7 and 33.4 ms with 1.6 and 1.7 ms in the calls. This measures CPU submission, not GPU completion. The largest animation-frame gaps overlapping those passes were 22.0 ms Low and 19.6 ms High. The slowest single leaf was 0.9 ms Low and 1.0 ms High. High also recorded two 1152 px canvas uploads during opening versus one on main.


The Low heap pair above uses the repository runner’s one-second forced collections. The largest of 19 main samples was 346.64 MiB. The largest of 21 candidate samples was 358.40 MiB (+11.76), within 400 MiB. The settled R16 after-GC readings were within 370 MiB. These peaks depend on where a sample lands during construction. Uncollected frame readings during the R16 move reached 455.0 → 456.0 MiB even with periodic collections. Without periodic collection the raw construction peaks were 650.7 → 705.5 MiB Low and 790.9 → 784.2 MiB High. A 400 MiB limit on uncollected heap would fail on both branches.

Builder time on 27 December was 0.50 elapsed hours (16:43–17:13 EST), including about 0.15 hours queued behind exclusive Studio use. The timed window ran 17:09:22–17:12:29 EST including the failed first attempt. All test browsers, servers and tickets were released.
