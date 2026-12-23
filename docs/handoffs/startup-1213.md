# Startup slices · Refs #1213

The startup worker owns `startup-1213-slices` from `c9ecb1ee3`. The Studio lead owns integration. The earlier bridge-only experiment remains on a separate local branch. Run `pnpm data:bake`, `pnpm build` and redeploy together. Terrain source changes invalidate the transport fingerprint.

Compare cold loads in ABBA order, Low at 384×692, 13:20 Eastern on 20 November 2026, speed zero, `open=bofa` and `cam=1795,1170,-90,53,430`. Count every frame gap starting in the first 40 seconds after colour, including the one crossing the end. Keep traces private. Use a new localhost test tab per load and close that tab in finally.

The 6× Studio opening median colour was 5,483 → 5,469 ms. Cherokee colour was 5,416 → 5,488 ms and its S11 request was 5,522 → 5,569 ms. Across the two views, gaps over 100 ms fell from 16 to 7 and gaps over 150 ms from 2 to 1. No compileAhead timeout. The last row arrived about 0.55 s later at the opening and 0.84 s later at Cherokee. The clock and frame targets remain open.

We sampled V8 allocations at 64 KiB intervals including collected objects, one run per arm per view on unminified builds. Both reached Brookwood Station. Estimated cumulative allocation was 7,114 → 7,079 MiB at the opening and 7,584 → 7,608 MiB at Cherokee. No consistent reduction. The transport builder alone accounted for about 1.1–1.2 GiB per load. Keep the device timing check separate from both CPU and allocation profiling.

The numbers above describe the three-way experiment. On the A16 it reduced the count over 150 ms from 31 to 16 across two ABBA comparisons. The worst Cherokee gap still reached 433 ms. In a separate traced run, a 333 ms task at +474 ms spent 332 ms in the idle callback for bridge supports. The final branch adds the pier search pauses to the three-way change. Check the PR for the integrated readings. Keep #1213 open for the remaining stalls.

One cold Cherokee run on `356cc55a2` produced no result by 121 seconds. The meter waits for the reveal and then for real animation frames. It never waits for the bridge supports. Frame and message yields now have one-second timer fallbacks. Idle placement and uploads have four-second limits. A frozen event loop can still pause both paths. Check the PR for the rerun and keep the measurement deadline separate from these job deadlines.

The six Cherokee retries on `356cc55a2` all finished. The timeout guards came later. So did the pending camera fix for Midtown. On stock, deferring the first distance check of the 13,752-triangle deck past the jump reproduced 1,531,923 triangles at 77 calls and 82 programs. Sampling the clamped camera before moving preserves its 8,142-triangle far form at 671 m. Keep the normal near/far hysteresis and the 1,528,000 ceiling.
