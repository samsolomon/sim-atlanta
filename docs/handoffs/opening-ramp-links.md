# Opening ramp links · 30 December 2026

Refs #1244, #1309. The opening-roads integrator owns the combined bake. The two
links extend the plain I-85 mesh to the painted approaches at the east stack.
Existing sharp I-85 already draws both ramps.

## Plan

- Fit the links to the observed bridge profiles and the actual packed plain
  shoulders, with a ground-sampled contact at each painted approach.
- Export a standalone per-square mesh and per-way paint-removal polygons. Check
  the two links independently of the shared bake. Audit the boundary of the
  adjoining plain I-85 packet and hand off any measured discontinuities.
- Reuse the plain I-85 batch and keep the sharp replacement atomic. Price each
  face at the Low east view after the rail and station charges.

Architect review, 30 December. Read the packed shoulders rather than fitting to
the I-85 survey centreline. The plain pack changes width independently. Strip
paint removal must have the ramp way ID because GA 13 passes underneath.

Product design review, 30 December. Keep the SB link below NB I-85 as it passes
through the interchange. Match both shoulders at the host and keep the painted
approach at the ground contact. Check near and distant High separately because
they show different I-85 meshes.

## Candidate and cost

The northbound link follows 543459736 and 38985087. The southbound link follows
38985088 and 637254521. Both meet the existing plain I-85 shoulders at the east
stack. Width (6.9 m), fascia (0.8 m), and the merge extension are inferred.
Existing lane IDs, paths, heights and host vertices are preserved. The painted
end samples ground separately for the outside and inside corners.

| Option | NB tread / fascia | SB tread / fascia | Low and distant High | Sharp High | Added resident estimate |
|---|---:|---:|---:|---:|---:|
| Full | 17 / 16 | 17 / 14 | 64 | 0 | 7,752 B |
| Compact | 9 / 6 | 8 / 6 | 29 | 0 | 4,014 B |

The additions are fixed in square 0/42/30. The estimates use 42 bytes per vertex
and 24 per triangle across the shared index and near/far lists. Reuse the host
batch for zero additional draws and programs. The compact option needs up to
10 triangles in measured offsets at the 19-triangle floor. The full option
needs 4–45. No offset has been measured or booked. The Low east peak is the existing
combined ledger peak plus 29 for compact (plus 64 for full) when 0/42/30
is in the fixed road batch. Existing I-85 dash data is preserved. The reference plain I-85
packet has zero duplicate or degenerate triangles to reclaim. Use the compact
option only after confirming the shared east budget. Both versions include
the long fascias. Fallback piers and markings are outside this prototype.

[Day](../log/opening-ramp-links/day.jpg) · [Night](../log/opening-ramp-links/night.jpg)

Matched local Chrome mesh previews use a 280 m orbit, before and after for Low
and distant High. They show baked terrain and existing highway meshes. High
includes the sharp GA 13 mesh. The previews drape the two matched Overture features and use lab lighting.
City supplies the final paint atlas and road shading. The integrated City stills, including the
High swap, remain an opening check.

Matched 150 m lab views centre on each contact, with Low and High in daylight
and at night.

- [Northbound shoulder](../log/opening-ramp-links/north-host.jpg)
- [Southbound shoulder](../log/opening-ramp-links/south-host.jpg)
- [Northbound paint](../log/opening-ramp-links/north-paint.jpg)
- [Southbound paint](../log/opening-ramp-links/south-paint.jpg)

## Integrator hooks

1. Run `ramp_links.py PLAIN WORLD OUT --compact` using the exact plain I-85
   packet and final baked ground used by the integrated strip.
2. Append the returned square 0/42/30 to the plain I-85 square before
   strip_road.py assembles indices. Use the resulting plain index count in
   both index tails and hide the whole fallback with sharp I-85. The ramp
   links and host must switch together.
3. Apply cleanByWay in the fallback road-paint pass. The two Overture
   2026-11-18.0 feature IDs are in ramp-link-paint.csv. Carry properties.id
   through tile_paving.intervals. For the reference release the cuts remove 166.59 m of the
   northbound feature and 150.56 m of the southbound feature. Trim each
   matching source line inside its
   polygons before streets composites the fallback atlas, including the
   all-roads far chart. Suppress only the indicated feature. Keep the first 5 m of the painted
   approaches and the atlas light channel. A whole-pixel bare-ground composite
   can also remove GA 13 pavement below the overhead ramps. Sharp High
   keeps its existing masks and deck.
