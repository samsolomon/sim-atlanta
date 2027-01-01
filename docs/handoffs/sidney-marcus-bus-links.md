# Eastbound Sidney Marcus timetable buses

Refs #1630. This change starts at `ea1d372fd` and indexes the four eastbound Sidney Marcus segments from the pinned Overture 2026-11-18.0 road source. The existing HPMS traffic catalogue excludes these segments because it lacks compatible volume data. The four ways share endpoints and use one continuous bus run with the narrower secondary-road lane offset. The existing direction and 25 metre match rules apply.

The January 8 Route 39 fixture from Lindbergh at 17:00 ET snaps throughout the previous 298-second gap in a one-second replay. The fixture checks drawn progression on Sidney Marcus and verifies that the added run rejects the opposite heading at stop 900601. Intersections at each end still use the normal road transition rule. In the one-second fixture the step onto Sidney Marcus is 6.66 m and the step from Sidney Marcus to Buford Highway is 15.00 m. The separate Morosgo to Piedmont 14 m step requires a directed junction path and continuity support. It is outside this change.

Only the bus road index and regression are changed. Keep the existing strip road pack and timetable. Run the release data bake before the production web build to refresh the fingerprinted downtown, R16 and S1 bakes. The strip paint and bus model use the existing render resources. Recovering an omitted bus can add to the existing instanced bus count in a view.

East Paces Ferry is next. Confirm the affected Route 23 pattern sections and the real-road connection before normalizing the offset on that specific directed path. Preserve stop progress, segment connectivity and the global match radius. The 94-second fixture lies 25.008–27.635 m from the current East Paces centreline. Its 30,231 distance-miss seconds are an opportunity ceiling. Verify actual missing links separately. At-grade matching and geometry over already drawn roads need the same web build and fingerprinted bakes.

For Peachtree, verify the direction of the excluded source segments independently of traffic volume and add only connected legal treads. Treat any missing or grade-separated rendered tread as a separate strip pack and pin change before bus indexing. The corridor accounts for 8,896 lost seconds in the three-day census, including 5,384 attributed to wrong direction.

## Validation

Typecheck and 43 focused tests passed, including Friday, Saturday and Sunday Lindbergh clearance. The three-day frozen-feed road census fell from 3,539 to 3,307 gaps and from 156,892 to 107,105 lost seconds. All 232 removed intervals were Route 39. The daily seconds recovered were 17,819, 15,984 and 15,984. The keyed comparison found zero new intervals. Even recovering the full 49,558 seconds attributed to East Paces Ferry in the baseline would bring the combined removal to 63.3% on those rows. At least another 18,324 seconds from other rows are needed for 75%.

Scratch Low A/B at Lindbergh held the clock and camera fixed and toggled only the added road run. Draws were 23 → 23, programs 70 → 70, and sampled textures 65 → 63. Submissions grew from one bus instance to two and from 183,043 triangles to 188,897. The R95 Low West gate still needs validation on the combined release candidate if this patch is included.

Desktop showed the restored eastbound bus on the painted road at the Piedmont entrance and near the eastern junction. A source-width buffer approximation cleared all four bus footprint corners across 292 sampled interior poses by at least 0.59 m. During the stop approach, the 1 Hz fixture has a repeated pose at +277/+278 s and advances on the next sample. The end steps and that brief projection behavior are outside the missing-carriageway fix.
