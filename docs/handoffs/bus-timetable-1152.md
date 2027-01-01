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

The camera-test build of `1ff8c6d36` used the R89 release data from
`ccc7e3472`, road pin `c6285d53`, refreshed scene bakes and the new
2,390,550-byte timetable pack (457,808 bytes gzip). These daylight stills
show the selected bus at each berth on January 9, 2027.

| Bay | Low | High |
| --- | --- | --- |
| A | [Low](../log/bus-timetable-1152/low-bay-a.webp) | [High](../log/bus-timetable-1152/high-bay-a.webp) |
| C | [Low](../log/bus-timetable-1152/low-bay-c.webp) | [High](../log/bus-timetable-1152/high-bay-c.webp) |
| D | [Low](../log/bus-timetable-1152/low-bay-d.webp) | [High](../log/bus-timetable-1152/high-bay-d.webp) |
| E | [Low](../log/bus-timetable-1152/low-bay-e.webp) | [High](../log/bus-timetable-1152/high-bay-e.webp) |
| F | [Low](../log/bus-timetable-1152/low-bay-f.webp) | [High](../log/bus-timetable-1152/high-bay-f.webp) |

The [Follow replay](../log/bus-timetable-1152/follow.mp4) tracks one
Route 15 trip for 72 frames as it leaves the loop and travels east across
the Morosgo cover. A stubbed bus endpoint returned HTTP 503 while rail
remained fresh. The [outage](../log/bus-timetable-1152/bus-outage.webp) shows
“Live trains · timetable buses” and a Timetable card.
The first healthy response [restores Live](../log/bus-timetable-1152/bus-recovery.webp).

Desktop Chrome sampled 220 frames per weekday peak at Lindbergh on High.
The snap figures are totals for all bus snaps in each frame and are
included in the bus update.

| Atlanta time | Active trips | Timetable mean / p95 | Snap mean / p95 | Full bus update mean / p95 |
| --- | ---: | ---: | ---: | ---: |
| 08:00 | 103 | 0.245 / 0.300 ms | 0.125 / 0.200 ms | 0.258 / 0.300 ms |
| 17:00 | 122 | 0.280 / 0.400 ms | 0.138 / 0.200 ms | 0.291 / 0.400 ms |

Timetable evaluation plus the bus update averaged 0.503 and 0.571 ms
per frame, respectively, before the sampling change below.

The following West return figures were recorded earlier at `f094388fa`.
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

The A16 repeat with the sampling change is queued with the phone owner. Simultaneous live and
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

Live buses keep their existing uncapped instance triangle allowance. On
Low, timetable buses use the available strip triangle room. Selected and
followed timetable buses get first claim and keep their card and Follow
when briefly withheld. Moving street cars keep their ticket unless the
combined street draw would exceed the available room. The shared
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

## Timetable sampling

City evaluates and snaps the timetable fleet every 250 ms. The schedule
checks the trip position against the built roads and a padded camera
frustum before constructing reports. The selected or followed trip can
remain outside the camera frustum and request a known area that is still
loading. Between samples the renderer glides accepted positions on the
same street or across a connected seam. Clock jumps apply the new pose
immediately. The live feed retains its existing update path.

Desktop Chrome on Low measured 360 frames per camera and time with the
R89 overlay, road pin `c6285d53`, and refreshed downtown, R16 and S1
bakes. The timetable sampled about four times per second in each row.
Snap calls are totals over each row. The combined time includes
timetable evaluation, the view filter and the bus layer update.

| Camera | Atlanta time | Drawn buses | Snap calls | Bus layer mean ms/frame | Combined mean ms/frame | Combined p95 ms/frame |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Lindbergh | 08:00 | 2 | 48 | 0.015 | 0.036 | 0.300 |
| Lindbergh | 17:00 | 3 | 72 | 0.025 | 0.055 | 0.400 |
| Midtown | 08:00 | 0 | 0 | 0.002 | 0.030 | 0.300 |
| Midtown | 17:00 | 0 | 0 | 0.004 | 0.033 | 0.300 |

## R90 integration and apron review

