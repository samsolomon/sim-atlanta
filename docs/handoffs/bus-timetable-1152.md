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

## Verification with the R89 release overlay

The camera-test build of `f094388fa` replayed R89 release data from
`ccc7e3472`, road pin `c6285d53`, the refreshed scene bakes and the new
2,390,550-byte bus pack (457,808 bytes gzip). The data build, 32 Rust tests,
82 focused web tests, type check and three scene bakes passed.

[Low daylight](../log/bus-timetable-1152/low-day.webp) and
[High daylight](../log/bus-timetable-1152/high-day.webp) show the
Lindbergh loop at 12:13 p.m. Atlanta time on January 9, 2027.
[Low night](../log/bus-timetable-1152/low-night.webp) and
[High night](../log/bus-timetable-1152/high-night.webp) show the same
camera at 7 p.m., with the headlights visible in both. The
[Follow replay](../log/bus-timetable-1152/follow.mp4) tracks one Route 5
trip for 45 frames as it moves 20 m on a supported road near Morosgo Drive.

The timetable runs mounted R16 at the West return pose `1000,-6400`.
The local live GPS replay drew one bus at that camera while R16 was
detached, so its costs are a separate sample.

| Tier and fleet | R16 | Bus instances | Rendered triangles | Rendered draws | Ledger triangles | Ledger draws | Programs |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low timetable | Mounted | 1 | 656,094 | 50 | 1,445,293 | 202 | 83 |
| Low live | Detached | 1 | 238,670 | 37 | 856,817 | 120 | 82 |
| High timetable | Mounted | 1 | 2,814,904 | 91 | 2,188,025 | 212 | 98 |
| High live | Detached | 1 | 1,301,929 | 80 | 1,326,659 | 158 | 97 |

The browser sampled all five published berths: A, C, D, E and F. At
Five Points, Route 23 made the GTFS turns onto successive streets. At a
nearby unsupported stretch, the replay exposed a 180° change when the
parallel street could be matched perpendicular to the GTFS tangent.
Timetable fixes now require a street within 60° of that tangent. The
existing live guard and stationary bay placement keep their behavior. The follow-up check omitted the sideways snap and sampled all five berths again.

Head CI, the base and head performance comparison, and coordinator
approval are pending. Simultaneous live and
timetable fleets belong to PR 2.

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

The R89 re-review found that Follow ended when the same bus entered an
inferred layover or when City rebuilt on a graphics-tier change. Follow
now retains the trip ID on a scheduled-to-inferred transition. On a
graphics rebuild it keeps the last timetable report until the new City
scene supplies a drawable pose. The corner distinguishes the expired
bus timetable from published service while live trains are available.

The final review corrections keep a selected or followed timetable bus at
its last accepted pose for up to three minutes across a failed snap inside
the built map. The bus retains its card and Follow ID, and resumes from
the next accepted pose. A trip from an expired timetable carries only
the Inferred chip during an outage.

## Lindbergh road contact

The release-overlay probe measured Bay E's original road height at
−61.86 m and the drawn portal pavement at −57.63 m at the same point.
The eastern apron and the Morosgo portal cover now share their rendered
triangles with bus placement. A short road ribbon joins them to the
surrounding ground. The west bays continue to use the underlying street.
The road sampler is the same for live and timetable buses. The western
planter at the north end of the station apron was removed from the bus lane.

MARTA's 2015 station area plan places the north loop at the Morosgo
entrance around the traction-power building. The drawn approach grades
are estimated from the R89 pavement and adjacent ground.
[MARTA Lindbergh Center Phase II TOD Master Plan, p. 5-3](https://www.itsmarta.com/uploadedFiles/More/Transit_Oriented_Development/P38602%20Lindbergh%20Center%20Station%20-%20Phase%20II%20TOD%20Master%20Plan.pdf#page=50)
