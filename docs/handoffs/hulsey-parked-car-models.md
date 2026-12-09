# Hulsey’s parked autoracks

The Models view calls the enclosed bi-level autorack `freightAutorack`. The lab and Hulsey’s High tier already called `freightGeometry('autorack')`. On Low, the parked string substituted four boxes for each car. Low now calls the lab’s reduced autorack. It has two trucks, eight wheels, a through sill and couplers, slab sides, an arched roof and gabled end doors. High adds 23 vertical ribs per side, screened bands and door seams. Neither tier carries an operator mark. [Models view](https://atlanta.solomon.io/?view=models&model=freightAutorack) · [Model Lab still](../log/hulsey-autoracks/models.jpg) · [Lab entry](../../web/src/models/main.ts) · [Car body](../../web/src/vignette/autorack.ts) · [Wheels and running gear](../../web/src/vignette/freight-stock.ts)

The yard’s `carTemplate` in `web/src/city/yard-kit.ts` returns the reduced lab geometry with indexed vertices and compacted colours and normals. The existing parked batch still instances one template across 37 cars on `osm:way:9260640`. The fixture, instance transforms and `parkedCars` retain the same code. Merged PR #928 supplies the railhead transforms. Its contact test checks all 74 truck centres at both tiers to within 1 mm. The regression test compares each position in triangle order against the corresponding lab tier.

| Yard inventory | Main | Revised |
|---|---:|---:|
| Cars and car draws per tier | 37 in one draw | 37 in one draw |
| High triangles per car | 1,094 | 1,094 |
| Low triangles per car | 48 | 408 |
| Complete High yard | 50,306 triangles | 50,306 triangles |
| Complete Low yard | 4,080 triangles | 17,400 triangles |
| Low car and container GPU buffers, including indices and instance data | 25,920 bytes | 41,556 bytes |

The camera looks along the curved string from 78 m at `cam=2355,206,58,77,78` with `dev&mindist=60`. The wide High comparison uses Sam’s `cam=2554,116,-71,67,928`. Both cameras use `east=1&speed=0` on 20 November 2026 at 14:00 and 22:00 Eastern. [Close daylight](../log/hulsey-autoracks/close-day.jpg) · [Close night](../log/hulsey-autoracks/close-night.jpg) · [Sam’s camera](../log/hulsey-autoracks/sam.jpg)

For release, run `pnpm data:bake` to refresh the downtown street cache stamp after the shared model change, rebuild `web/dist` with `pnpm build` and publish the Worker assets with `pnpm deploy`. The models are generated in the client from the existing yard fixture and staged terrain.

The Low model joins the roof, slab sides and gabled doors at a shared end profile. All 37 cars use the same rib-free, 408-triangle mesh. The 78 m daylight close view measured 29 draws, 80 programs and 149.7 MiB of geometry. We zoom-checked both gables from opposite ends of the string. The east-end camera is `cam=3338,-70,-108,77,78`. [Low daylight](../log/hulsey-autoracks/low-gable-day.jpg) · [Both end gables enlarged](../log/hulsey-autoracks/low-gable-ends.png)

## Production checks before the seam fix

Main at `8ead53979` → geometry revision `20666566a`, both including the merged railheads. The 78 m and Sam cameras used matching development builds. The board and east-walk checks used production builds.

| View | Draws | Programs | Triangles | Geometry (MiB) |
|---|---:|---:|---:|---:|
| Default day | 193 → 193 | 95 → 95 | 3,851,804 → 3,851,804 | 208.8 → 208.8 |
| Default night | 222 → 222 | 95 → 95 | 3,861,581 → 3,861,581 | 208.8 → 208.8 |
| East board day | 431 → 430 | 93 → 93 | 6,755,920 → 6,755,920 | 211.9 → 211.9 |
| East board night | 482 → 482 | 93 → 93 | 7,157,976 → 7,157,584 | 211.9 → 211.9 |
| 78 m High day | 38 → 38 | 95 → 95 | 680,932 → 680,932 | 239.1 → 239.1 |
| 78 m High night | 52 → 52 | 95 → 95 | 680,949 → 680,949 | 239.1 → 239.1 |
| 78 m Low day | 29 → 29 | 80 → 80 | 298,190 → 312,916 | 149.7 → 149.7 |
| 78 m Low night | 29 → 29 | 80 → 80 | 298,190 → 312,916 | 149.7 → 149.7 |
| Sam High day | 160 → 160 | 95 → 95 | 4,614,352 → 4,614,352 | 237 → 237 |
| Sam High night | 177 → 177 | 95 → 95 | 4,652,209 → 4,652,209 | 237 → 237 |
| 380 m Low east apron | 51 → 51 | 79 → 79 | 733,763 → 748,489 | 145.1 → 145.1 |

The three paired walks measured a 350 → 351 MiB median heap and 324 MiB after collection on both builds. Sam accepted the 1 MiB difference as noise. The individual readings are in [PR #930’s Low east-walk results](https://github.com/samsolomon/sim-atlanta/pull/930#low-east-walk).

Before the railhead rebase, separate tickets measured 348 → 353 MiB median heap. Alternating those older builds in one ticket measured 348 → 348 MiB. The route loads S1–S3, while the parked cars are in S9.

The complete local suite passed (2,361 web tests, 10 Worker tests, plus 20 Rust and 41 pipeline tests). The production build generated 253 static share entries. Codex gpt-6.2-astra at low effort reviewed the implementation once before the railhead rebase and reported no findings. The integrated geometry and rail-contact tests passed after rebase. [PR #930](https://github.com/samsolomon/sim-atlanta/pull/930)
