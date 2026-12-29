# GA 13 roadway and bridges · 29 December 2026 · Refs #1244, #1309

Survey checkpoint on `samsolomon/ga13-road-helper` at survey base `ecb940d73`. GA 13 helper owns both packs. GA 400 owner integrates and owns the ground, ramp joins, paint, bake and runtime counts. Rebased on `09aeb1844` for shared lane colours and third-road support. High kit run and renders await the phone gate.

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

## High estimate

- High, 2–3 hours including support checks. Target 5,200 triangles over 3.426 km combined, with 600 for tops, 1,600 for markings, 1,500 for barriers, 900 for sides and undersides, 600 for supports and none for walls under I-85. About 2,000 of those triangles cover 806 m of bridges including supports. At I-85's compression ratio, allow roughly 72 KB gzip. Check point headroom in 0/41/31 before integration.
- The original 10,000–12,000 extrapolation included the cost of wider roads and ramps on I-85. Its current High pack has 12,303 triangles including ramps over 3.957 mainline km. The 2,283 figure in the [ramp ledger](../plans/ga400-bridges.md) belongs to 0/41/29, outside that pack.
- Holding mapped way ends, the survey centreline needs 145 ground and 43 bridge intervals at 3 cm horizontal and 1 cm vertical tolerance. At 12 cm and 4 cm those fall to 78 and 22. Check the actual edges and terrain before removing samples, keep joins and lane changes, merge straight barrier faces and retain visible bridge undersides.
- Allow another hour for tests and matched daylight and night stills. Both packs target zero added draws, programs and textures. High prices remain estimates.

**Architect review · 29 December.** The study hardcodes I-85 and GA 400 taper and missing-column expectations. Check GA 13 separately before trusting exported meshes. Leave shared files with the owner.

**Product design review · 29 December.** Preserve the asymmetric widths, separate levels and daylight gap at both detail levels. Check the view along Lindbergh in both directions and at the distance transition.
