# GA 13 roadway and bridges · 29 December 2026 · Refs #1244, #1309

Both standalone packs are on `samsolomon/ga13-road-helper` above the combined I-85 and road ends handoff `d4fbf1131`. The owner's two commits enabling the third road are replayed as `a04519d6e` and `61c82c84d`. The GA 400 owner integrates the packs, terrain, paint, ramp joins and bake. No runtime code or lane table changed for GA 13.

## Survey check

Regenerating `ga13.csv` from archived `stations.csv` in a scratch directory gave a byte-for-byte match. Both fits miss tracked observations by at most 0.09 m rounded. All points project within 7 mm of the mapped axes.

| Direction | Full length | Measured within 12 m | Interpolated | Rows inside z ≤ −6500 | Peak grade |
|---|---:|---:|---:|---:|---:|
| NB | 1,753 m | 166 | 11 | 172 | 4.1% |
| SB | 1,830 m | 171 | 13 | 173 | 4.6% |

The fit interpolates between visible stations under I-85. It does not read ground.py. Use the CSV tread before kit lift for ground cuts. NB s 1530–1620 rises 250.82–253.03 m, SB s 120–240 falls 253.56–251.19 m. The other inferred row is NB s 220. The smallest upper surface separation in the shadow is 7.07 m at (3159, −7673) under 637254521. Verify both shoulders against the banks, especially the four-lane NB section. Sidney Marcus ends are NB (3282, −7796) and SB (3268, −7803). The (2991, −7948) ramp node is off the GA 13 axes.

## High spans and supports

Each row gives mapped length and lanes in NB / SB order. Use kit columns and caps, then check the footprints against the named corridors, including paths and rail.

| Crossing | Ways | Length (m) | Lanes | Support plan |
|---|---|---|---|---|
| Piedmont | 175629460 / 175629461 | 62.0 / 61.4 | 3 / 2 | Keep both footways and carriageways open |
| Atlanta Terminal Subdivision and South Fork | 175629459 / 38983466 | 184.8 / 190.2 | 2 / 2 | Span track and channel separately, clear Confluence Trail |
| North Fork | 38985100 / 38985099 | 97.2 / 97.8 | 3 / 1 | Keep columns off channel and Creek Walk |
| Lindbergh | 96027122 / 96024371 | 57.8 / 55.0 | 3 / 1 | Check verge and median bents against both GA 236 carriageways |

At Lindbergh the four class 17 crossings agree with the fit within 0.03 m. NB tread is about 255.0 m and SB 255.8 m. Keep the lower road near its inferred 248.53–248.68 m. Check for an open passage through the entire width after bake. Kit dimensions are estimates, 3.55 m per lane plus two 1.675 m shoulders gives 14.0 / 6.9 m, with a 1 m barrier and 0.8 m underside depth.

## Lindbergh photo review

[Looking east, July 2024](https://www.google.com/maps/@?api=1&map_action=pano&pano=Vnpc3XrKu2eVtmoPSXkjKw&heading=92&pitch=4&fov=80) shows rectangular concrete columns at the verge and protected median, transverse caps, dark girder bays and daylight between decks. [Looking west, November 2024](https://www.google.com/maps/@?api=1&map_action=pano&pano=EnweE12x9BHX9yO-OpZD3g&heading=270&pitch=4&fov=80) shows pale weathered fascia, sloping abutments and the taller flyover behind. [From GA 13, February 2026](https://www.google.com/maps/@?api=1&map_action=pano&pano=QSDimisiPvsSo2m0vHJ7Wg&heading=100&pitch=4&fov=80) shows a solid concrete divider and curved lamp arms. All are daylight views. No reliable site-specific night photograph found. Lamp output, colour and operating hours are unknown. Use existing scene lighting.

## Low packet

Run `python pipeline/prototypes/ga400/ga13_plain.py` and `python -m unittest discover -s pipeline/prototypes/ga400 -p test_ga13.py` with NumPy and Shapely. The packet is 2,413 bytes gzip, 128 triangles in 0/41/30 and 16 in 0/42/30. Merge its `squares` with the plain I-85 runs and apply both `clean` polygons to ground paint. The 55 m approaches are estimates. Median and verge posts are 1 m square. The nearest post face is about 0.65 m from the mapped Lindbergh lane edge. Check terrain contact, approach ends and ramp paint in the combined bake. Shader marks use the shared one-to-seven-lane encoding. Draw count and rendered appearance await integration.

## High packet and bake instructions

The standalone High road has 5,143 triangles, 8,045 vertices and 72,861 gzip bytes. It has 27 columns and three transverse caps. Nine of the columns follow the Lindbergh median and verges on both tiers. The High and plain packets target zero extra draws, programs and textures when joined to the existing runs. Check those counts and vertex limits in the combined bake.

| Square | High triangles | High vertices | Plain triangles |
|---|---:|---:|---:|
| 0/40/31 | 64 | 104 | 0 |
| 0/41/30 | 870 | 1,313 | 128 |
| 0/41/31 | 2,940 | 4,460 | 0 |
| 0/42/30 | 1,269 | 2,168 | 16 |

Add High alongside I-85 and hide the plain runs where High is present. Carry the two approaches into painted streets and check the ramp at (2919, −7366). Cut the non-bridge sections across both shoulders to the CSV profile. Way 964875912 point 6 at (3131.375, −7614.361) had terrain 0.095 m above tread. The study previews a 0.20 m cut under non-bridge sections north of z −7449, extending 3.6 m beyond each shoulder to allow for grid interpolation. Keep bridge openings and the I-85 walls separate. Inspect all feet and joins against the final ground.

Run `ga13.py study WORLD input.json` with NumPy, SciPy and Shapely. Feed `input.json` and `input.supports.json` to the road kit's `mainline.study.ts` with `GA400_MAINLINE=ga13` and a fresh `GA400_OUT` prefix. Apply `ga13.py piers kit-piers.json piers.json` before `mainline_pack.py kit-low.json piers.json input.json ga13`. The low kit export is the source for High, as on I-85.

**Study limitation.** Both deck-level checks pass. The complete study still fails two road-specific expectations. The taper list includes 369529903 as well as 959171128, both 90 m. The support run passes the actual column clearance and height checks, then compares removable columns to a GA 400 list. The GA 13 list is −7410, −7221, −7218, −7199, −7196, −7194, −6577, −6572. The shared study owner should key these expectations by road before automating regeneration. I checked the fresh exports against the earlier study byte for byte and tested the final packed geometry independently.

Nine Python tests cover 345 survey points, eight bridge ways, shoulder widths, lane codes, clearance, 27 post footprints, deck attachment at Lindbergh, packet size and index range. Eight strip-road web tests pass. [High day](../log/ga13-road/high-day.jpg), [High night](../log/ga13-road/high-night.jpg), [plain day](../log/ga13-road/low-day.jpg) and [plain night](../log/ga13-road/low-night.jpg) show the isolated meshes with the shared lane shader. The east and west street views in the same folder show sight lines. The flat road below and lighting are illustrative. Matched City views still need the owner's integration.

**Architect review · 29 December.** The study hardcodes I-85 and GA 400 taper and missing-column expectations. Check GA 13 separately before trusting exported meshes. Leave shared files with the owner.

**Product design review · 29 December.** Preserve the asymmetric widths, separate levels and daylight gap at both detail levels. Check the view along Lindbergh in both directions and at the distance transition.
