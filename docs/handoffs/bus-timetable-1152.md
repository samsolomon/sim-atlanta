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
during a published dwell or an inferred wait of up to 20 minutes
between consecutive trips of a published block at the same bay. A differently mapped or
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

An earlier development replay used road pin `c6285d53` with local data.
Its settled West return at `1000,-6400` mounted R16 in all four runs.
The values below are the frame-cost and selection-ledger counts, with
renderer program counts. The live replay used one local GPS fixture. The
Saturday timetable was active, but had no drawable bus at this pose.

| Tier and fleet | Bus instances | Frame triangles | Ledger triangles | Ledger draws | Programs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low timetable | 0 | 1,372,597 | 1,445,293 | 202 | 83 |
| Low live | 1 | 1,372,909 | 1,445,605 | 203 | 83 |
| High timetable | 0 | 2,115,329 | 2,188,025 | 212 | 98 |
| High live | 1 | 2,115,329 | 2,188,025 | 212 | 98 |

The Low and High program ceilings were unchanged in this replay. The
two fleets share the same mesh and material. A weekday run also had no
drawable timetable bus in the West frame. The final West capacity comparison uses the R88 release data and road overlay.

A release-data camera build replay kept one Route 5 trip in Follow near
Morosgo Drive for 45 frames and 20 m over 11 seconds. Final evidence will
be refreshed after the second review corrections.

## Live guard replay

The archived public endpoint sample contains 121 polls and 67 distinct
snapshots. This branch's road index with the R88 release scene inputs and
flat test heights showed 5.72 strip buses per poll. The 25 m guard hid 4
of 19 buses at least once after the last valid pose hold, down from 16
on the previous index. It hid a median of one and at most two per poll.
Lenox accounted for 70 fixes from three buses outside eligible road
range. Lindbergh accounted for three fixes from one bus, two rejected
for bearing on the one-way loop and one for distance. All six fixes
within the first 100 m north of the seam snapped. Accepted strip snaps
had a median distance of 5.17 m, a 95th percentile of 15.18 m and a
maximum of 24.09 m. This replay tests the guard independently of terrain
loads and camera culling.

## Second review

The branch preserves the live fleet's existing limit. On Low, only the
timetable fleet uses the available strip triangle room and yields cars only
when the two fleets of road vehicles would exceed that room. The shared
bus material is unchanged. Block-derived waits now mark position Inferred,
and a published call wins over an inferred wait at the same bay. An outage
requires a current run of failed polls. A suspended tab cannot turn a single
failure into a three-minute outage.
