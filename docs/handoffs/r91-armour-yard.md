# R91 · Armour Yard fan, Low strip first-frame priming

Live 1 January 2027 at 06:03 Atlanta time. The release coordinator reported
1,044 matching public assets, 23 live trains, 122 live buses, 60 fps and no
exceptions. Worker `23784967-b8eb-4725-8c42-990e4d81bc8c`, rollback R90
`8370756a-ccdb-45a3-b933-65bc86b0cfed`.

**Candidate verified.** Source `321d3b9642b746ca0d06c28e264def13a90a4228`
(tree `8f665f1ade1955e4cb77b3c530f999207f60da34`, main CI green). Two marked
production builds matched across 1,046 files. Manifest SHA-256
`10da3b56926dd8e38fc48a88ddb14f12bc29b4a5beeaae1b6de870d552cce945`. The worker
bundle is byte-identical to R90's. Road pin (`strip.hash`)
`8b9ecacd0e51e21d1abb6986967142c9f3bfd490828854c7277b16766223a074` and
timetable `60cc648f` are unchanged from R90, so `pipeline/feeds.json` needs no
change. Only the two downtown transport bakes changed under data.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| [#1603](https://github.com/samsolomon/sim-atlanta/pull/1603) | `603adec80` | Low strip startup primes the schedule and offscreen passes before drawing, then builds hidden train cars on the next frame. |
| [#1612](https://github.com/samsolomon/sim-atlanta/pull/1612) | `321d3b964` | Armour Yard connects all seven shop bays through the full west-end OSM ways, with a north connection over two bridges, tails lowered to the surveyed pad, lighting matched for the two-car shunt, and eight six-car sets beside the moving pair. Follow centres on the middle pair. |

[#1606](https://github.com/samsolomon/sim-atlanta/pull/1606) (High road release
plan), [#1610](https://github.com/samsolomon/sim-atlanta/pull/1610) (R90 notes)
and [#1613](https://github.com/samsolomon/sim-atlanta/pull/1613) (Phipps and
Lenox tunnel study) are documents or study code only. A production module audit
of 934 module IDs and 52 emitted JavaScript files found none of the six study
files in the bundle.

## Armour Yard limits at release

| Measure | Low West | High West |
|---|---|---|
| Triangles | 1,494,853 of 1.5 M | 2,533,973 of 5.5 M |
| Draws | 214 of 220 | 218 of 220 |
| Programs | 83 of 83 | 98 of 98 |
| Strip memory | 102,520,165 B, 240,283 B under 98 MiB | 201,050,468 B of 208 MiB |

High boot mesh is 60,196 vertices, 5,339 under the 65,535 limit. The two north
paths cost 550 triangles and 66,576 B per tier. Low has 5,147 triangles spare at
West, so further Low yard work has almost no room.

## A16 Low rows

Frozen production preview of the release candidate on the A16, cold tabs, cache
disabled, 384 × 692 CSS px. The preview has no rail or weather API, so its 404s
are expected.

| Row | Result |
|---|---|
| West return | From z −6900 to −6400, R16 mounted in 22.33 s with no refusals. 102,520,165 of 102,760,448 B and 83 programs. 2,182 frames at 63.2 fps, 145 ms maximum gap. |
| Yard cards and Follow | The parked six-car set reads "Parked in the yard", "Example yard activity" and "6 CQ400 cars", the moving set "Shunting in the yard" and "2 CQ400 cars", each with three Illustrative chips. Both stay open after Follow with Stop following, and return to Follow on release. |
| #1603 at paper fade | Scheduled MARTA trip `3-49800-20270104` is drawn from the first colour frame through the paper fade, with a fully daylit car inside the viewport. The train is faint but present in the fade frame. |

## Still open

- [#1611](https://github.com/samsolomon/sim-atlanta/issues/1611) is live with
  this release.
- The loading-time work for Brookwood (#1596, #1604, #1605) and the timetable
  buses ([#1580](https://github.com/samsolomon/sim-atlanta/pull/1580)) are not in
  R91. Their phone rows follow.
- The Atlanta Terminal freight line is [#1614](https://github.com/samsolomon/sim-atlanta/issues/1614).
- The July east walk that never loads S2 and S3 is
  [#1608](https://github.com/samsolomon/sim-atlanta/issues/1608).
