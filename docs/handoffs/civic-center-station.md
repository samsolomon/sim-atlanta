# Civic Center station · release 51 · 2026-12-14

The civic-center-heights worker owns this follow-up to #981. Coordinator review
and merge approval come next. Release needs the normal `pnpm data:bake`, web
rebuild and redeploy. No source data, IDs, timetable, rolling stock or rail
grades change here.

## References and estimates

The [freeway view](https://commons.wikimedia.org/wiki/File:MARTACivicCenterStation.JPG)
shows a projecting concrete belt between two recessed ribbons, thick end walls,
a shallow barrel skylight and square supports. The [entrance from below](https://s3-media0.fl.yelpcdn.com/bphoto/-Y2tR-NW6HQXInCYnb9OYQ/l.jpg)
shows the ribbed soffit, repeated lamps and the opposite frontage. The
[street at night](https://s3-media0.fl.yelpcdn.com/bphoto/G5n72xqITKWFKS7yUjMYWg/l.jpg)
shows cool white light under the entrance fascia and triangular framing against
the sky. Platform lighting, lamp spacing and intensity are estimated. No
freeway-side night photograph was available. The model omits operator logos.

USGS 3DEP GA_Statewide_B2_2018 roof returns cluster around 312 m NAVD88.
The staggered 100 m west and 92 m east halls, 7.1 m vault widths, mullions,
stair enclosures, 302.54 m platform tops, girders and nine 1.6 m square shafts
are estimates. The [estimated 301 m track bed and tunnel ramps](../data-model.md#physical-track-in-streamed-rows)
are unchanged. The structure uses the shared transport batch and library
palette. Night strips use the existing double-sided Lambert program.

## Matched views

Geometry at `05bb4e79c9a97b4793be66d78cfdb691b5b6e377`. Use
`/?view=city&dev&mindist=20&clean&q=high&speed=0&t=2026-12-14T14:02:00-05:00&cam=407,-1422,68,56,657`.
Before is the [#981](https://github.com/samsolomon/sim-atlanta/pull/981)
result on main b5d697833. The same timetable puts southbound Red on the
near track at 14:02 and southbound Gold there at 22:04.

| City | Day | Night |
|---|---|---|
| High | [Before](../log/civic-center/afterhigh14.jpg) · [After](../log/civic-center-station/afterhigh14.jpg) | [Before](../log/civic-center/afterhigh22.jpg) · [After](../log/civic-center-station/afterhigh22.jpg) |
| Low | [Before](../log/civic-center/afterlow14.jpg) · [After](../log/civic-center-station/afterlow14.jpg) | [Before](../log/civic-center/afterlow22.jpg) · [After](../log/civic-center-station/afterlow22.jpg) |
| Through the west windows | [Red](../log/civic-center-station/bands14.jpg) | [Gold](../log/civic-center-station/bands22.jpg) |
| West platform | [Red](../log/civic-center-station/platform14.jpg) | [Gold](../log/civic-center-station/platform22.jpg) |
| West Peachtree | [Day](../log/civic-center-station/street14.jpg) | [Night](../log/civic-center-station/street22.jpg) |
| Portal looking north | [Day](../log/civic-center-station/north14.jpg) | [Night](../log/civic-center-station/north22.jpg) |
| Portal looking south | [Day](../log/civic-center-station/south14.jpg) | [Night](../log/civic-center-station/south22.jpg) |

From Sam’s camera the upper floor hides the train. For the window view
the review camera is at (324, 305, −1400) looking toward (380, 304.4, −1400),
in x, NAVD88 metres and z. The close-ups move the dev camera independently
of the ground-following orbit. [Girders and median shafts](../log/civic-center-station/girder14.jpg)
are visible from the freeway.

## Verification

The old automatic parapets stood on the traffic side of the curb. Removing
them alone left an extra 262 m of open bridge edge in road lint. The estimated
45 cm protective wall sits on the walk, 12 cm behind the curb. The test now
rays both the station and the drawn bridge on each side. It checks the road,
15 cm curb, wall and clear walk at four-metre intervals. The nine shafts are
checked against the Connector lane index. Captures waited for six car meshes
and stable tree counts (74,321 High and 29,156 Low).

The final bake, release tests (2,507 web tests passed, two skipped), type
check, web build and road lint passed. Timed `pnpm test:perf` on 86771b7ac
held High visit at 98/100 programs and High board at 94. The April and July
High boards stayed at 93. High night-board calls went from 490 to 491/495
against the #981 run. Neither sweep compiled a shader after ready. The full
command failed on the known main failures `low-east-walk-april` and
`low-east-walk-july`. On the tested base, after #968 those checks
still expected east-s2 to unmount even though two east rows remain. #995
has since corrected that expectation on main. No budgets or streaming code
changed on this branch.

The frozen 439abf84 crossing checker stopped on both tiers at Capitol Gateway.
Its street deck was replaced by a lid. The updated daaa6bbd checker passed
all three sites on High and Low with `--expect repaired`. The local exporter
kept Street and Peachtree labels, restored the two rounded road and marking
colors and reapplied the Low camera after mounting to get near terrain at
17th Street. No checker, threshold or exported geometry was edited.
