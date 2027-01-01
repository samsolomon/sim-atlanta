# Norcross at the R16 boundary · Low

Refs #1309. Track owner, 31 December 2026. Keep the rail and ballast join open for R90.

[Reproduce on Low](https://atlanta.solomon.io/?view=city&clean&q=low&cam=1394,-6500,-64,51,245&t=2026-12-29T12:00:00-05:00). R86 (`29809b096`), R88 (`3a2f94fef`) and the R89 candidate (`ccc7e3472`) show the same cut and plain top. No R89 regression at this pose. The matched captures use each candidate’s release overlay and data at 1440 × 900, 75 s after navigation.

[R89](../log/r90-join/r89-low.jpg) · [R88](../log/r90-join/r88-low.jpg) · [R86](../log/r90-join/r86-low.jpg)

## What crosses the cut

The top two lines are the NS Norcross mains. At z −6500 their centres are x 1391.18 and 1395.94. Both continue into Buckhead. The grey surface is the shared 7.6 m Low ballast ribbon. The first bridge starts farther north at z −6592.19. In R89 detailed R16 mounted at 5.99 s. The strip stays in its far form at this target. A fresh target must reach z −6520 for close selection, and coming back to −6500 releases it. While R16 is mounted the local rail and tie overlay is disabled. The solid top hides the ground atlas strokes. See `tiles/bridge.ts` 357–385, `tiles/north-way.ts` 226–229, 381–382 and 500, and `tiles/buckhead-ns-line.ts` 237–260 and 366–394 under `web/src/city`.

The yard has a separate scenery gap. The three releases have identical R16 rail records. Ways 874902967, 874902978, 874902979 and 886365920 reach x 1400.85, 1405.34, 1409.53 and 1411.70 on the cut. The strip models only the two NS mains. The apparent fifth end, 874902980, joins 886365920 at (1407.77, −6491.26). Keep that turnout. The lower three tracks are the separate MARTA pair and Armour lead. See `web/src/square-board/row-rail.ts` 25–42, the R16 context and [turnout notes](armour-marta-turnout.md).

City uses the two mainline profiles for running stock (`web/src/city/city.ts` 461 and `tiles/buckhead-ns-line.ts` 112–122). No through service uses the four clipped yard legs. The prior R88 A16 crossing kept all nine Crescent cars for 1,426 frames from lead z −6569.03 to −6449.25 (max vertical step 0.0181 m). These stills check scenery only. Keep #1144’s whole-consist and #1153’s guideway checks on moving trains. #1152 concerns bus routes and road heights.

## Cheapest local treatment to try

Allow 2–3 h to mark the first six ribbon segments through the first bridge (to z −6605.82). Four narrow steel strokes per segment in the existing batch cost 48 triangles and 4,608 B at 96 B per triangle, zero extra draws, textures or programs. Use the rail lift, suppress duplicate strokes under near detail, and check the visible ground intrusion along the lower edge. Repainting the ground alone cannot mark the solid top. This price covers the join only. Offset any extra reservation within the existing limits.

Allow 1–2 h to fade the four yard approaches using existing vertex colours (target zero extra geometry). Use bumpers only at verified terminals. A fade would soften the cut, leaving mapped continuation a separate job. Allow 2 h for both tiers, both directions across the selection change, moving freight and Crescent, ground contact and ledger checks. No ceiling increase.
