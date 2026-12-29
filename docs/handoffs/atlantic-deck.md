# Atlantic Station deck · #1370 · 2026-12-28

The Atlantic deck builder owns integration on `samsolomon/atlantic-deck`. North prototype `b9be090d9` builds from `61dccba22`. Visitors get the off build. Set `CITY_ATLANTIC_DECK=1` for both `pnpm data:bake` and the dev server or build. Rebuild matching bakes when switching. CI's `CHECK_STRIP_OFF=1` checks the deck too.

## North and east with Lab replacements

Code `bfc681cdd`, restored in `4dafcf853`, integrates the apartment, store and cinema. The [south survey and price](atlantic-deck-south.md) cover the next step. Both grades are now visible in [the Fowler view](../log/atlantic-deck/high-14-fowler.jpg). The frame, lighting and terrain add 4,326 / 5,819 triangles before the models. The [20th Street service bay](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7941481,-84.3947055&heading=180&pitch=0&fov=100) has pale roll-ups in January 2025. The store now stands over curved parking bands. The initial grade check finds intersections at the lower ramp, carried into the next pass.

## North price before extension

Raw triangle counts come from the two new meshes, the night batch and a separate Brookwood South GroundSurface carve on the pinned grid. The 20th cut runs first. The northeast column includes the incremental cost of the second cut. The shared meshes submit together when visible.

| Addition | 20th | Northeast | Combined |
| --- | ---: | ---: | ---: |
| Low lid and frame | 503 | 445 | 948 |
| Low terrain | 364 | 175 | 539 |
| High lid and frame | 1,355 | 851 | 2,206 |
| High terrain | 496 | 187 | 683 |
| Low night strips | 36 | 22 | 58 |
| High night strips | 64 | 40 | 104 |

The new mesh and terrain buffers total 100,948 bytes Low and 185,444 bytes High including lights. Visible main-pass draws should rise by two per tier and a third at night. The materials already occur in City. Confirm program reuse, submitted triangles, shell changes, draws and heap with the paired browser runs. The Low and High 0.5 m sweeps measured at least 0.05 m between the slab and terrain. The original and staged ground have SHA-256 `4f399cfaea7173aa5fcd56d2ca52f12aa8cd5afd17a65b10277fb49b5afb624d`.

Three pairs on the Christmas camera all gave the same counts. The 647 added triangles leave 4,396 under 1,528,000. Calls stayed at 77 under the 192 limit. The join rows have their own limits. These measurements compare `61dccba22` with `b9be090d9`. The subsequent off-build guard in `48c06ac87` moved the switch outside the row's try block. The scanner then reported zero leaks in 45 outputs.

| Standard row | Triangles | Calls | Programs | Geometry MiB | Post-GC heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| low-christmas-midtown | 1,522,957 → 1,523,604 | 77 → 77 | 82 → 82 | 162.8 → 162.9 | 297 → 297 |
| low-board | 1,545,997 → 1,546,887 | 351 → 353 | 81 → 81 | 118.5 → 118.5 | 286 → 286 |
| high-board-april | 6,249,063 → 6,252,008 | 438 → 440 | 94 → 94 | 213.7 → 213.8 | 352 → 353 |
| high-visit | 6,269,253 → 6,272,198 | 504 → 506 | 98 → 98 | 246.5 → 246.7 | 406 → 407 |

The first window ran 15:16–15:32 Eastern. It stopped before the candidate night and moving checks because of competing CPU use. The Low base sweep had no late compiles. The High base sweep reached the time limit.

## Height checks and references