Merged R90 main `9e22357b3`. The joined Low way had 470 triangles free
against a required 486 before the apron revision. Simplifying the bus
tread from sixteen quads to seven recovered 18 triangles. Both R16
orders now leave 488 triangles. The R90 pack geometry and ceilings are
intact. The strip-off scan checked 54 outputs and found zero leaks.

Live buses previously used the same low street surface as timetable
buses. The Bay E live fixture sat 4.23 m below the apron and the old
Morosgo ground fell roughly 6.6 m below the portal cover. Both now use
the drawn surface. The table reports signed tyre-bottom clearance
against the pavement sampler in a live replay on the R89 overlay
`c6285d53`. Negative numbers are slight intersections. The visible
gap in the old stills came from the projected shadow, with wheel
clearance only a few centimetres. The City bus adds a small contact
shade under its chassis in the same mesh, and uses fewer tyre segments
to cover its triangle cost.

| Location | Clearance range | Low-angle evidence |
| --- | ---: | --- |
| Bay D | −0.007 to +0.006 m | [High](../log/bus-timetable-1152/live-d.webp) |
| Bay E | −0.007 to +0.006 m | [Low](../log/bus-timetable-1152/live-e-low.webp) · [High](../log/bus-timetable-1152/live-e-high.webp) |
| Bay F | −0.007 to +0.006 m | [High](../log/bus-timetable-1152/live-f.webp) |
| Morosgo, over the cover | −0.004 to +0.005 m | [High](../log/bus-timetable-1152/morosgo-west.webp) |
| Morosgo, east approach | −0.049 to −0.023 m | [High](../log/bus-timetable-1152/morosgo-east.webp) |

The [revised Follow replay](../log/bus-timetable-1152/follow-revised.mp4)
shows the same Route 15 bus visible in all 72 frames as it travels from
the loop over the portal onto Morosgo. The graded paving meets the cover
with measured changes below 0.001 m per 0.02 m sample across the central
crossing. The terrain transition east of the cover has a residual change
of up to 0.029 m per sample. The road uses the shared asphalt palette.
The west taper and east shoulder needed a second pass. The section below records it.
See [night](../log/bus-timetable-1152/night.webp),
[rain](../log/bus-timetable-1152/rain.webp) and
[winter snow](../log/bus-timetable-1152/winter.webp).

The A16 run of the four-hertz code at `e6b7eedee` used the R89 overlay.
Lindbergh at 17:00 recorded 89.6 and 89.5 FPS in the two candidate
runs against 89.3 FPS on R89. No long tasks or hidden frames appeared
in the four pairs and two candidate repeats.

## Shadow receiver and Morosgo tie-ins

Merged R90 main `603adec80`. Probes on the R90 release overlay traced
down from each tyre and away from the sun from the bus roof. The first
shadow-receiving triangle in each case was the drawn asphalt ribbon in
the North Line mesh. The apron or lower terrain was behind it.

| Live replay location | Ribbon height at tyre contacts (m) | Ribbon height on roof-to-shadow ray (m) | Lower receiver on that ray (m) |
| --- | ---: | ---: | ---: |
| D | −57.649 to −57.635 | −57.635 | −57.773 |
| E | −57.594 to −57.580 | −57.580 | −57.622 |
| F | −57.547 to −57.533 | −57.533 | −89.800 |

Reducing the directional shadow bias from −0.0016 to −0.0002 and the
normal offset from 1.2 m to 0.06 m brings the cast shadow up to the tyre
contact in close Lindbergh views. The adjustment fades with camera
target distance and orbit. It changes the existing shadow uniforms.
The linked live views above show the new contact for each bay.

The Morosgo ribbon now follows the mapped bend on the west approach and
meets the street crossfall at both ends. It uses the adjacent street's
asphalt palette in the existing scene lighting. One additional paving
quad brings joined Low headroom to 486 triangles in either R16 order,
matching the requirement. The R90 pack and ceilings are intact.
See the [daytime crossing](../log/bus-timetable-1152/follow-revised.mp4)
and the [night approach](../log/bus-timetable-1152/night.webp).

## East approach replay and connector edge

