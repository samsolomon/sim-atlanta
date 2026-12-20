# F-150-like pickups in City traffic

Issue #1158. The dispatched Codex worker owns branch `samsolomon/f150-traffic-2`, rebased onto `9464b7fc6` after the paired run.

City High now gives the existing 13% pickup band a 5.893 m crew-cab pickup. One instanced mesh covers both trims, with about a quarter of the slots using work trim. The brake attribute also carries the trim index. Slot seeds and the shared shader path carry over from main.

Web TypeScript and 32 tests passed across arterial traffic, traffic mix, frame equivalence and pickup geometry. The stills compare main and the rework at fixed camera, clock and viewport. [Work daylight](../log/road-pickup/city-work-day.jpg) · [XLT daylight](../log/road-pickup/city-xlt-day.jpg) · [XLT night](../log/road-pickup/city-xlt-night.jpg) · [Cameras and references](../road-pickup.md)

The normal-priority Studio pair passed on main `459f0e773` and feature `40a36a80b` with identical staged data. High night opener calls and programs held at 235 and 97. High night board held at 482 and 94. The High east walk peak was 459 → 443 MiB, below 460 MiB in both arms. Low Midtown Christmas held at 1,526,677 triangles against 1,528,000. Neither arm reported late shader compiles. Both arms used the runtime fallback for the stale downtown street bake.

Claude Sonnet returned MERGEABLE. The rebase resolved the build-log conflict and preserved the pickup web patch byte for byte. The coordinator owns the merge decision after the final build and CI. [Draft PR #1167](https://github.com/samsolomon/sim-atlanta/pull/1167)
