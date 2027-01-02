# Illustrative traffic by hour

Refs #1638. The highway owner can import `freewayTrafficAt(sceneInstant, direction)`
from `web/src/city/traffic-hours.ts`. Inbound means toward downtown. Density is
vehicles per kilometre per lane and speed is mph. The profile uses the scene's
Atlanta date and time. Saturdays and Sundays share a curve.
Use `freewaySegmentDirection(from, to)` on each directed lane segment in City
metres from Five Points. A segment ending closer to the origin is inbound.
Equal-distance segments use the outbound profile.

Use `trafficHourBlend(progress)` with normalized transition progress to ease
between traffic states. The profile uses the same easing between time anchors,
and the overnight floor is shared across both day types. The street ranges and
daily multipliers are ready for the later street work.

Verify with `pnpm --filter web test src/city/traffic-hours.test.ts`. The highway
owner owns wiring, visual checks and performance measurements once the profile
has a runtime caller.
