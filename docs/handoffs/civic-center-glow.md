# Civic Center windows · after release 51

The civic-center-heights worker owns this follow-up to #997. Coordinator review
and merge approval come next. Use the normal `pnpm data:bake`, web rebuild and
redeploy. No source data, feeds, IDs, timetable or road changes.

## What the light represents

The [street photograph](https://s3-media0.fl.yelpcdn.com/bphoto/G5n72xqITKWFKS7yUjMYWg/l.jpg)
shows cool white lamps. The warm light on the hall glass, concourse and
platform floors is **estimated**. No freeway-side night photograph was
available. The adjacent garages gave us a brightness reference. The
[daytime reference and dimensions](civic-center-station.md#references-and-estimates)
still apply. The straight concrete band now carries the vertical joints along
its face. The sloping floor behind it no longer shares the road's depth bias.

## Matched views

Before is main 58f47b640. Use
`/?view=city&clean&speed=0&dev&mindist=20&q=high&t=2026-12-14T22:04:00-05:00&cam=407,-1422,68,56,657`.
The west window view uses the same camera as `bands14.jpg` in #997, from
(324, 305, −1400) toward (380, 304.4, −1400) in x, NAVD88 metres and z.
The 150 m view uses `380,-1395,68,72,150` and the garage comparison uses
`363,-1442,58,63,400`. The low angle shows the cars through the lower
windows. From the wide camera the upper storey hides them.

| Camera | 14:02 Red | 22:04 Gold |
|---|---|---|
| 407, −1422 · High | [Before](../log/civic-center-glow/beforehigh14.jpg) · [After](../log/civic-center-glow/afterhigh14.jpg) | [Before](../log/civic-center-glow/beforehigh22.jpg) · [After](../log/civic-center-glow/afterhigh22.jpg) |
| 407, −1422 · Low | [Before](../log/civic-center-glow/beforelow14.jpg) · [After](../log/civic-center-glow/afterlow14.jpg) | [Before](../log/civic-center-glow/beforelow22.jpg) · [After](../log/civic-center-glow/afterlow22.jpg) |
| West windows · High | [Before](../log/civic-center-glow/beforehigh14-bands.jpg) · [After](../log/civic-center-glow/afterhigh14-bands.jpg) | [Before](../log/civic-center-glow/beforehigh22-bands.jpg) · [After](../log/civic-center-glow/afterhigh22-bands.jpg) |
| West windows · Low | [Before](../log/civic-center-glow/beforelow14-bands.jpg) · [After](../log/civic-center-glow/afterlow14-bands.jpg) | [Before](../log/civic-center-glow/beforelow22-bands.jpg) · [After](../log/civic-center-glow/afterlow22-bands.jpg) |
| 150 m · High | [Before](../log/civic-center-glow/beforehigh14-150.jpg) · [After](../log/civic-center-glow/afterhigh14-150.jpg) | [Before](../log/civic-center-glow/beforehigh22-150.jpg) · [After](../log/civic-center-glow/afterhigh22-150.jpg) |
| 150 m · Low | [Before](../log/civic-center-glow/beforelow14-150.jpg) · [After](../log/civic-center-glow/afterlow14-150.jpg) | [Before](../log/civic-center-glow/beforelow22-150.jpg) · [After](../log/civic-center-glow/afterlow22-150.jpg) |
| Garage comparison · High | — | [Before](../log/civic-center-glow/beforehigh22-garage.jpg) · [After](../log/civic-center-glow/afterhigh22-garage.jpg) |
| Garage comparison · Low | — | [Before](../log/civic-center-glow/beforelow22-garage.jpg) · [After](../log/civic-center-glow/afterlow22-garage.jpg) |

## Checks

The matched captures waited for all six cars and steady tree counts on both
tiers. The 150 m and close views were inspected at native resolution. The five
station tests include rays through the hall floors, open train windows and
all 23 joints. Each joint sits 4 cm into the wall and projects 4 cm. The data
bake, type check, web build, release tests (2,521 web tests passed and two
skipped) and road lint passed. The station stays with the elevated structure
and shares the four building clip planes for the existing facade program.

The stills and lint are from 1c0d55a38. A timed High visit then caught an
extra program. Row prewarm compiled the facade without clipping before
mounting it with four planes. Commit 7cf3ade94 makes both paths use the
same objects. The two Grok rounds preceded that prewarm correction. The
second review passed. Release tests and the web build passed again.

The full timed run on 7cf3ade94 used the street fallback because the change
to city.ts invalidated the bake fingerprint. High visit held at 98/100,
High board at 94, High night board at 491/495 draws and both sweeps compiled
zero programs after ready (High 97 and Low 81). The only failures were the
Low April and July east walk heap peaks of 368 and 366 MB against 355 MB.
A separate main run in the R16 investigation also failed at 366 and 367 MB.
No budget changed.

A fresh bake, rebuild and timed check of the same five entries confirmed
98 High visit programs, 94 board programs, 491 night draws and no late
compiles. Both seasonal Low heap peaks measured 367 MB and failed.
