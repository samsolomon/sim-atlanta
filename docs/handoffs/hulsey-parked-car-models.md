# Hulsey’s parked autoracks

The Models view calls the enclosed bi-level autorack `freightAutorack`. The lab and Hulsey’s High tier already called `freightGeometry('autorack')`. On Low, the parked string substituted four boxes for each car. Low now calls the lab’s reduced autorack. It has two trucks, eight wheels, a through sill and couplers, slab sides, an arched roof and gabled end doors. High adds 23 vertical ribs per side, screened bands and door seams. Neither tier carries an operator mark. [Models view](https://atlanta.solomon.io/?view=models&model=freightAutorack) · [Model Lab still](../log/hulsey-autoracks/models.jpg) · [Lab entry](../../web/src/models/main.ts) · [Car body](../../web/src/vignette/autorack.ts) · [Wheels and running gear](../../web/src/vignette/freight-stock.ts)

The only runtime function changed is `carTemplate` in `web/src/city/yard-kit.ts`. It returns the reduced lab geometry with indexed vertices and compacted colours and normals. The existing parked batch still instances one template across 37 cars on `osm:way:9260640`. The fixture, instance transforms and `parkedCars` retain the same code. PR #928 owns railhead seating independently. The regression test compares each position in triangle order against the corresponding lab tier.

| Yard inventory | Main | Revised |
|---|---:|---:|
| Cars and car draws per tier | 37 in one draw | 37 in one draw |
| High triangles per car | 1,094 | 1,094 |
| Low triangles per car | 48 | 446 |
| Complete High yard | 50,306 triangles | 50,306 triangles |
| Complete Low yard | 4,080 triangles | 18,806 triangles |
| Low car and container GPU buffers, including indices and instance data | 25,920 bytes | 44,184 bytes |

The camera looks along the curved string from 78 m at `cam=2355,206,58,77,78` with `dev&mindist=60`. The wide High comparison uses Sam’s `cam=2554,116,-71,67,928`. Both cameras use `east=1&speed=0` on 20 November 2026 at 14:00 and 22:00 Eastern. [Close daylight](../log/hulsey-autoracks/close-day.jpg) · [Close night](../log/hulsey-autoracks/close-night.jpg) · [Sam’s camera](../log/hulsey-autoracks/sam.jpg)

For release, rebuild `web/dist` with `pnpm build` and publish the Worker assets with `pnpm deploy`. The models are generated in the client from the existing yard fixture and staged terrain.
