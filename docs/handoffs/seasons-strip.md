# Seasonal strip overview · 27 December 2026 · Refs #1307

Codex owns integration on `samsolomon/seasons-strip` from `461ef6dce`. The lead handles review and publication. Code at `724e840ef`. Visual proof complete. The lead will release the timed window for paired heap and upload checks.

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
