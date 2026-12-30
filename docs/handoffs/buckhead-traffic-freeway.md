# High freeway traffic · 29 December 2026

Refs #1309, #1244. Traffic owns `samsolomon/traffic-freeway`. High mainlines only, before controllers, turns, cross-board arterial paths and street decks. Keep Low and public builds off. Do not hold bake 3.

**Architect review, 29 December.** Build four fixed routes from directed mainline successors. Take the west ends across the strip boundary onto the existing East S1 viaduct, shared by near and far forms. Keep the host deal stable and hand traffic over on that viaduct. Carry the other ends beyond the north and east limits and clip the bodies at the board. When the road is ground paint, use its published height. Check combined admission before enabling the candidate. No per-visitor calls or private data.

**Design review, 29 December.** Keep moving cars illustrative and clock-driven. Reuse existing lamps and headlight pools. Check silhouettes and tail lights in both directions, especially at the interchange, road cuts, cell changes and edges. Price Low separately. The painted Low I-85 needs a crossing mask before it can carry traffic.

## Candidate and sources

Use the High camera-test build with `?view=city&east=1&groundTraffic=1&freewayTraffic=1&q=high&clean&cam=2800,-7350,12,47,500`. The two switches are independent. A web rebuild suffices on the #1439 High base pack. No release pin change, feed change or service call. Low has no freeway switch.

Check with `python3 pipeline/scripts/freeway_paths.py --check`. The default input is the 349-lane table from `98d03d4b7` at `pipeline/prototypes/ga400/lane-table.json`. The later road table at `572e8a19c` changes pack metadata and some lanes. Both tables reproduce all four committed through paths. Run the check in a Python environment with Shapely 2. The exporter walks directed mainline successors and checks each join, including the west extension sampled on East S1 asphalt. It carries each outside end 16 m past the perimeter so the body crosses a clipping plane before the trip repeats. East S1 blends into the host over 95 m at the west end. There is no trip endpoint at z = −6500. No ramps, turns, trucks or new lamp materials.

The 204,000 and 84,100 vehicles per day are reported HPMS counts. Subtract the GA 400 branch from the common trunk once, halve for direction and carry the shares through the junction. This split, speed of 18 m/s and lane choice are inferred. The actual cars are illustrative. The High 4% deal gives 27 slots across four routes at the weekday peak.

## Publication gate

The High #1439 base index `b1f31bfdb` shows the detailed I-85 deck against coarse ground paint while the host still holds its rows. At z = −6500, subtracting the coarse edge from the through treads gives 8.91, 10.07, 9.62 and 10.71 m. A moving car keeps its slot but changes level there. Hold publication for a continuous distant viaduct and repeat the transition. The guard keeps the body level when its two axles straddle a steep step and suppresses beams crossing that gap. It cannot supply the missing tread. Recheck coarse versus sharp boundaries throughout the final pack.

## High checks on cafa2cc26 plus this branch

The four routes match four of the road owner's twelve through chains. The generator checks the declared successors and extends each route along the supplied edge heading. The High pin includes the two outer I-85 squares. The final Low mask measures near ground only. Low freeway cars remain off.

The first full body mix reached 19 combined draws on the eastern approach with no frustum culling. With the freeway switch on, both strip fleets use the host sedan, compact SUV and pickup, retaining arterial trucks. No change to host deals. Two passenger shapes at two distances and a pickup per layer, plus two box truck forms and a semi, allow 13 draws in all. The High street reservation holds 3 MiB, 72,000 triangles and 13 draws through handover, rising to 40 draws with detail. No tier ceiling changed.

| High ledger peak | Bytes | Triangles | Draws | Programs |
|---|---:|---:|---:|---:|
| Spring R16 | 198,009,812 | 2,496,200 | 220 | 98 |
| Winter R16 | 198,009,812 | 2,351,280 | 220 | 98 |
| Spring S1/S2 | 187,141,217 | 1,932,360 | 185 | 97 |
| Winter S1/S2 | 187,079,809 | 1,901,280 | 184 | 97 |
| Limit | 218,103,808 | 5,500,000 | 220 | 98 |

