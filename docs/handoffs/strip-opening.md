# City opening with deferred Buckhead coverage

Refs #1259 #1255. The normal build keeps the switch off. Run `pnpm data:bake` and rebuild after the source change. For an enabled production comparison use the staged pin and `CITY_STRIP_ROOT` from [the runtime handoff](port-runtime.md) with candidate.config.ts in production mode. Serve the matching immutable strip/v1 files alongside the app. The separate runtime-test mode exposes the isolated test entry. Only camera-test includes the camera probe and simulated Follow. Neither test build is for deployment.

## What starts a download

City creates one driver and one ledger at startup. After the first reveal a target within `stripApproachM` (3,000 m) of the southern edge starts a single shared load. A northern share, saved pose, Map carry, history entry, search, followed fix or full-board request can start it immediately. A checked index pair must agree with the embedded bounds. The backing is published before any queued explicit destination can land. A new movement cancels the old destination. A drag keeps no unused distance.

A late opening may meet resident sections. The driver stops new admissions during staging and gives back only enough backed sections to fit the checked peak, preferring off-target sections. It waits for the actual release. An exhausted budget or a failed pair leaves an existing City usable with Retry. A failed incoming link stays on Map with Retry. The reader and its failed reservations are discarded before another attempt. Camera-test failure checks used a corrupt response, HTTP 410, offline mode and an injected 503.

## What visitors see

[Downtown at both tiers](../log/strip-opening/open.webp) compares the same held clock and initial camera. The street-level scene opens without waiting for Buckhead. Distant ground is olive only on the candidate. The bridge already enabled vertex colours on placeholder meshes. Previously its decode awaited styles. With deferred coverage, `paintCover` uses its existing fallback RGB bytes 110, 120, 86 until verified styles arrive and update that same attribute. A visitor staying downtown sees the fallback throughout. The ordinary build still uses the white material.

[Midtown](../log/strip-opening/midtown.webp) and [the east approach](../log/strip-opening/east.webp) show Low at 10 Mbit/s and 70 ms latency. Captions count from the first strip request. From x 1000 the camera stopped at z −5700. Backing appeared at 4.31 s and R16 was present by 13.68 s. The next drag reached −6945. At x 2300 the target stopped at −6500. Pale space beyond the old board remained visible until publication at 7.44 s. The target stayed put through 8.81 s. The next drag crossed to −7745. These are sample times from screenshots under load. [Retry](../log/strip-opening/retry.webp) shows a cancelled destination, recovery without a pullback, then a fresh Buckhead request.

## Verification

The focused Vitest run passed 192 tests with one skip. The web type check and three Vite builds passed. The Low history probe recorded 2,966 frames including the reverse crossing through Models, Map, drag, Face north and browser Back. Across 6,546 projected leaf observations it recorded zero bare share, holes or lost standbys. Its selection peaks were 101,695,266 bytes, 1,350,099 triangles and 212 draws. This is Studio evidence only.

[Low](../log/strip-opening/colour-low.webp) and [High](../log/strip-opening/colour-high.webp) compare live, this branch switch-off, eager switch-on at f1fd6dc1e and deferred switch-on. At the same Centennial opening, January 4 at 14:00 Atlanta and speed 0.001, live and off have paper-white unbuilt ground. The existing enabled build paints detailed ground there. This change leaves the olive fallback until activation. Live has different interface art. These comparisons concern the ground only.

A timed Studio run used new uncached Chrome profiles, one warmup pair per tier, then six alternating pairs per tier. Low ready medians were 1,176 ms off and 1,181.5 ms on. High was 1,224.5 and 1,233 ms. The paired deltas ranged from −36 to +21 ms Low and −16 to +19 ms High, with medians +8 and +4 ms. Both signs occur at each tier. All 28 loads had the same 71 normalised subresource paths within tier through the post-ready sample and zero strip requests. In 27 loads 65 started by ready. One enabled Low load had 61 then four ordinary south requests just after ready. Enabled JavaScript added 35,485 uncompressed bytes per tier. This loopback timing does not price their download on a slow link.

## Failed coverage and Follow

With the pair unavailable, Follow holds only during preparation. A Gold train drawn at z −6400 that passes z −6600 with its last car beyond the board ends as outside. Removing the failed-state check in holdFollow left all three regression cases (503, 410 and budget refusal) in drawn. Restoring it passed all three. The focused run passed 230 tests with one skip and TypeScript passed.

In camera-test Chrome at both tiers, HTTP 410 on /strip/v1/ with ?view=city&open=board left Retry visible and reached the ordinary board target (400, −2300) after its rows mounted. Show full board reached (400, −2700) without another pair request. Restoring access and pressing Retry reached (1250, −4900). A separate retired-pair check verified that an intervening southern move superseded the old intent.

Open review risk for the PR body. Opening Models while preparation waits for a section to leave can park the frames needed for the release. A pause over 15 seconds could cause a spurious Retry notice. This was not reproduced. Cancelling an in-flight release safely requires coordinating the shared driver and frame queue, so this patch leaves that lifetime unchanged.

## Final review checks

A northern camera link (200, −9300) with each strip fetch delayed 3.5 seconds reproduced the spurious failure notice on Map and Models at 942d9aff8. With the owner abort check and City generation guard neither exit posted that note. Removing the owner guard alone made the cancelled-opening unit test post one notice.

The room check includes all three colour jobs (1,333,440 bytes at eight times the pinned files). Available jobs charge synchronously before row admission resumes. A late file that cannot fit keeps its fingerprint and offers Retry. The ledger test fills the remaining Low budget, refuses the late east job, releases the charge and succeeds on Retry. A browser 503 for board colours kept the camera at (200, −9300), offered Retry and recovered all 24 areas with zero callbacks left. Downtown’s locally generated far boxes have no file colour job.

Low Studio Chrome, three fresh downtown openings per version, no strip requests. After 12.5 seconds, pause, force three collections and measure again after clearing the file and repaint maps in that disposable page. Median retained backing storage fell from 981,792 to 47,555 bytes. Median additional JS heap fell from 25,772 to 5,080 bytes. The original files accounted for 647,445 bytes. Now only their lengths and hashes survive, with the ring counts and heights needed to repaint walls. These are paired within-page release deltas, not a comparison of total scene heap. The final run used a fresh bake. Focused tests passed 232 with one skip, including the refusal and cancellation cases. TypeScript and the separate camera-test build passed.
