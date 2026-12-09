# A16 baseline-relative frame gaps

Owner is the A16 tooling worker. The coordinator owns the phone sweep and rollout.
The first physical A16 geometry baseline had 38.4 FPS and a 1,133 ms post-ready gap.
The old rule ended its repeat before it added any memory pressure.

The tool now logs `baseline-unstable` for a measurable baseline above the gap floor
and continues. A subsequent step is a cliff when its gap exceeds both twice its own
repeat's baseline gap and the configured floor, or when FPS drops below half its
baseline. Startup gaps are still reported separately. The default floor is 1,000 ms.

Use the [Air sweep commands](../perf.md#a16-memory-ceiling) for the next phone run.
No deployment or data rebuild is required for this tool change.
