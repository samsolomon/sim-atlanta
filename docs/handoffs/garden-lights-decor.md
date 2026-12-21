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
