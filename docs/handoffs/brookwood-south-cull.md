# Brookwood South on Low · 29 December 2026 · Refs #1390

Codex owns `samsolomon/brookwood-south-cull` from `e52403336`. The Studio lead owns integration. Live City, strip off. Rebuild City with fresh `pnpm data:bake` output. The change leaves the data format, selection reservations and budget ceilings intact.

## What changes

Brookwood South uses the existing Brookwood Station colour and ink hook at Low. It tests the current mesh bounds against the box of all eight camera corners in local space, with a metre of padding. It skips the whole batch only if the boxes are disjoint. It restores the active draw range after submission and never changes visibility or shadow settings. Ground and skirt replacements use the current geometry. Tree updates invalidate instance bounds. The new row also includes fixed generic buildings and landscaping. High has no hook. There is no per-instance filtering.

## Checks on the live board

The Studio comparison used the same loaded scene twice in one animation frame. A private camera build saved the callbacks before and after the South installation. It restored the same composer buffers for each view and checked full RGBA pixels and lossless PNG hashes. Each side refreshed its own shadow map. The captures are the rendered canvas before DOM controls. The two additional renders and pixel reads make these unsuitable for timing.

At `1000,-6400,0,53,540` on 30 March 2027 at 18:02:22 UTC, clear, 384 × 692 at DPR 1, the [Low view](../log/brookwood-south/r16.png) dropped from 1,796,792 triangles and 90 calls to 1,412,417 and 78 with shadows refreshed. The 384,375 saving includes 156,396 terrain, 562 skirt, 18,962 landscape, 18,235 buildings and rooftop equipment, 1,496 other instances and 188,724 trees including ink. The same hidden batches still supplied 161,941 shadow triangles. High stayed at 5,398,416 and 131.

A separate cached-shadow run at that camera fell from 1,042,614 triangles and 51 calls to 658,239 and 39. All six cached-shadow pairs matched.

**All 264 shadow-refresh pairs matched exactly.** The [camera list, counts and hashes](../log/brookwood-south/pairs.csv) correspond to the Studio gallery `strip-low-squares/brookwood-south/index.html`. The archive holds the full frames. Camera motion uses one target change per rendered frame. Readback slows wall time, so this measures coverage during motion, not frame pacing.

- 384 × 692 at 1×. Low March and January and High March each have six stills, a 24-frame turn in 15° steps at (1000, −5400), and a 24-frame drag in 210 m steps from z −6400 to −3880 and back towards R16. The hook resumed drawing as soon as the row entered the view. Both paths include frames with no saving.
- 960 × 600 at 1×. Ten stills each at Low daylight, Low night and High night include a 3.5 km pullback and the 20th Street camera. Night uses 25 December 2026 at 01:03:23 UTC.
- 72 more Low frames cross the winter shadow boundary on 8 January 2027 at 21:04 UTC. A third render deliberately disabled shadows only on batches skipped for colour. This changed visible pixels in 33 of the 264 comparisons. At [−600, −4975, 0°, 8°, 150 m](../log/brookwood-south/winter.png), those casters still supplied 118,482 depth triangles. Removing their shadows changed 39,829 pixels. The actual cull changed zero. The extra image in the gallery is a diagnostic.

The first private harness reused the wrong depth buffer on High. It returned black second frames even with no hook. The recorded runs restore the composer's starting buffers between passes and reject black frames. No test hooks ship.

TypeScript, 59 targeted tests across seven suites, the data bake and strip-off production build passed. The known Lake Clara Meer warning appeared during the bake. No phone or timed performance claim. Next step is independent review before integration.