The ledger includes the reservation. R16 has no spare draws or programs. These are independent maxima on the High join-budget routes at 1440 × 900, with both switches on, before the distant deck. Repeat on its final pack. No phone or frame timing claim.

| Rush-hour fixture | Mainline triangles | Both fleets, triangles | Both fleets, draws |
|---|---:|---:|---:|
| Midtown join | 0 | 10,912 | 6 |
| East join at x 2000 | 19,392 | 27,300 | 10 |
| Interchange | 27,098 | 33,232 | 9 |
| Lindbergh | 8,162 | 26,652 | 9 |
| Buckhead | 11,098 | 34,670 | 11 |
| Lenox | 10,152 | 40,668 | 11 |
| Phipps | 3,796 | 28,048 | 9 |
| GA 400 mid-strip | 11,450 | 30,388 | 11 |

Flat ground, no frustum, eye 10 m over target, 16 targets, peak demand held for an hour from 07:00 Atlanta time, every five seconds. Up to 19 mainline cars and five mainline draws. These samples exclude parking and people. The added Connector geometry and instance arrays measured 35,954 B across zero, one, two and six neighbour rows. A maximum of 18,975 B of on-demand profiles brings resident CPU and GPU plus cold replacement CPU to 126,837 B. The empty arterial host adds 346,830 B of geometry per copy and 332,863 B of profiles per layer. Combined peak estimate 1,833,053 B including both arterial profile copies. These figures count typed arrays, excluding JS objects and driver overhead. Studio report `traffic-mainline` has the harness and readings.

The five route tests cover flow, grade, seam movement and light pools, hourly demand and combined draw and triangle admission. The tile and traffic run passed 298 tests with seven skipped. Type checking and strip-off passed with 44 outputs and zero leaks. The WebGL probe returned 8,132 pixels inside, 7,675 at the north edge, 3,685 at the east edge and zero beyond either edge. Three programs before and after. The isolated probe tests clipping, not road continuity.

[Interchange at noon](../log/buckhead-traffic-freeway/junction-high-day.webp) · [GA 400 at night](../log/buckhead-traffic-freeway/ga-tail-high-night.webp) · [I-85 east edge at night](../log/buckhead-traffic-freeway/east-high-night.webp) · [Seam by day](../log/buckhead-traffic-freeway/seam-high-day.webp) · [Seam at night](../log/buckhead-traffic-freeway/seam-high-night.webp)

High at 1920 × 1080 in clear weather, 29 December 2026 at noon and 21:00 Atlanta time. Cameras in order are `2800,-7350,12,47,500`, `2880,-8473,-160,63,150`, `3430,-7720,85,48,350` and `2110,-6500,42,50,430`. Headlight pools and tail lamps are visible on both roads. No pool overflow in 22 sampled frames. The ramps hide some cars even when their centres project into the frame.

## Review round 1 · East S1

The previous handover suppressed the host even when the target was too far away to draw strip cars. It also removed trucks, which the four new routes do not carry. Host passenger opacity now gives up only the share the strip can draw. At x ≥ 1890 that means full host opacity at 1,200 m or farther, half at 1,160 m and zero within 1,120 m when the replacement deck is present. This blends two independent deals. It does not pair individual cars. Host box trucks and semis keep their ordinary trip rules throughout.

East S1 can carry through cars on either its mounted section or its visible far viaduct. With neither present, the through sampler returns no surface, even when the ground sampler would return a height. This check is live for each axle and beam. The separate problem on the strip side of z = −6500 still gates publication.

The new deterministic regression isolates a fixed slot from each fleet at the same point on East S1. It checks the review targets (600, −5800) and (1850, −6380), the 1,160 m midpoint, a box truck, a semi and removal and reinstatement of the viaduct without a terrain revision. All 28 freeway, street and viaduct tests passed. The type check and strip-off scan passed with 44 outputs and zero leaks. The High camera build at `1850,-6380,60,47,300` showed a host box truck and a through car at noon. The first attempt at `600,-5800,60,50,1500` was pending at x = 1800 after five seconds. Neither East S1 form was visible then and the through sampler correctly returned no surface. That frame cannot verify a mounted distant handover.

