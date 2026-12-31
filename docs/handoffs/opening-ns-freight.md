# Freight under Lenox Road

Refs #1309. Rail integration owner. Visitor strip and freight paint remain off.

**Architect review, 30 December.** Carry a marker from the protected bake through the strip manifest. Only that marker admits the Low ribbon. Preserve solid bridge tops where lower roads own the atlas. Price all 336 resident faces before allocation. Keep local rails and ties on the replaceable ticket.

**Product design review, 30 December.** The [crossing inventory](opening-far-rail.md) found six road-over-rail intersections among 28 on the archive. The Lenox Road centre and its two walks each cross both mains. At 3089, −10127, 0, 40, 270 the unpainted High control already shows rail geometry over the street. Protect the deck in both the raster and the running surfaces. Check both edges in City before enabling paint. The 22 other intersections are below NS decks.

## Protection and cost

The control road and both walks were projected from the archive at 1 cm precision. Across the two NS tracks the western walk runs roughly 12 m from the local centre chord and the eastern one roughly 10 m away. Including their 1 m half widths, the inferred edges sit 13.5 m west and 12 m east. The renderer clips track, ballast, side faces and streamed sleepers in the same frame. This represents track passing beneath the street. It supplies no new lane geometry or road heights.

The raster test starts with a fully opaque stand-in. The mapped raised spans are buffered by road width, street casing and a one-metre filter margin across the hull of all three intervals. On the archive 2,829 pixels clear, including the gaps between the road and the walks. Missing walks or unexpected raised crossings fail the opt-in bake. The ordinary bake carries no new marker.

The protected manifest alone enables the Low ribbon. Reserve 336 triangles and 32,256 B in the shared batch. With approaches and stations this exceeds the original 125,652 B road saving by 3,752 B. Recheck the combined ledger after the road dash cut. There is no new texture or draw. The Low ribbon carries solid ballast and the local ticket adds running edges and ties. The ground sheets carry ink through terrain crests. Far ballast does not sample the atlas directly. The combined owner must measure the paired build before release.

## Still required

The road owner's 59c66609 images at x 2010 and 2146 show the GA 400 crossing farther west. Check the actual Lenox continuation and both edges under the paired grade before switching on paint. Repeat with the bake 3 sheets, including reduced atlas sizes. Validate the combined peak, road contact, train and Follow returns and phone gate. Rebuild the strip, transport bake and visitor app before release. The infrastructure is inferred and any freight movements remain illustrative.

## Earlier control before the hood

The roads owner supplied both clocks and tiers at 6160d73b. These show the road footprint separately. Compare the [earlier High crossing](../log/opening-ns-freight/before.jpg) with the protected view on [High](../log/opening-ns-freight/high-14-deck.jpg) and [Low](../log/opening-ns-freight/low-14-deck.jpg). A scratch camera manifest on 9972984e exercised the marker without changing any atlas pixels. No freight paint was enabled. The 24 shots include the [east side](../log/opening-ns-freight/low-14-east.jpg), [west side](../log/opening-ns-freight/high-14-west.jpg), [High night](../log/opening-ns-freight/high-22-deck.jpg) and [Low night](../log/opening-ns-freight/low-22-deck.jpg). The west view is partly obscured by the station. Street bake warnings and separate road and rail pins mean this is not a combined release check.

The 290 track triangles leave four for two inferred fascia faces. They mark the crossing under the painted roadway. No solid road span is modelled here. The height of that surface relative to the inferred fascias still needs the paired terrain. Two Python tests passed. The control build passed 109 focused tests, type check and a 46-output visitor scan. The manifest gate test covers both a marked and an unmarked packet.

## Combined train control, 30 December

Tested 8f38c74bd plus the train owner's 8528da6fe, cba5eff2c and 4c8c0a28a in a disposable checkout. A fresh transport bake used a copy of the same unpainted control with the test marker. The [replay](../log/opening-ns-freight/replay.jpg) checked Follow and station stops on both tiers by day and night. Of 48 samples, 32 drew cars, eight were underground and eight were outside. At each Red and Gold exit only car 5 remained in the last visible sample, then none. All 93 focused checks and all 73 web/tests checks passed. The local live worker was offline.

The Low walk reached 44,877 of 46,749 indices with 45 frames of four sharp cells. Forced overflow rendered the 23,361 far indices. The walk does not certify the combined east peak. At the phone gate measure uploads across 100 m cells and partial denial of the shared approach and freight ticket. The following paired check supersedes the fascia-only control.

## Lenox hood, 30 December

On 6160d73b with road code and lanes from 521de85c6, the two dark faces still looked like stops. The protected marker now joins them on both tiers with a scenic hood. Its elevation is inferred. This is no survey of the underpass and provides no rolling clearance guarantee. It changes neither the traffic surface nor the atlas. Unmarked High keeps the earlier faces and unmarked Low has no NS ribbon.

The centre of the cut sampled at 279.62 m with no road mesh height. The assumed slab sits at 284.05 m across 10.8 m, with 0.85 m parapets only over the central slab. The central 25.5 m width leaves about 0.33 m and 0.47 m outside the mapped walks. At 16 m on either side the approach ends tuck into the banks. At the four original ring vertices the ground samples were 282.97, 282.98, 282.98 and 283.07 m on one side and 283.31, 283.24, 283.57 and 284.31 m on the other. The outer rings sit 0.17 to 0.36 m below those samples. The four outer corners turn in by 8 cm. This fit must be rechecked if the ground changes.

The [Low](../log/opening-ns-freight/hood-low.jpg) and [High](../log/opening-ns-freight/hood-high.jpg) sheets show the protected pack at 14:00 and 22:00 on 31 December’s build (043ca9880). Both use the deck camera `3089,-10127,0,40,150` and east camera `3089,-10127,-65,55,150`. The 40 cm yellow centre line crosses both joins. The inlay adds 12 triangles per tier and 1,152 resident bytes on Low. Each side spans the walk and verge in one strip. Both sides deliberately use the ground tone `#c4beaa` to soften the transition into the banks. The tint adds no triangles.

Use only the protected pack marked `lenox-v1`. On unmarked High the freight tracks end at exposed faces on either side of Lenox Road with no cover. On Low the freight and approach detail share a single charge. If the renderer refuses it, the approaches also lose detail. At the phone gate force a refusal and measure the fallback and uploads across 100 m cells.

The 30 road and walk triangles, four parapet triangles and eight skirt triangles add 42 per tier. Low adds 4,032 B resident, leaving 802 of the revised 814 triangles after the 12-triangle marking change. High uses the existing 9,000-triangle allowance. The paired High resident way rose from 64,063 to 64,147 vertices, leaving 1,388 below the 16-bit guard. The detailed way at the deck used 103,559 vertices with 32-bit indices. Low used 31,801 resident and 51,817 detailed. Near replacement adds 4,536 B on High and 4,032 B on Low. Draw counts stayed at 159 and 108 at the deck.

126 focused checks passed, including both marker paths and the joins. The paired road checkout passed 130 checks and type checking. Type checking and the visitor build passed with zero leaks across 38 outputs. That build lacked baked downtown streets. Rebuild data before release and repeat on the final paired bake and phone.