4. Run `ramp_edge_audit.py PLAIN WORLD OUT --strip-root PIN_ROOT`. Pass the
   new plain faces to both existing ground seating passes. At the three internal seams in the
   reference pack, both roads reach both sides. Shoulders sampled 15 cm apart
   differ by up to 15.3 cm in plan and 2.7 mm in height. These are paired
   sample differences, which include the road's ordinary horizontal sweep.
   The east tread reaches x 3500 on both carriageways and quantizes up to
   2.5 cm past the clip. Both need the City's clip plane. The bands at
   z -6500 share 93.07 m of visible tread in the plain packet. Against the
   sharp Midtown section, plain SB way 38982156 falls 2.34 m short at the
   west shoulder and NB way 369529892 falls 0.15 m short at its outer edge.
   Centre tread differs by 1.0 cm and 1.6 cm, respectively. The plain I-85
   owner has the finding. Compare against installed Midtown/S1 meshes
   before closing the south edge row. The GA 400 north clip at z -11300
   has two 14.2 m main sections and a 4.95 m ramp section.
5. Inspect Low and High in City in daylight and at night at
   `/?view=city&clean&cam=3150,-7650,168,42,280`, then from beyond the
   High swap. Include moving views at the Midtown join and the x 3500 clip,
   including the paint-only approaches. Keep the other edge rows from the
   opening-roads handoff pending the combined bake.

## Checked on the reference plain pack and bake 2b ground

Five Python tests pass using the plain packet from d4fbf1131. They check both
approach profiles, the quantized host weld, unchanged host vertices, mask IDs,
triangle counts and the edge samples. Compact's worst of 6,896 half-metre tread
probes is 0.009 m ground above asphalt. The full version has 0.150 m at
(3085.25, -7645.225) on the southbound approach. A selected full version needs
a local ground correction there. On the original bake 2b coarse mesh, the
compact version has up to 0.238 m of ground over tread near
(3032.925, -7601.325), within 4.1 m of the northbound paint contact. Beyond 10 m
from either paint contact the coarse samples all clear the compact tread.
Rerun against final seated ground before accepting either option. The other
ground result covers the detailed terrain grid. Against the reference
High GA 13 pack from 1f8325d22, compact has 7.84 m minimum tread-to-tread
clearance across overlapping triangles, before the 0.8 m nominal fascia.

The refined 29-triangle compact option moved the NB stations and shortened
its terminal extension after these lab captures. All sampled bridge lane
centres lie within one packet step (2.5 cm) of the joined plan surface. The
largest NB ramp tread difference from the existing lane is 0.253 m, down from
0.524 m in the first compact version. Both lane chains still stop at their
merge in the current lane table.

Next owner is the road integrator. Keep the draft open until City proves the
paint handoff, final edge continuity and compact budget.

## Combined City preview

Pin bc54a677, road integration head b45a67146. This preview includes the
refined 29-triangle compact version and the corrected south shoulders.

- [City Low, four contacts by day and night](../log/opening-ramp-links/city-low.jpg)
- [City High, four contacts by day and night](../log/opening-ramp-links/city-high.jpg)
- [Low paint contact projections](../log/opening-ramp-links/city-paint-contact.jpg)
- [Distant High fallback from the east join](../log/opening-ramp-links/city-high-distant.jpg)

The projection views show the apparent square ends are the change from soft
ground paint to sharp pavement. The centre of each painted strip continues into the
mesh at both contacts. The diffuse roadside texture stays visible at the
join, but the sharp surface has a harder edge.

The four camera targets are at (3186, -7671), (3222, -7688), (3034, -7598)
and (3078, -7637). All use the public 150 m orbit. The first two use bearing
172 and tilt 53. The painted approaches use bearing 120 and tilt 54.
The High stills have sharp I-85 coverage and the Low stills use the compact
fallback. The distant High pair uses (2590, -6850), bearing 36, tilt 64
and a 1,950 m orbit. The preview confirms square 0/42/30 uses plain I-85
there. The original lab sheets provide the matched before views.

| Settled contact samples | Triangles | Draws | Resident bytes | Renderer programs |
|---|---:|---:|---:|---:|
| Low | 772,569 | 104 | 66,132,276 | 65 |
| High | 1,298,588 | 166 | 121,263,432 | 96 |
| Distant High | 1,173,202 | 154 | 113,753,536 | 68 |

The local contact samples are distinct from the release East Walk. At the
integration owner's Low east peak, the combined roads reach 1,500,141
triangles before camera paint and 1,499,613 with its 528-triangle saving,
against a ceiling of 1,500,000. Both figures
include the 29 from these links. All existing plain I-85 dash data remains
in the source packet. The release owner decides the reserve use.

The revised plain south seam covers both sharp shoulder intervals. Its two
centre tread steps are 1.76 and 1.53 cm. The 6,896 compact probes on the final
coarse terrain find at least 75 mm of clearance. Both measurements are from
the fixed pack. The City recheck of the moving south and east clip crossings
remains with the road integrator.