## Unloading East S1

The host fleet can outlive its deck while the next fleet waits for the camera to settle. In the East S1 handover, suppress host cars, box trucks and semis whenever neither viaduct is drawn. This guard also applies at the distant target where a mounted host would otherwise be fully opaque. Keep the host outside the handover unchanged.

## Distant view check

Keep publication gated for the far form as well as the missing strip deck. At `600,-5800,60,50,1500` the test point (1920, −55, −6410) projects above the frame at normalised y 1.876. At `600,-5800,64,73,1900` it projects inside at 0.819. East S1's distant viaduct is visible, but the rejoined fleet has no host slots on it. At this range the strip cars also fade away. The host opacity fix cannot restore slots absent from the deal. Check for continuous distant traffic before enabling the experiment.

With East S1 mounted, `3100,-5900,-67,73,1850` submitted a host sedan and box truck at full opacity plus one strip sedan at 0.55. These noon camera checks use b602e6817. The separate no-deck guard at eb820d64e passed 22 focused tests and the type check. Both the original and revised Lenox tables reproduce the same four freeway paths.

## Shared High draws on Bake 2

The camera experiment at `02762f39a` combines PR 5 and mainline traffic. The original 13-draw ticket projected 221 draws at the spring R16 return. With PR 5 in the comparison, separate fleets need nine arterial draws including two for signals, plus five freeway draws. Within each fleet the remaining body types have different geometry buffers. Both separate-fleet returns requested 112 + 110 = 222 draws and were refused. The 96 programs observed before refusal exclude the unmounted row.

Option B deals 302 arterial and 27 mainline slots independently, then shares the near and distant sedan and compact SUV batches. Pickups and trucks keep their shapes. No staging delay is needed. The street reservation at the return is 10 draws, 72,000 triangles and 3,145,728 bytes. The sharp allowance remains 40 draws.

High at 1440 × 900, from (1000, −6900) to (1000, −6400), tilt 53°, distance 540 m. Spring uses 2027-03-30T18:02:22Z and winter uses 2026-12-25T01:03:23Z. Peaks include admission and staging.

| Return | Peak draws | Programs | Ledger triangles | Ledger bytes |
| --- | ---: | ---: | ---: | ---: |
| Spring R16 | 218 | 98 | 2,521,300 | 199,975,464 |
| Winter R16 | 218 | 98 | 2,376,380 | 199,975,464 |
| Spring East S1/S2 | 186 | 97 | 1,954,948 | 180,996,846 |
| Winter East S1/S2 | 185 | 97 | 1,926,380 | 180,935,438 |

Both R16 returns settled at 210 draws. Keep the two spare peak draws in reserve. The East checks validate S1 and S2 separately from the R16 route. They do not admit R16 simultaneously with both east areas.

The type check, 31 focused tests and strip-off scan passed (44 outputs, zero leaks). No new startup imports or JSON. The app build warned that both downtown street bakes were stale. Refresh them before release. Keep publication off pending the combined runs with and without freeway traffic, review and the distant East S1 slot fix. Low remains off.

## Review round 1, north and east night edges

Freeway body clipping needs the extra 20 m of lane for axle samples. Headlight pools use an unclipped shared quad. Reject the pool before submission when the car centre is outside either cut or either end of the beam comes within half its width of the cut. The conservative margin can switch off a pool up to 2.1 m early for a car pointing straight out. This adds no shader, plane, batch or draw.

The browser clipping probe used the real pool sink on flat lanes. Before the change all eight fixtures submitted a quad. Afterward both interior controls kept theirs and both outbound, inbound and parallel edge pairs submitted none. The body and signal probe still compiled three programs before and after adding the strip heads. The High camera at `3430,-7720,85,48,350` at 21:00 Atlanta time on December 29 showed the approaching car at x 3424.82 and its light on the road. TypeScript and 35 focused tests passed. The strip-off scan reported zero leaks in 44 outputs. Rebuild the app. No strip bake, pin or publication change.

