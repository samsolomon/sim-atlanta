# Freight under Lenox Road

Refs #1309. Rail integration owner. Visitor strip and freight paint remain off.

**Architect review, 30 December.** Carry a marker from the protected bake through the strip manifest. Only that marker admits the Low ribbon. Preserve solid bridge tops where lower roads own the atlas. Price all 294 resident faces before allocation. Keep local rails and ties on the replaceable ticket.

**Product design review, 30 December.** The [crossing inventory](opening-far-rail.md) found six road-over-rail intersections among 28 on the archive. The Lenox Road centre and its two walks each cross both mains. At 3089, −10127, 0, 40, 270 the unpainted High control already shows rail geometry over the street. Protect the deck in both the raster and the running surfaces. Check both edges in City before enabling paint. The 22 other intersections are below NS decks.

## Protection and cost

The control road and both walks were projected from the archive at 1 cm precision. Across the two NS tracks the western walk runs roughly 12 m from the local centre chord and the eastern one roughly 10 m away. Including their 1 m half widths, the inferred edges sit 13.5 m west and 12 m east. The renderer clips track, ballast, side faces and streamed sleepers in the same frame. This represents track passing beneath the street. It supplies no new lane geometry or road heights.

The raster test starts with a fully opaque stand-in. The mapped raised spans are buffered by road width, street casing and a one-metre filter margin across the hull of all three intervals. On the archive 2,829 pixels clear, including the gaps between the road and the walks. Missing walks or unexpected raised crossings fail the opt-in bake. The ordinary bake carries no new marker.

The protected manifest alone enables the Low ribbon. Reserve 294 triangles and 28,224 B in the shared batch. The prior Low road saving of 125,652 B less 69,888 B of approaches, 27,260 B of station allowance and 28,224 B for freight leaves 280 B of that saving. There is no new texture or draw. The Low ribbon carries solid ballast and the local ticket adds running edges and ties. The ground sheets carry ink through terrain crests. Far ballast does not sample the atlas directly. The combined owner must measure the paired build before release.

## Still required

The road owner's 59c66609 images at x 2010 and 2146 show the GA 400 crossing farther west. Check the actual Lenox continuation and both edges under the paired grade before switching on paint. Repeat with the bake 3 sheets, including reduced atlas sizes. Validate the combined peak, road contact, train and Follow returns and phone gate. Rebuild the strip, transport bake and visitor app before release. The infrastructure is inferred and any freight movements remain illustrative.

## Geometry-only control

The roads owner supplied both clocks and tiers at 6160d73b. These show the road footprint separately. Compare the [earlier High crossing](../log/opening-ns-freight/before.jpg) with the protected view on [High](../log/opening-ns-freight/high-14-deck.jpg) and [Low](../log/opening-ns-freight/low-14-deck.jpg). A scratch camera manifest on 9972984e exercised the marker without changing any atlas pixels. No freight paint was enabled. The 24 shots include the [east side](../log/opening-ns-freight/low-14-east.jpg), [west side](../log/opening-ns-freight/high-14-west.jpg), [High night](../log/opening-ns-freight/high-22-deck.jpg) and [Low night](../log/opening-ns-freight/low-22-deck.jpg). The west view is partly obscured by the station. Street bake warnings and separate road and rail pins mean this is not a combined release check.

The 290 track triangles leave four for two inferred fascia faces. They mark the crossing under the painted roadway. No solid road span is modelled here. The height of that surface relative to the inferred fascias still needs the paired terrain. Two Python tests passed. The control build passed 109 focused tests, type check and a 46-output visitor scan. The manifest gate test covers both a marked and an unmarked packet.

## Combined train control, 30 December

Tested 8f38c74bd plus the train owner's 8528da6fe, cba5eff2c and 4c8c0a28a in a disposable checkout. A fresh transport bake used a copy of the same unpainted control with the test marker. The [replay](../log/opening-ns-freight/replay.jpg) checked Follow and station stops on both tiers by day and night. Of 48 samples, 32 drew cars, eight were underground and eight were outside. At each Red and Gold exit only car 5 remained in the last visible sample, then none. All 93 focused checks and all 73 web/tests checks passed. The local live worker was offline.

The Low walk reached 44,877 of 46,749 indices with 45 frames of four sharp cells. Forced overflow rendered the 23,361 far indices. The walk does not certify the combined east peak. At the phone gate measure uploads across 100 m cells and partial denial of the shared approach and freight ticket. Check that the two fascia faces read as an underpass on the paired road and terrain at 3089, −10127, 0, 40, 270 before enabling paint.
