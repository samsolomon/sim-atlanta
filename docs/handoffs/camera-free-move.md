# Move freely while City loads

30 December 2026 · Refs #1460 · Proposal for Sam. No implementation yet.

Drag across a seam and the camera keeps going. White buildings and ground stay visible until detail arrives. Let go and the view stays where you left it. Only the outside edge stops the camera. East rows already allow this once their white mesh attaches. Exactly at x = 1800 on the R16 seam, streaming can keep R16 and show S1 in the distance.

## Changes

1. In `web/src/city/square-mosaic.ts`, project the orbit target onto the union of enabled board rectangles. Use the existing nearest-point helper so disabled rows and holes stay outside. In `city.ts`, use this camera limit in `clampTarget`, links, glides and recentering. Keep `pointOnBoard` and `onBoard` available for checks that depend on actual scene coverage. Preserve strip and drive overrides.
2. Request the destination immediately through `approachMosaic`, `approachNorth` and `approachEast`, even during startup. Continue the parent chain when the user stops moving several rows ahead. Separate outstanding demand from the remembered jump on mount. A late load or Retry must never pull the camera back. Preserve input cancellation and inertia at the outer edge.
3. Use deck and mounted terrain first, then `placeholder.ts` ground triangles anywhere covered. Remove the East-only height gate. Keep the last finite height if white is late or missing. Resample on attach, mount and eviction, moving eye and target together vertically. Check steep seams at close zoom. If detail fails, stay on white with the existing section notice and Retry. If both fail, keep navigation and Retry usable even over a blank patch.
4. Keep Follow seeking ahead and tracking valid positions while pending. Preserve its existing failed-row and off-map behavior and manual takeover. Keep picking, occlusion, street heights and traffic clips tied to rendered geometry. Check shadow refresh through the dissolve and car heights after the traffic rebuild.

## Ship decision

About 90–150 production lines and 140–220 test lines. Medium risk, mainly stalled parent loads, stale jumps and eviction loops. Allow two engineering days plus a physical phone window. Small enough before Buckhead if that window is available. Keep it separate from the opening and defer if the phone gate cannot run.

- Extend `square-mosaic.test.ts`, `placeholder.test.ts` and `web/tests/camera-input.test.ts`. Delay and reject rows, skip multiple seams, reverse direction, retry, and drag past every outer edge. Keep the partial plinth test. Run `board-exterior.test.ts`, `link-target-tap.test.ts`, `train-edge.test.ts` and `follow-north.test.ts` plus the `underpass-drive.ts` routes, which bypass orbit clamping.
- Read `stream/stream-city.ts`, `residency.ts` and `scheduler.ts` with the residency owner. No changes there. Check R16 ↔ S1 and Summerhill ↔ S11 on both tiers for timely requests, bounded residency and progress after eviction. Repeat A16 Join out/back and South Follow with takeover. Record target crossing separately from first near frame, gaps and peak memory. Keep the existing gates.

**Architect review, 30 December.** Preserve the mounted footprint for scene consumers and continue demand after the last input. No new scheduler or data bake. Rebuild and deploy the web app after approval and tests.

**Product design review, 30 December.** Keep the view stable through delayed and failed arrivals. Reuse the Retry control in `web/src/ui/next/shell.ts` and check keyboard and touch takeover. No new loading overlay.
