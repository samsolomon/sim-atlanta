# Garden Lights decor for R70

Owner: Garden Decor worker. Integration and merge decision: Studio lead.
Refs #1205. The dispatch base is `8e39bbcd5`.

The Great Lawn's Orchestral Orbs use 20 spheres and ten cones, grounded
within the lawn polygon ahead of the Conservatory. Both shapes have high
confidence at the lawn level. Exact fixture positions, scale and colours are
illustrative. [Photo evidence and dimensions](../landmarks/atlanta-botanical-garden.md#orchestral-orbs-on-the-great-lawn)

| Form | High vertices each | Low vertices each | High total | Low total |
| --- | ---: | ---: | ---: | ---: |
| 20 spheres | 192 | 60 | 3,840 | 1,200 |
| 10 cones | 72 | 45 | 720 | 450 |
| All | | | 4,560 | 1,650 |

Packed attributes add 104,880 bytes on High and 37,950 bytes on Low. The
board uses one deferred draw with its existing facade material. The
display keeps the November 27–January 10 calendar and uses dark glass by day.
Run `pnpm data:bake` and rebuild `web/dist` for the new site fingerprint.

| Matched view | Tier | Camera |
| --- | --- | --- |
| [Orbs and cones at night](../log/garden-lights-decor/close.jpg) | High | `1590,-3927,-70,64,75` |
| [Great Lawn night](../log/garden-lights-decor/orbit.jpg) | High | `1590,-3927,-116,55,150` |
| [Great Lawn and Formal Garden night](../log/garden-lights-decor/formal.jpg) | High | `1628,-3965,-65,39,350` |
| [Great Lawn and Formal Garden daylight](../log/garden-lights-decor/day.jpg) | High | `1628,-3965,-65,39,350` |
| [Sam's Canopy Walk camera](../log/garden-lights-decor/sam.jpg) | High | `1752,-4168,65,46,150` |
| [Great Lawn night](../log/garden-lights-decor/low.jpg) | Low | `1590,-3927,-116,55,150` |

The matched views use December 24, 2026, at 10 p.m. EST for night or 2 p.m.
EST for daylight, with the clock paused. The close view uses the development
orbit override. The 350 m pairs have the same native-resolution crop on both
sides to remove the interface effects.

Sam's camera drew 2,604 curtain triangles on both builds. All 1,296,000 raw
pixels matched with post-processing disabled. The first review judged
`54bfbf9de` MERGEABLE and raised a visual verification step. The matched
150 m and 350 m frames show the fixtures on the lawn, both glowing at night
and dark by day.
