# Atlanta Botanical Garden

Owner: botanical-garden worker. Integration and merge decision: Studio coordinator.
Model commit `0ba8b89bf`. [Cameras, evidence, sources and scope](../landmarks/atlanta-botanical-garden.md).

Isolating way 185621177 in City’s flat World building pass, including indexed buffers and rooftop equipment,
Low went from 394 to 1,538 triangles and 25,542 to 106,962 geometry bytes. High went from 598 to 3,858
triangles and 35,478 to 267,042 bytes. The ground markings reuse the row canvas. No texture or shader added.
The R54 data copy needs `pnpm data:bake` and the web build refreshed. No feed or worker changes.

## R56 follow-up

The model merged in #1046. Follow-up code `5a300d4bf` uses the existing ground alpha channel
for seasonal beds. The card looks up 10 polygons before falling back to neighbourhoods.
The outline extract is 3,463 bytes (about 1.2 KiB gzipped), with no new request, texture,
geometry or shader program. Refresh `pnpm data:bake` and the web build. Check the PR's
performance result and CI before coordinator integration.

Matched City High views at 1440 × 900, June 18, 2026 at 2 pm EDT except for snow.
Use `/?view=city&clean&q=high&speed=0&t=2026-06-18T14:00:00-04:00&cam=` plus the camera below.

| Before and after | Camera |
| --- | --- |
| [June beds and Garden card](../log/ui/botanical-garden/r56-june.jpg), [320 px width](../log/ui/botanical-garden/r56-mobile.jpg) | `1618,-3924,-22,34,180` |
| [December snow](../log/ui/botanical-garden/r56-snow.jpg) | `/?view=city&clean&q=high&speed=0&t=2026-12-14T14:00:00-05:00&weather=snow&cam=1618,-3924,-22,34,180` |
| [Piedmont Park](../log/ui/botanical-garden/r56-park.jpg) | `1680,-3550,-30,48,300` |
| [Midtown control](../log/ui/botanical-garden/r56-outside.jpg) | `450,-3050,-30,48,300` |
| [Clear December, both tiers](../log/ui/botanical-garden/r56-clear.jpg) | Same snow camera with `weather=clear`, `q=high` and `q=low` |
| [Ansley turf and bunkers](../log/ui/botanical-garden/r56-golf.jpg) | December 14 at 2 pm EST, `cam=1230,-5624,0,26,190` with `weather=clear` and `weather=snow` |

The after views are from `b49c9e730`, including main `90948a17b` and both review fixes.
The one-texel border catches the last petals on Low. Restricting flower decoding to
the bed area leaves overlapping golf turf green and the bunkers sand-coloured.
The R56 release tree owns the final full performance check.
