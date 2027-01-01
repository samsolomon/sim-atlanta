# City timetable buses and Lindbergh

Refs #1152 and #1309. Draft PR #1580 contains the first release of the split,
based on main at `68d4e55ef`. Publish in R89 or later.

At shifted clocks City draws the timetable fleet. At the real clock it
draws live fixes unless the endpoint has failed for over three minutes
and all previous fixes have expired. Every successful response restores
the live fleet. Matching timetable trips to live vehicle IDs and filling
live-feed gaps are the second PR.

The north loop and its bus-only connector use the strip's existing drawn
surfaces. GTFS lettered bays A, C, D, E and F use those runs. A bus holds
during a published dwell or while a published block waits up to 20 minutes
between consecutive trips at the same bay. A differently mapped or
unlettered stop keeps its source coordinates. Bay placement provenance
belongs in Key. The model uses the shared Xcelsior mesh and the 25 m snap.

The new City-only pack is loaded on first timetable use. Run the normal
data rebuild, bake and web rebuild together. Data generation, local scene bakes,
the web type check and release CI passed at implementation head `bf8f382fe`. The focused tests cover past-midnight
and inferred service, timetable cards, berth snapping, instance limits and
return to live.

[Low daylight](../log/bus-timetable-1152/low-day.webp) and
[High daylight](../log/bus-timetable-1152/high-day.webp) show the same
Lindbergh loop on Saturday, January 9, 2027, at 12:13 p.m. Atlanta time.
Both rendered a scheduled bus; the High view also shows the Route 15 card.
[Low night](../log/bus-timetable-1152/low-night.webp) and
[High night](../log/bus-timetable-1152/high-night.webp) use 7 p.m. on the same
date. High shows the headlight pool. The Low still records a bus instance in
the replay, but the vehicle is obscured in that frame.

The first review caught a selected bus losing priority, a failed pack load
disabling retries and a missing projection date. The correction keeps a
selected bus first when a slot is available, retries failed pack loads at
30-second intervals and displays the source feed's end date. The hard caps
still apply. A timetable trip disappears off supported street geometry.
When rail remains live during a bus outage, the corner's scene word follows
rail and individual bus cards say Timetable or Inferred.

The first West R16 reload reached 80 Low and 98 High programs with the
timetable selected, and 77 Low and 98 High with live selected. Both return
samples drew zero buses, so they establish neither the 83-program reference
with an active bus nor the budget delta. Follow capture, a bus-active West
comparison and the second review are pending.
