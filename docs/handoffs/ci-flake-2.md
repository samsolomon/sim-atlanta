# Vitest worker RPC timeout recurrence (#1188)

The Studio lead owns integration. The fix branch is `samsolomon/ci-flake-2`
from main `f074335f1`. The diagnostic branch is
`samsolomon/ci-flake-2-rpc-probe` at `9e3af366f`.

The landmark footprint audit built every committed board in both tiers in one
synchronous test. Across 13 December 20 RPC timeout attempts, it took
60.44–74.78 s. Across the five green runs below it took 49.63–51.64 s.
Vitest 3.2.7 sends `onTaskUpdate` before entering the test body. If the
body runs past the 60 s birpc deadline, the fork can process the expired
timer before polling for the main process's reply. Vitest surfaces the
retained rejection at the end of the suite. The audit's own 600 s deadline
is independent.

A single-fork local run reproduced the error with a 6 s diagnostic deadline.
Main replied in the same logged millisecond; the fork handled the reply
16.30 s later, after the expired timer. All assertions passed. Yielding
before each board build passed the same diagnostic in 16.00 s. The largest
sampled heartbeat gap, including the 0.5 s sampling interval, fell from
16.75 s to 3.52 s. The fix preserves both tiers, every board and all
assertions. Neither timeout is changed by the fix.

Other suspects measured in the same single-fork probe included the
connector lane reference loop (4.99 s locally, 24.76 s in CI) and the
two ground step tests (4.32 s together locally, 17.22 s together in CI).
Section steps took about 15.6 s locally and 78.47 s in CI across five tests.
Its two longest CI tests took 33.85 s and 37.47 s and yield at measured
build steps. The footprint audit was the only individual test over 60 s
in the recurrence.

The diagnostic workflow logs fork-to-main round trips, worker loop stalls
and verbose test completions. It raises the deadline to 180 s for
`onTaskUpdate` alone. A reply reaching the fork after 60 s is diagnostic
evidence even if the branch passes. Keep the diagnostic commit separate.

## CI since 17:03 UTC on December 20

Web wall time sums the regular and separate terrain invocations when both
ran. Files are the last visible completion per invocation. The default
reporter does not identify the fork that timed out.

| CI run and attempt | Head | Conclusion | Web wall | onTaskUpdate error | Last logged file |
| --- | --- | --- | ---: | --- | --- |
| [50654126870](https://github.com/samsolomon/sim-atlanta/actions/runs/50654126870) (1, main) | `2915e6691` | Success | 401.89 s | No | ground-steps, ground-bake |
| [50663348426](https://github.com/samsolomon/sim-atlanta/actions/runs/50663348426) (1) | `b7d8de980` | Success | 406.42 s | No | ground-steps, ground-bake |
| [50666711280](https://github.com/samsolomon/sim-atlanta/actions/runs/50666711280) (1) | `d14e00d51` | Success | 401.05 s | No | ground-steps, ground-bake |
| [50667391423](https://github.com/samsolomon/sim-atlanta/actions/runs/50667391423) (1) | `47d3efc60` | Cancelled | ~94 s elapsed | None observed | buses |
| [50667768943](https://github.com/samsolomon/sim-atlanta/actions/runs/50667768943) (1, main) | `f074335f1` | Success | 405.08 s | No | ground-steps, ground-bake |
| [50667817248](https://github.com/samsolomon/sim-atlanta/actions/runs/50667817248) (1) | `60e45ebf4` | Cancelled | No web invocation | None observed | — |
| [50667817726](https://github.com/samsolomon/sim-atlanta/actions/runs/50667817726) (1) | `60e45ebf4` | Success | 396.53 s | No | ground-steps, ground-bake |
| [50668085491](https://github.com/samsolomon/sim-atlanta/actions/runs/50668085491/attempts/1) (1) | `c3051e559` | Failure | 450.29 s | Yes | ground-steps |
| [50668085491](https://github.com/samsolomon/sim-atlanta/actions/runs/50668085491/attempts/2) (2, external rerun) | `c3051e559` | Pending at snapshot | — | Pending | — |
| [50669567876](https://github.com/samsolomon/sim-atlanta/actions/runs/50669567876) (1, diagnostic push) | `9e3af366f` | Pending at snapshot | — | Pending | — |

Read the diagnostic timings and check the draft head against normal CI before
merge. The local A/B reproduced and removed the failure mechanism. The
15-fresh-push alternative remains unmeasured.
