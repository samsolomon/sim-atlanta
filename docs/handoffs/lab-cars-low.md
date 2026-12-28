# Electric cars on City Low

Branch `samsolomon/lab-cars-low`, from `fd54df201`. Refs #1071. The plan is `lab-cars-plan.md` on `samsolomon/lab-cars` (Option A, approved). Model Y keeps the Premium body already in City.

## Change

Low now draws the robotaxi and the shared R2 / Model Y mesh, as High does. It has no batch to fold, so each adds its own draw: at most 2 per arterial layer and 1 per freeway layer. R2 has priority in the shared mesh. Robotaxis stay on in-zone surface streets. Slots, poses, paint and brake lamps are unchanged. Electric bodies are now built once and cloned, on both tiers. Key and About no longer say "City High only".

## Measured

Low, `t=2026-12-14T14:00:00-05:00&speed=0`, 1280×800 headless on the Studio, median of 30 frames after streaming settled, 13 areas. No timed runs.

| `__setView` | Calls | Triangles | Programs |
| --- | ---: | ---: | ---: |
| `220,58,60,170,350` (taxi) | 63 → 64 | 1,002,653 → 1,002,637 | 81 → 81 |
| `220,58,60,153,-61` (Model Y) | 73 → 73 | 1,142,538 → 1,142,546 | 81 → 81 |
| `220,55,200,170,350` (street) | 66 → 67 | 1,068,107 → 1,068,091 | 81 → 81 |

Geometry per arterial layer: 77,864 bytes (robotaxi 33,296, R2 23,008, Model Y 21,560), plus instance buffers. No textures. Triangles per car: 376, 288 and 400, against 392 for the generic SUV and 1,176 for the sedan.

[Before and after stills](../log/lab-cars/low-electric-street.webp)

## Checks

`tsc --noEmit -p web` and focused vitest (road-traffic-mix, arterial, connector, midtown arterial, equivalence, rejoin, headlight pools, `src/ui`). The arterial draw-budget test now allows Low two more draws. Codex review (`pnpm review`, one round): two confirmed findings, both fixed (a weak freeway assertion, and `?traffic=allsizes` dropping the Low electric cars).

**Open:** the A16 gate (coordinator). If it costs frames, the change is dropped. Ships with a normal web rebuild.

Builder time: about 0.3 h.
