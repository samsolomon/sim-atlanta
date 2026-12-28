# Retire the plain vehicles

Refs #1352. Sol built this on `samsolomon/retire-plain` from `6a241cf7c` (#1367). The coordinator owns integration and publication.

[East Portal by day](../log/retire-plain/00-east-portal-day.webp) · [East Portal at night](../log/retire-plain/01-east-portal-night.webp) · [City by day](../log/retire-plain/02-city-day.webp) · [City at night](../log/retire-plain/03-city-night.webp) · [Trucks on the Connector](../log/retire-plain/04-city-trucks.webp)

City's Connector, downtown arterial and Midtown arterial layers already used shaped bodies in both tiers. The regression builds each of the three real layer classes and checks its geometry against the named shaped builder. Removing downtown's fleet on the base made both tiers fail on the downtown sedan. With the mutation restored, both passed. The production constructor now requires a fleet and rejects any missing body for a populated car, van or box slot.

East Portal moving and parked vehicles use the same shaped model catalogue. The two semi pieces come from the existing shaped rig and meet at its fifth wheel. The traffic density inputs, stall occupancy and seeded paint allocation stay in place. The reshaped footprints affect spacing and therefore the individual moving positions. Only occupied, on-board instances are submitted. The art-map sprite sheet preserves its five model groups and heading layout. All five have rendered pixels in the 1,024 × 2,560 day, night and height captures.

## Matched East Portal cost

Studio Chrome on ANGLE Metal, 920 × 560 at DPR 1. Clear sky, the simulation and train loop paused, Atlanta local 14:00 and 21:30 on 28 December 2026. In the console use `__v.setView(-28,54,370,825,446)`. This sets azimuth and tilt in degrees, distance in metres and target x/z in scene metres. `q=high` selects the detailed vehicle forms. Low is the default. The base had one detail level.

These are full-frame Three.js submissions, including every post and shadow pass. Bytes count unique backing buffers for geometry and instancing, excluding textures, render targets and driver staging. Vehicle bytes include the moving and parked layers. Frame times are p50/p95 requestAnimationFrame intervals over 3.5 seconds after warm-up. The 60 Hz refresh limits this timing comparison. It does not quantify GPU headroom.

| Tier and light | Submitted triangles | Draws | Programs | Scene geometry B | Vehicle geometry B | Frame p50/p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| Low day | 7,747,161 → 2,341,889 | 137 → 137 | 37 → 37 | 31,506,639 → 31,027,849 | 1,148,500 → 669,710 | 16.7/16.7 → 16.7/16.7 |
| High day | 7,747,161 → 8,674,529 | 137 → 137 | 37 → 37 | 31,506,639 → 32,235,601 | 1,148,500 → 1,877,462 | 16.7/16.7 → 16.7/16.8 |
| Low night | 7,747,674 → 1,540,510 | 152 → 152 | 44 → 44 | 31,506,639 → 31,027,849 | 1,148,500 → 669,710 | 16.7/16.8 → 16.7/16.7 |
| High night | 7,747,674 → 3,486,566 | 152 → 152 | 44 → 44 | 31,506,639 → 32,235,601 | 1,148,500 → 1,877,462 | 16.7/16.8 → 16.7/16.7 |

## City street and truck comparison

Peachtree uses `?view=city&dev&mindist=5&clean&weather=clear&speed=0&cam=703,-3094,-71,57,245` with the same frame on both tiers. Use `q=low` or `q=high` and add `t=2026-12-28T15:45:24-05:00` by day or `t=2026-12-28T19:06:04-05:00` at night.

For the Connector, use `?view=city&dev&mindist=5&clean&weather=clear&speed=0&t=2026-12-28T14:00:23-05:00&cam=59.2409,-2763.1322,41,57,139.477`. The High frame draws the existing 22.97 m semi beside the 7.48 m box truck. The sleeper, exposed hood and tandem axles read separately from the cab-over box truck. The large plain trailer panels fit a dry van. The Low study stages the High rig and Low box truck at the same positions. The production Low frame at that instant has no truck in the crop. City Low uses box trucks for its heavy-vehicle slots. City uses 1,624 triangles per semi in one instanced draw, and has no Low semi batch.

The existing close semi would cost 7,618 triangles, an increase of 5,994 per rig per pass in the same High batch. It needs no extra draw or shader program as an outright geometry swap. A close-only City variant would need to share or trade an existing draw. Allow half a day to a day to integrate and qualify an existing close form and measure the traffic margins. The current rig already reads as a semi, so this branch leaves its City model and slot policy alone.

## Verification and release

107 focused tests, including the rail-kit median preview, and the web type check passed. The downtown and strip-bound bakes passed. The production strip-off scan found zero leaks across 45 output files. Rebuild the downtown streets with `pnpm data:bake` for the final merged fingerprint. If shipping the optional art map, recapture and finish its offline art assets before building `web/dist`. The local browser check exercised the three sprite captures. The complete Blender art bake remains a release step. See the [art factory instructions](../../pipeline/scripts/art/README.md).

The Studio's focused City run tested runtime commit `5d90fac97`. Low East Walk finished at 186.4 MiB of geometry and peaked at 186.7 MiB against 210 MiB. The High visit held 98 of 100 programs. Both clock and weather sweeps had zero late programs. All eight candidate strip join cases passed. Low peaked at 1,471,643 triangles against 1.5 million and 220 draws against 220. The Low selection peak was 99,415,032 bytes against 98 MiB. High joins peaked at 2,394,761 triangles, 220 draws and 98 programs. No ceiling was raised.
