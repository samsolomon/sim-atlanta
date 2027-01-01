# East Paces Ferry and Lenox station timetable buses

Refs #1630. Starts from R95 main `98652dcd8`. Separate from the eastbound Sidney Marcus change. Use the existing release data bake before the production strip web build. No road pack, traffic catalogue, or feed refresh is needed for these source lines.

The Saturday Route 23 fixture near East Paces Ferry was more than 25 m from the public road because the trip uses the separate Lenox station bus access. All 94 samples in the recorded gap are within 0.285 m of source way `08daf240-f80d-4fce-8426-34a670f0d880` from the pinned Overture 2026-11-18.0 archive. This source way is bus-only, forward-only, and marks 69.25 m below grade.

Use the real approach, station access, and exit lines in a single directed bus run. Keep the existing radius and heading rules. Suppress the model and headlights through the mapped covered interval, including the buffer for a bus body crossing a portal. Selection and Follow keep the timetable position under cover, so the camera can advance and the card can identify cover without placing a bus on the plaza. The public East Paces Ferry run now continues on the mapped link between Lenox Road and the bus exit.

The Route 23 fixture checks the unselected bus before and after cover, the covered selected pose and its progression, and signed direction rejection. The A/B census counts road matches separately from intentional concealment. The separate opposite-direction surface way `c0a1bee0` preserves the Route 17 approach. The inbound fixture verifies that it stays on its own lane through to Lenox.