Morosgo runs beside the tower. The modeled Route 23 replay snaps the
fixture at `2087, -7756` to the eastbound lane of the mapped Morosgo
centreline, using the usual right-of-travel lane offset. The drawn pose
is `2086.85, -7755.20` at a street height of `−57.51 m`. The tower
stood between the previous camera and the front of the bus. The
[replacement low-angle view](../log/bus-timetable-1152/morosgo-east.webp)
uses bearing 145° and the same bus fix, with the whole bus visible
beside the tower. Street alignment also matches the existing-conditions
plan. [MARTA Lindbergh Center Phase II TOD Master Plan, Figure 5-1](https://itsmarta.com/uploadedFiles/More/Transit_Oriented_Development/P38602%20Lindbergh%20Center%20Station%20-%20Phase%20II%20TOD%20Master%20Plan.pdf#page=49)

At Bay E the raised connector now ends at the first mapped bend. Its
narrower end grades into the painted road at the local crossfall.
[Updated High Bay E still](../log/bus-timetable-1152/live-e-high.webp)

## Scheduled paths and axle pitch

The earlier Route 23 connector picture used a synthetic live fix. In
the release pack, eight shapes for routes 5, 7, 15 and 39 use the outside
station loop. The synthetic fixture used the internal service shortcut.
The schedule now follows the single painted lane on the loop, and
Morosgo snaps continue along the painted road to Piedmont.

The north approach formerly rose from around −59.4 m to the apron
near −57.9 m at the first tread edge. The road mesh now grades up
before that edge. The worst old unpitched survey error there was
1.482 m. The scheduled Route 7 replay at the north turn now has a
maximum tyre error of 48 mm on both tiers. R90 does not index a bus run
at that turn. Its nearest eligible archived road is over 200 m away,
outside the 25 m snap radius.

City samples the same snapped road at the front and rear axle at 4 Hz
for live and timetable buses. It glides the sampled height and pitch,
and keeps the body level when the axle heights disagree across a
deck edge. There is no roll. The geometry count and shader paths are
unchanged. Median desktop pitch sampling cost was 0.000575 ms per
bus per sample. Representative graded points on Peachtree Road NE
and Piedmont Road NE measured 1.0 and 19.5 mm maximum tyre error.

The eight-shape audit still finds 54 mm near the northwest bend
at about `1990.5,-7690.4` over 3.0 m and 170 mm at the next turn
around `1998.1,-7678.7` over 3.8 m. The first point straddles road
crossfall. At the second, the rear wheel leaves the sharply curved
painted lane. On Piedmont north of Morosgo, two 6–7 m sample intervals
reached 67 mm at the road crossfall. The atlas check also flagged
potential body overhang at the northwest radius and north apron entry.
These locations remain for visual review.

| View | Low | High |
| --- | --- | --- |
| Bay E through lane, Route 5 day | [Low](../log/bus-timetable-1152/scheduled-join-low-day.webp) | [High](../log/bus-timetable-1152/scheduled-join-high-day.webp) |
| Bay E through lane, Route 15 night | [Low](../log/bus-timetable-1152/scheduled-join-low-night.webp) | [High](../log/bus-timetable-1152/scheduled-join-high-night.webp) |
| North turn, Route 7 day | [Low](../log/bus-timetable-1152/scheduled-north-low-day.webp) | [High](../log/bus-timetable-1152/scheduled-north-high-day.webp) |

All six stills use the R91 release overlay and a camera-test build.
The four Bay E photos show the scheduled outside lane beside the
connector, with less than 1 mm of tyre error in the sampled poses.

### Final review fixes

Scheduled buses refresh their road plane after 150 mm of axle travel
or 250 ms, whichever comes first. At a graded bridge end, the pitch
uses the span available on the deck. A selected or followed bus keeps
its last valid pose when a snap fails, while its card uses the current
scheduled report. The grade-break regression fails against the old
code at both 1× and 30×, and passes with the fix.

The repeated eight-shape audit sampled 2,891 poses. The three
clearance exceptions described above are accepted. The mapped internal
station connector accepts a live fix within 3 m only. MARTA use of
that connector is unverified. The scheduled trips audited here use
the outer loop.
