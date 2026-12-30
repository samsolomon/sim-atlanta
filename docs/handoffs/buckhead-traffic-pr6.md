# Buckhead traffic PR 6 · 29 December 2026 · Refs #1309

Traffic owns `traffic-buckhead-pr6`, stacked on `samsolomon/traffic-freeway-draws` at `4b8b5370e` after #1468 (`5a20ed292`). Both change the same clipping shader.

## December 30 rebase and join projection

The default High strip keeps #1468’s 257 arterial slots. In the High camera build, `groundTraffic=1` extends the Peachtree and Piedmont approaches and deals 259 arterial slots. Only these arterial extensions use signed opacity south of the seam. The 27 mainline slots under `freewayTraffic=1` retain ordinary opacity. Low and freeway publication remain off. The distant East S1 slot gap is still open.

I repeated both [Bake 2 R16 returns](buckhead-traffic-freeway.md#shared-high-draws-on-bake-2) on the freeway branch and on the combined code at `af6355329`. Both branches held the same street reservation of 10 draws, 72,000 triangles and 3,145,728 bytes on return. Both peaked at 218 ledger draws and 98 renderer programs and settled at 210 ledger draws. Spring reached 2,521,300 triangles and winter 2,376,380. Each reached 199,975,464 bytes. That leaves two draws and zero programs for the join projection. Recheck with the opening bake and all other owners’ changes.

Both branches passed TypeScript, the full web build including 253 share entries, the clipping probe and the strip-off scan with 46 outputs and no leaks. The freeway branch passed 117 focused tests and the combined branch passed 122. The older photos, deal counts and motion readings below predate the rebase. I resampled all four crossing times in the motion test. The full rush replay and the opening bake remain separate checks.

**Architect review, 29 December.** Piedmont crosses east S1, outside Midtown traffic. Retain the two joined far grids already priced by the bridge and read their actual rim fans. Use fixed approaches from the two row contexts before building lanes. Give only the High camera experiment these approaches. Preserve Midtown's slot deal and suppress its overlapping Peachtree placements.

**Product design review, 29 December.** R16's moving clip would remove a car while its axles straddle the join. Keep the whole crossing car and its lights together through a host change. Fade at the Peachtree bridge and Piedmont split, never at the row line. Check moving poses in both directions and compare day and night.

## What changes at 1d4a71c55

Only a High camera-test build with `&east=1&groundTraffic=1` uses these paths. Low stays off even with the flag. No new textures, materials, data feeds or server requests. Rebuild the app to test. Refresh downtown street fingerprints with `pnpm data:bake` before a release build. No strip repin is needed.

Three source lines add 845.8 directed metres. Peachtree follows both directions to the first bridge at z = −6429.91. Piedmont follows separate one-way lines to the fork at z = −6167.1. The tests check every point pair in source order against R16 and east S1. These are reported shapes. Directional volumes continue the adjoining inferred share of HPMS. Movement, 9 m/s speed, vehicle type and paint are illustrative. The 37 courses now cover 39.672 km. The High deal changes from 96 to 99 slots. It is stable across host changes, though this is a new deal relative to PR 4.

Midtown keeps its own deal. Its Peachtree trips fade at the bridge before they could double the new approach. A single strip slot owns each crossing at −6500. South of the line the sign of the existing opacity attribute exempts that instance from host clipping. The magnitude controls the fade. Lights read the same heights and positive intensity. A missing floor gives no pose until the floor arrives. A new surface invalidates cached samples even if the strip cell set stays the same.

## Moving checks

Three minutes each from 12:00 and 21:00 Atlanta time on 29 December 2026. Compare every 250 ms on flat ground with Brookwood Station and R16 versus neither. Use the staged hourly profile, a 150 m overhead eye, 1,800 projected pixels per metre at one metre and no frustum. Compare positions, direction, body, paint and opacity within 40 m of the seam and 20 m of the camera x. Count a missing predecessor inside 37 m if there is no same-direction pose within 3 m a step earlier. These are sampled peaks across the submitted strip batches at those targets, including distant bodies. They are not a board-wide maximum.

| Target x | Start | North / south crossings | Poses | Peak triangles | Peak draws |
|---|---|---:|---:|---:|---:|
| −64 | Noon | 5 / 4 | 323 | 9,285 | 9 |
| −64 | 21:00 | 2 / 4 | 219 | 5,992 | 7 |
| 2298 | Noon | 7 / 4 | 392 | 12,318 | 7 |
| 2298 | 21:00 | 6 / 4 | 349 | 10,542 | 7 |

36 crossings, 1,283 poses, zero disagreements and zero missing predecessors. Largest departure from 2.25 m per step was 1.06 cm on a curve. A diagnostic without an eye disabled distant bodies and reached 21,350 triangles on Piedmont. City supplies an eye.

## Buffer accounting

High strip profiles use 349,652 B, up 16,789 B. The two retained height grids use 4,830 B from the existing shared allowance and reuse the rim. At an empty host, geometry and instance buffers including colours use 1,212,066 B per copy. Counting CPU and GPU, a cold replacement's CPU copy and both profiles gives 4,335,502 B including the full High models. PR 4 was 3,873,704 B by the same measure. With R16 mounted the increment over host alone is 1,660,774 B. With six rows it is 1,658,434 B.

The 2 MiB street ticket assumes the full High models belong to the shared host. It does **not** cover the empty-host total in isolation. Confirm allocation of that shared cost before launch. No ceiling changed. These counts exclude JS objects, driver overhead and garbage awaiting collection.

## High camera evidence at 1d4a71c55

Camera-test build, repin2 input `e292e15b`, 1600 × 1000, clear weather, `?view=city&clean&east=1&perf=silent&weather=clear&speed=0.001&groundTraffic=1&q=high`. Add the clock and camera below. Measurements are renderer frame totals and selection ledger bytes, which include reservations. All eight views held the street ticket. Peak program count was 98. The separate clipping probe kept three programs with host and strip heads. The first version of the shader overwrote the decoded opacity. The browser caught the missing cars. The revised probe requires the same positive pixel count with the south-side clip on and off, and the ordinary host still goes from 8,132 pixels to zero.

| View | UTC on 29 Dec day / 30 Dec night | Camera | Triangles | Draws | Programs | Selection B |
|---|---|---|---:|---:|---:|---:|
| [Peachtree day](../log/buckhead-traffic-pr6/peachtree-day.webp) | 17:00:01.250 | −64,−6500,22,47,172 | 2,587,356 | 73 | 98 | 189,139,757 |
| [Released](../log/buckhead-traffic-pr6/peachtree-day-6545.webp) | same | −64,−6545,22,47,225 | 1,604,446 | 65 | 97 | 110,569,336 |
| [Returned](../log/buckhead-traffic-pr6/peachtree-day-6455.webp) | same | −64,−6455,22,47,225 | 2,751,377 | 76 | 98 | 189,139,757 |
| [Peachtree night](../log/buckhead-traffic-pr6/peachtree-night.webp) | 02:00:30.000 | −64,−6500,22,47,172 | 2,584,496 | 85 | 98 | 189,139,757 |
| [Released](../log/buckhead-traffic-pr6/peachtree-night-6545.webp) | same | −64,−6545,22,47,225 | 1,601,586 | 77 | 97 | 110,569,336 |
| [Returned](../log/buckhead-traffic-pr6/peachtree-night-6455.webp) | same | −64,−6455,22,47,225 | 2,751,685 | 90 | 98 | 189,139,757 |
| [Piedmont day](../log/buckhead-traffic-pr6/piedmont-day.webp) | 17:00:09.250 | 2298,−6500,22,47,172 | 507,800 | 39 | 97 | 120,378,593 |
| [Piedmont night](../log/buckhead-traffic-pr6/piedmont-night.webp) | 02:00:02.000 | 2298,−6500,22,47,172 | 506,437 | 52 | 97 | 120,378,593 |

R16 released on the move north and mounted again on return. The SUV at (−61,−6495) and the opposite van at (−65,−6495) stayed on their approaches at all three stops. Body height changed by 10.4 cm and 8.2 cm respectively on release. The night pool followed the van. The east S1 stills show both directions by day and the southbound pickup by night. The early startup trace also saw the far S1 floor before the row mounted. These are settled captures. The animation-frame probe sometimes saw an empty layer between replacement and update, so it cannot certify every rendered frame.

**Visual limits.** Peachtree shows the ground-colour warning seen in PR 4. Road paint visibly changes resolution at the join. The console also reported skipped ground yields, the Lake Clara Meer bridge mismatch and an unknown colour. Treat these as traffic evidence only. No phone or timing run.

## Checks and next action

26 focused tests passed including the shader assignment check. The wider run passed 324 with NORTH_RUSH and TILE_INDEX skipped. The web type check passed. The fresh bake passed six checks with the optional tile bake skipped. The strip-off build found zero leaks across 44 outputs.

The lead owns cross-review and push. Wait for the PR 5 evidence head and integration go. Keep the joined roads identical for arterialTrafficRoutes and arterialTurns, keep the compact fleet and paged profiles, and compare flow to joined High courses before turns because Low order differs. Recheck four moving directions, the new deal, memory, budget, shaders and stills. No rebase yet.

## PR body draft

Refs #1309, #1228

Carry illustrative cars across Peachtree and Piedmont in both directions on High. Each approach uses a fixed route, and each axle and headlight follows the visible ground when a row loads or releases. Keep the existing High street reservation and shader program. The experiment requires the camera-test build and `&east=1&groundTraffic=1`. Production and Low remain off. Refresh the downtown bake before the release build. No new feeds or hosting work.

The broader checks passed 324 tests with two opt-in skips. High peaked at 98 programs. Peachtree still shows a ground-colour warning. The [handoff](https://github.com/samsolomon/sim-atlanta/blob/traffic-buckhead-pr6/docs/handoffs/buckhead-traffic-pr6.md) has the moving checks, evidence and memory caveat. Recheck the allocation and the clock samples after integrating PR 5's turns and controllers. The launch budget needs confirmation of where the shared High models are counted with an empty host.

### Build log

29 December 2026. The two roads enter Buckhead three different ways. Peachtree crosses the line on one two-way road, but each direction of Piedmont has its own path. Their cars used to dissolve at the edge of the map. Extending the routes by 846 directed metres took three extra slots. The trickiest part was a car whose front wheels had reached Buckhead while its back wheels were still in Midtown. The two ends can sit on different terrain meshes. We sampled each end separately and replayed the crossings with the Midtown rows removed. All 1,283 sampled poses matched on flat ground.

## Review round 1, distant Peachtree handover

At the suggested target (−64, −3000), R16 had released and the bridge was outside the tested view. I reproduced the loss on the High camera build at `cam=-64,-5150,0,73,1900` with East and ground traffic enabled. R16 remained mounted. The bridge projected inside the frame and the row line was 1,350 m from the target. In the matched 12:00:06 Atlanta frame on December 29, the original layer submitted no bridge car. The fixed one submitted a host car at (−65.00, −6495.14). At this scale a single car is hard to distinguish by eye. Both frames drew 217 calls with 98 programs.

The host now gives up only the share the approaching strip fleet can display. Between 1,120 and 1,200 m from the target that share falls from full to zero. The 12 m handover at the bridge is unchanged at close range. I stepped the mounted browser layer once per second for six minutes from noon using its camera eye and no frustum. There were zero submitted positions in the last 70 m before and 148 after. These are repeated observations of vehicles, not a count of unique cars. The regression failed on the original code. TypeScript, 31 focused tests and the strip-off scan passed with zero leaks in 44 outputs. No new batches, shader programs or strip bake.
