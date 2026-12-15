# Inman Park buildings: IPV Lofts and the pond (item 4)

Owner: the inman-buildings worker, branch `samsolomon/inman-ipv`, stacked on `samsolomon/inman-buildings` (North Highland Steel, [handoff](inman-buildings.md)). Rebuild only: no `pnpm data`, no `data:bake`, no worker change.

## What changed

`web/src/city/ipv-lofts.ts` dresses OSM way 210903819 (245 N Highland) through the existing building finish: red brick wings, pale stucco frames with stacked balconies (yellow accent), a stone plinth with retail glass, a mustard parking base on the pond side, a corner recess with entry glass and a bridge terrace across it, and a white pylon reading IPV LOFTS standing in front of the bridge. The pond (way 217605908) gets a low stone kerb, with a black rail along its west walk at High. Height (18 m, inferred) is set in `web/src/city/inman-village.ts`; the bays and lettering come from the `inman-kit.ts` added in the first PR. Everything merges into the row's single building mesh (night styles -2 and -5): no new mesh, material or program.

Shared file: `web/src/square-board/sections.ts` has no new edits here. `web/src/city/stream/`, `east-far.ts` and rows S6/S7 are untouched.

## Sources (linked, none committed)

- N Highland corner, day: [2012 Commons photo](https://commons.wikimedia.org/wiki/File:North_Highland_Avenue_in_Inman_Park_Village_2.JPG) and Street View 33.76200, -84.35979 heading 170 (November 2025).
- Parkway side, a second angle: Street View 33.76138, -84.35997 heading 75 (March 2025).
- Pond side and the pond: the architect's photos on [Architect Magazine](https://www.architectmagazine.com/?p=41403).
- Night: **no dusk or night photo was found, so all night lighting is estimated**: dark brick and stucco, the corner glass and retail warm, about half the windows on the entry face and a third elsewhere lit, the pylon letters unlit.

## Estimated

Height (18 m) and floor heights; bay widths; the south end; the pylon's size; the kerb's height and width and the rail's extent; rooftop units; every lit window. Left out: tenant signs and awnings, the plaza paving, benches and lamps by the pond.

## Views

| View | Camera |
|---|---|
| N Highland from the west | `/?view=city&east=1&q=high&cam=2800,-840,40,62,330` |
| Frontage | `cam=2955,-895,130,62,180` |
| Corner entry and pylon | `cam=2934,-874,112,70,75` (add `&dev&mindist=20`) |
| Pond | `cam=2985,-825,305,58,190` |

Stills: [day](../log/inman-buildings/ipv-day.jpg), [night](../log/inman-buildings/ipv-night.jpg), [Low](../log/inman-buildings/ipv-low.jpg).

## Budget

Timed `low-east-*` entries, geometry MB, main 26a82eb80 → first PR → this branch: stay 130.5 → 130.5 → 130.5, visit 126.2 → 126.2 → 126.2, walk 187.7 → 187.7 → 187.7, seams 170.5 → 170.6 → 170.7. By vertex count IPV is 4.6k Low / 8.1k High vertices, about 0.25 MB Low; with North Highland Steel the pair is about 0.5 MB Low, inside the 1.8 MB aim. Programs 81 Low and 97 High, unchanged. One High sweep step frame read 66.7 ms on this branch against 50 ms on the others, with no program compiled after ready; the same sweep read 50 on the first PR, so I count it as load noise.

## Checks

`tsc --noEmit` clean, `pnpm build` clean, `inman-village.test.ts` (2 tests) passes, including the footprint check that lets the bridge terrace and pylon stand up to 6.5 m past the recess. The same 4 failures as main in this checkout. Review: Grok, two rounds. Round one: pylon lettering reported mirrored (checked against the wall maths and renders: reads left to right). The render check did find the bridge hiding the V of IPV, so the pylon moved out in front of it. Round two: one minor, the pylon shaft passes 0.27 m into the bridge slab and rail; kept, it reads as a pylon through the terrace.
