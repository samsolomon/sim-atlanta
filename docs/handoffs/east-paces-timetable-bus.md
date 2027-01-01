# East Paces Ferry and Lenox station timetable buses

Refs #1630. Starts from R95 main `98652dcd8`. Separate from the eastbound Sidney Marcus change. Use the existing release data bake before the production strip web build. No road pack, traffic catalogue, or feed refresh is needed for these source lines.

The Saturday Route 23 fixture near East Paces Ferry was more than 25 m from the public road because the trip uses the separate Lenox station bus access. All 94 samples in the recorded gap are within 0.285 m of source way `08daf240-f80d-4fce-8426-34a670f0d880` from the pinned Overture 2026-11-18.0 archive. This source way is bus-only, forward-only, and marks 69.25 m below grade.

Use the real approach, station access, and exit lines in a single directed bus run. Keep the existing radius and heading rules. Suppress the model and headlights through the mapped covered interval, including the buffer for a bus body crossing a portal. Selection and Follow keep the timetable position under cover, so the camera can advance and the card can identify cover without placing a bus on the plaza. The public East Paces Ferry run now continues on the mapped link between Lenox Road and the bus exit.

The Route 23 fixture checks the unselected bus before and after cover, the covered selected pose and its progression, and signed direction rejection. The A/B census counts road matches separately from intentional concealment. The separate opposite-direction surface way `c0a1bee0` preserves the Route 17 approach. The inbound fixture verifies that it stays on its own lane through to Lenox.

## Validation

In the frozen three-day replay, East Paces removed 1,177 unmatched intervals and recovered 56,274 matched bus-seconds. The combined Sidney Marcus and East Paces replay removed 1,409 intervals and recovered 106,061 of 156,892 bus-seconds (67.6%). The matcher had zero new unmatched intervals and zero new missed seconds. The recovered match time includes intentional cover. The final East Paces replay recorded 11,241 seconds classified as covered, four pair-day cases of opposing bodies sharing a narrow connector, and six sampled seconds of rectangle intersection. The shared-lane conflicts remain open.

Low desktop Route 23 Follow advanced through 35.4 seconds of cover and resumed drawing with the same identity. The Route 17 inbound run also rendered on the surface. One settled same-build Low A/B held whole-scene draws at 30 and counted programs at 75 → 74, textures at 84 → 78 and triangles at 200,438 → 205,174. The repeat fresh-load pair varied by one draw. The patch uses the existing instanced model and resources. Typecheck and all 46 focused tests passed. The High portal headlight guard was checked by code and typecheck. No phone measurement was used.

The remaining 75% target requires at least 11,608 further seconds after both changes. Peachtree includes elevated pieces. The ground-only index cannot recover them safely until its bus surface can sample the matching drawn bridge tread.