- Both base and roof changed for the cinema parent. Its lowest grid footing was about 266.8 m. The sign and shell share the fitted 276.25 m threshold. From the planner's Georgia B2 EPT survey, the class 6 median inside a 0.55 m inset was 293.9 m on 15,820 main-roof returns and 302.4 m on 303 arch returns. Small projections without a reliable roof cluster retain mapped relative heights. [Front at dusk, page 5](https://hines-assets.s3.amazonaws.com/documents/Atlantic-Station-Leasing-Deck.pdf#page=5) shows the warm canopy and lit sign. The separate sign branch fits the supplied parent again, so the row supplies its structural base before that call.
- Both base and roof changed for the apartment shell. The survey predates construction. The [owner](https://www.amli.com/apartments/atlanta/midtown-apartments/amli-atlantic-station) reports 12 stories. The Lab study interprets this as two parking levels and ten above the 276.25 m deck, with a 4.2 m first floor, nine 3.1 m floors and a 0.9 m parapet. The resulting 309.25 m parapet is estimated. The temporary single-height shell omits the stepped terraces until the Lab integration.
- [Northeast aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%202.jpg) and [southeast aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%204.jpg) show the recessed podium, apron and brick wall. [20th, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79400,-84.39560&heading=180&pitch=0&fov=100) shows two open levels. [West transition, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79405,-84.39640&heading=180&pitch=0&fov=100) shows local closures. Keep the rising State return low.
- [17th at night](https://commons.wikimedia.org/wiki/File:Atlantic_Station_office_buildings_at_night_-_panoramio.jpg) shows bright lower bays under a darker edge and mixed office lighting. No reliable full-night 20th exposure was available. Fixture brightness, spacing, 0.78 m beams, 0.64 m columns, 1.13 m railing and parking occupancy are estimates.

## City review

Captured in City with clear weather, 28 December 2026 at 14:00 and 22:00 Eastern, speed zero, 1440 × 900. The gallery now shows the north and east edges with the two Lab replacements and the cinema. The office buildings at the bridge are temporary. For the north prototype without these models see commit `1e63b66dc`.

| Camera and reference | Low day | Low night | High day | High night |
| --- | --- | --- | --- | --- |
| [March 2025 aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%202.jpg) `-287,-4425,-138,79,700` | ![northeast low-14](../log/atlantic-deck/low-14-northeast.jpg) | ![northeast low-22](../log/atlantic-deck/low-22-northeast.jpg) | ![northeast high-14](../log/atlantic-deck/high-14-northeast.jpg) | ![northeast high-22](../log/atlantic-deck/high-22-northeast.jpg) |
| [20th, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79400,-84.39560&heading=180&pitch=0&fov=100) `-397,-4438,-175,80,620` | ![north low-14](../log/atlantic-deck/low-14-north.jpg) | ![north low-22](../log/atlantic-deck/low-22-north.jpg) | ![north high-14](../log/atlantic-deck/high-14-north.jpg) | ![north high-22](../log/atlantic-deck/high-22-north.jpg) |
| [Southeast aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%204.jpg) `-205,-4297,-84,78,820` | ![connector low-14](../log/atlantic-deck/low-14-connector.jpg) | ![connector low-22](../log/atlantic-deck/low-22-connector.jpg) | ![connector high-14](../log/atlantic-deck/high-14-connector.jpg) | ![connector high-22](../log/atlantic-deck/high-22-connector.jpg) |
| [Market, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7941356,-84.3951046&heading=198&pitch=0&fov=95) `-341,-4465,-154,82,150` | ![corner low-14](../log/atlantic-deck/low-14-corner.jpg) | ![corner low-22](../log/atlantic-deck/low-22-corner.jpg) | ![corner high-14](../log/atlantic-deck/high-14-corner.jpg) | ![corner high-22](../log/atlantic-deck/high-22-corner.jpg) |

On the earlier north prototype the ground audit recorded 255,077 samples on the new top per tier with zero penetrations. The full board still has unrelated hits. Ten focused checks and ten bake and replay tests passed, along with the web type check. The Brookwood South bake grew from 1,813 to 1,827 KiB Low and 3,860 to 3,901 KiB High. The baked triangle deltas agree with the isolated cuts.
