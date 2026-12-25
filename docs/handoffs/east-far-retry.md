# East row retry · #1261

Tile worker, branch i285-east-far-retry from f8b26027e. The retry uses City's existing far-row scheduler. The first R16 failure still resumes the waiting handover. Three extra static requests per wanted row at most, shared by context and geometry. Retry delays start at one second and increase to two and four seconds. A busy scene may take longer.

To reproduce, open Low at 384 × 692, DPR 2.8125, `?view=city&clean=1&east=1&q=low&speed=0&t=2026-11-20T13:20:00-05:00&cam=2650,-6100,-90,53,540`. Fail only the first request for `/data/scene/placeholder/far/east-s1.bin.gz` with HTTP 503. After ten areas, call City lookAt at (1700, −6100), bearing 0°, tilt 12°, distance 3200 m. Compare the east side at nine seconds. Close the test tab.

The downtown transport fingerprint includes east-far.ts. Run `pnpm data:bake` and `pnpm build` together before the next regular release. No release in this task. The separate strip-study fallback belongs on the #1260 stack.