## East S1 motion check, 30 December 2026

Freeway traffic stays off by default. The camera build keeps the host trip ends, the x 1800–1890 handover and the strip’s 95 m fade. On the active freeway batches a screen pixel either keeps the full paint colour or lets the road show through every face. A signed alpha marker in the existing half-float target keeps the ink pass from outlining the holes. This reuses the existing material and render passes. Rebuild the web app.

Each High camera ran through 60 seconds of traffic at two samples per second, 1920 × 1080, clear daylight on 29 December at 12:09 Atlanta time.

| Camera | In-frame transitions | Peak calls | Peak programs |
| --- | ---: | ---: | ---: |
| Close `1820,-6391,60,40,150` | 13 | 51 | 96 |
| Blend `1850,-6380,60,47,300` | 16 | 64 | 97 |
| Far `1850,-6380,60,47,1000` | 16 | 78 | 97 |

Seven host trip ends retained 21.93–41.66% coverage at the nearest visible sample. Three host cars crossed x 1820 and faded to 0.99–8.71% near x 1890. The six strip entries and exits had 0.91–9.25% coverage at the nearest visible sample, 123–136 m from the close camera. In frames 35 and 36 the silver and blue cars move through the former cutoff. The stipple is visible up close and the host trip ends still look brief. Half-second samples cannot rule out shorter artifacts.

TypeScript, 50 focused tests and the strip-off scan passed (46 outputs, zero leaks). The camera counts above do not refresh the R16 budget or establish phone performance. Publication awaits review.

## PR 1478 review · 30 December 2026

At 1.5× a filtered read can mix a painted pixel (−1) and a road pixel (+1) to zero. The ink shader now checks both texels on fractional side taps before drawing a line. Shared strip arterials use the existing negative opacity sign to keep normal ink. Freeway dither stops at 0.999 to tolerate rounding on opaque cars.

I inspected the East S1 blend at `1850,-6380,60,47,300` with the requested 12:09:00 URL and a second frozen 12:09:48 sample at 1×, 1.5× and 2×. At each ratio the road showed through the silver paint without a solid dark silhouette. The pattern remains visible. Each requested frame had 61 calls and 97 programs, each frozen frame 62 and 97.

I repeated the 60-second close recording. All 13 event rows matched byte for byte, with peak calls and programs still 51 and 96. The earlier blend and far recordings cover the unchanged trip timing. I did not repeat those two recordings. **Keep freeway traffic off.** The silver car still dissolves in an open lane without continuing across the join.

TypeScript and 52 focused tests passed. Removing the freeway argument from RoadTraffic made the new material test fail. The strip-off scan found zero leaks across 46 outputs. The camera build used refreshed downtown, R16 and S1 bakes. The ordinary build warned that its downtown caches need refreshing before release.

## PR 1478 second review · 30 December 2026

A shared-layer test now draws one arterial car at (2342, −6700) in its 12 m end fade. Removing the mainline check flipped its signed opacity from −0.462 to +0.462 and failed the test.

The page did show through a fading truck when ink was disabled. I set the canvas background to magenta and read the drawing buffer at 1920 × 1080 on High at 12:09:25 Atlanta time, 29 December. The box truck at (1810.25, −6387.53) had 41.08% coverage. The final grade now writes opaque alpha when freeway traffic is active.

| Camera | Pixels below full alpha before | After |
| --- | ---: | ---: |
| `1820,-6391,60,40,150` with `perf&nopass=ink` | 4,851 including 2,869 around the truck | 0 |
| Same close camera with ink | 0 | 0 |
| `1850,-6380,0,0,18000` with automatic ink skip | 0 | 0 |

The repeated 12:09:48 blend stills at 1×, 1.5× and 2× retained the same car positions, coverage, 62 calls and 97 programs. The paint pattern looked unchanged. The screenshots differ at pixel level. TypeScript, 70 focused tests in six files, three camera bake checks and the strip-off scan (46 outputs, zero leaks) passed. This round leaves the trip break in place and the switch off.
