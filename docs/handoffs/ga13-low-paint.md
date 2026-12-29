# Highway 13 Low paint trial · Refs #1244, #1309

**Hold for bake 3.** The Low squares owner prepared this camera experiment from main at `cafa2cc26`. That base predates the Lenox split. It cannot sign off the two Lindbergh Drive decks. The scratch result is provisional until the real split passes. Leave the crowns and ramp tapers alone.

## What changes

Only a camera-test build with `CITY_STRIP_LANE_PAINT=1` and a road overlay enables this. High and the unflagged Low path use the full runs. The four affected Low runs are 0/41/29, 0/41/30, 0/42/30 and 0/41/31. For each white or yellow stripe triangle, round its z bounds outwards to 25 m. Show it within 350 m of that interval while the road square is sharp. Retain it up to 360 m. Blend the stripe into the pavement between 280 and 350 m along z on the shared material, before the index can disappear. Keep all other indices in their original order, including road sides, treads and piers.

The build checks the packet hash and sweeps the exit intervals together for every two-by-two block. It reserves at least the far count for every run and keeps the full working index capacity. Low pays three extra bytes per near triangle in the four runs. The interval and visibility bytes survive vertex release and context recovery. The proof counts variable runs in indices. On integration, keep all fixed small-form indices in the ticket in addition to the variable peak, and keep the write guard before those tails are appended.

## Candidate gate

1. Use the joined bake 3 head with the split loader and both Highway 13 decks and climbs. Verify the two spans against the owner's packet and the signed pin. Use the same Low packet for the proof, selection and restore. Recheck the split pack test with its build and proof directories. Stop on any mismatch.
2. Build the camera candidate with `CITY_STRIP_ROOT`, `CITY_STRIP_ROAD=1` and the trial flag above. Keep the pin and strip directory with the camera build. Compare the complete reservation to the same candidate without grouping. Run each heavy job separately through the Studio lock with a timeout.
3. Run `node web/scripts/tiles/join-budget.mjs BUILD --paint-trial STRIP_HASH`. Require the spring and winter west R16 and east S1/S2 returns, including reservations during staging. Stop and notify the coordinator on a refusal, missing route, or any peak above **1,497,840** triangles. The 1.5M cap stays unchanged.
4. Run `node web/scripts/tiles/paint-pullback.mjs BUILD OUTPUT STRIP_HASH`. Inspect the 63 daytime frames per approach in sequence, from 300 m to 610 m in 5 m steps. The target moves 150 m along z during each pullback. Check the 171-frame northbound drive at 540 m too. Review GA 400, Lindbergh Drive and the northern approach in 0/41/29. Check the actual road and the strip hash in the output. Stop and report visible steps. Flat paint on Low requires a separate decision before any change.

## Local preparation

TypeScript and 48 focused tests passed across lane paint, strip road and runtime. Synthetic fixtures cover both colours, the 350/360 m transitions, solid face order, the four-run bound, High isolation, upload and context recovery. Both review scripts reject unsplit pins. A separate local harness accepted only the joins scratch pin 62c5a2bf. The fresh bake generated a different placeholder board, so the matching board from the pinned look is required for the comparison.

## Scratch check · 29 December 2026

With the matching board the road ticket fell from 15,583 to 15,022 triangles and the interval storage added 41,106 bytes. Spring east reached 1,497,279 triangles and 187 draws. Winter east reached 1,460,427 and 186. Both west runs reached 1,484,948 triangles, 208 draws and 102,593,114 bytes. The fade used the same 82 east and 83 west programs as the grouped build without fading.

The 360 frames had no ground warning. At the northern bend I could no longer pick out the simultaneous hard stop of the white and yellow lines. The lines still shorten as the target moves. Check for fine shimmer in motion, particularly the approach to the marked merge. These captures do not include the new decks. Recheck all four routes on the actual split. A joined build containing approved additional models needs the coordinator's final reserve check as well. The current trial script stops at the original scratch baseline.
