# Visible ground study · #1255

Tile worker on `i285-tile-e`, stacked on #1250 at `9ee856bca`. The [comparison and sweep method](../log/i285-tile-e/README.md) describe the study. This draft needs separate review before any merge or flag change. No new data bake, asset, texture type or shader program. Rebuild the private preview using the existing strip configuration and staged packets. The normal site does not import this study.

Check with `pnpm --filter web exec vitest run scripts/tiles`. The route checker now counts exactly one of parent, sharp child and published standby. When reproducing, include the late east-row attempt at x 1000, z −6500, bearing 90°, 53° tilt, 2200 m. Hold for at least five seconds. The two-slot sharp atlas and foreground selection are unchanged. The sharp foreground alternative is a separate pricing study only.

## Scripted motion

Only `__setView` calls `strip.move`. Wiring real drag, pinch, follow and Orbit updates is a launch gate. Use the 1600 m join pan at x 1000, bearing 180°, tilt 53° from z −6400 to −6850 and back, plus the westward view at x 200 moving from z −9300 to −8300. Gate coverage after settling and record bare ground on every moving frame. Approach from mounted ground before the join. Jumping directly from the opening can leave east S1 clamping the target at x 1800 with insufficient room for R16.

The entire sharp assignment survives a move if mode, ordered keys and slots still match. Partial reuse is unimplemented. An overlapping subset would need shared-index lifetime tracking and stable atlas assignments across a reorder. The visible far leaves remain preemptible by required work. A prefetch must wait. A released or cancelled non-standby ticket or a construction charge shrinking gives a stationary view a fresh chance to fill.

## Partial sharp handover

The motion follow-up supersedes the complete-set restriction above. A retained child keeps its slot across changes in rank within the same detail class. Only a free slot is reused. Before retiring an outgoing visible child at detail distances, the study requests its painted backing while still charging the sharp child. Failure to fit the overlap records the deficit in `strip.handoverMisses`. A newer move cancels an unfinished outgoing transfer. The existing grouped overview remains separate.

On the normal production build a shared link and a City lookAt request both briefly stopped at x 1800, retained the pending x 1000 destination and reached it with R16 mounted by the five-second sample. The stalled scripted jump is specific to the study in these checks.
