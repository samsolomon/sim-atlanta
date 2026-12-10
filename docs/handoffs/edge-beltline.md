# EDGE on the BeltLine

The BeltLine frontage worker owns the EDGE model, performance comparisons and PR. The City coordinator owns the merge decision. Both tiers use the open bridge. High also has pane recesses, awnings, balcony slabs, patio tables and planters. At 22:00 the storefront panes remain legible from Sam's 248 m view and roughly one third of the apartment bays are lit. [Photo evidence, OSM IDs and estimates](../landmarks/edge-beltline.md)

Baking is required for the revised white placeholder and far packet. Run `pnpm data:bake`, rebuild `web/dist` and deploy the refreshed Worker assets.

| Matched camera | 14:00 | 22:00 |
| --- | --- | --- |
| Sam's angle, 248 m | [Day comparison](../log/edge-beltline/wide-day.jpg) | [Night comparison](../log/edge-beltline/wide-night.jpg) |
| Bridge landing, 150 m | [Day comparison](../log/edge-beltline/close-day.jpg) | [Night comparison](../log/edge-beltline/close-night.jpg) |
| Low, 248 m | [Day and night](../log/edge-beltline/low-wide.jpg) | — |

[Sam's angle](http://localhost:5370/?view=city&east=1&q=high&cam=2440,53,-71,65,248&t=2026-11-20T14:00:00-05:00&speed=0) · [Close bridge camera](http://localhost:5370/?view=city&east=1&q=high&cam=2444,38,-20,68,150&t=2026-11-20T14:00:00-05:00&speed=0)

Codex Astra low reviewed `a7119b477`. Both findings were confirmed and fixed in `20b1ad5c6`. The clearance test now uses the City finish selector and checks both open landings. The front walls have recessed openings where the deck reaches each wing.

Matched production builds used main `45a3d9cf9` and model `20b1ad5c6`. Both Low walks mounted east-s3 and unloaded R16, east-s1 and east-s2. Peak Low geometry stayed at 175.2 MB and final Low geometry at 173.6 MB. This pair sampled 352 → 351 MB Low peak live heap and 324 → 324 MB after the final GC.

| High view | Draws | Programs | Triangles |
| --- | ---: | ---: | ---: |
| Full board at 22:00 | 478 → 478 | 93 → 93 | 7,032,577 → 7,032,577 |
| EDGE at 248 m and 22:00 | 166 → 166 | 95 → 95 | 4,755,346 → 4,763,033 |

The branch is rebased over #933. Checks against main `4b2ea0dbc` confirm the same 478 High night board draws and 93 programs. Main Low east-walk samples were 350, 351 and 351 MB. Both of the first two rebased EDGE samples were 351 MB, with the same 324 MB final post-GC heap and 175.2 MB peak geometry as main.

The default-board ground audit completed on both tiers. The focused East S9 audit found zero penetrations in 7,743 High and 6,927 Low samples at 35 cm spacing. Both tiers' matched images were inspected at full size. The light strip on the inner garage roof in Low matches the control on main. [PR #937 and CI](https://github.com/samsolomon/sim-atlanta/pull/937)


## Frontage revision

After the review of `a7119b477`, the revised model at `f0e7b25fd` brings back roughly 32% warm apartment windows, greyed blue-charcoal walls, broad pale panels and a near-continuous lit ground floor on both outside trail-facing wings. Nine umbrella tables sit on three paved pads with planted ends. Their centres clear the nearest archived footway centreline by 2.23–3.87 m. The fixture footprint and a through-path were checked in the matched views. The comparison images were reshot against main `31298dae8` after #936. High night board draws and programs remain 478 and 93. The three Low peak heap samples were 351, 351 and 351 MiB, with 175.2 MB peak geometry. The bridge and its landings use the previously reviewed geometry.

## Night lighting revision

The night pass at `6a326a949` keeps the upper-floor light pattern and uses the existing facade wash on the trail-level glass, the canopy-edge lamps and the faint underside strip on the bridge deck. The 248 m and 150 m comparisons against main `31298dae8` show the warm band on both wings, individual lamps at the tables and the open path below the bridge. The lamps use a warm tint targeting about 2.2 in the existing wash. This pass follows the review at `a7119b477`. [Wide 22:00](../log/edge-beltline/wide-night.jpg) · [Close 22:00](../log/edge-beltline/close-night.jpg)
