# Vitest worker RPC timeout (#1188)

The Studio lead owns integration. Branch `samsolomon/ci-flake` starts from main
`20c85d115`. The tests capture expected terrain failures from the synthetic
HTTP fixtures and verify the retry case emits one warning. The shared Vitest
setup filters four per-board informational counters before they reach worker
RPC. Other warnings, errors, and suite time limits stay intact.
No visual change or release data generation, bake, or rebuild is needed.

| Main CI run | Web wall | Vitest test time | Full log lines |
| --- | ---: | ---: | ---: |
| [Dec 19 green / #589](https://github.com/samsolomon/sim-atlanta/actions/runs/50547083186) | 380.94 s | 912.21 s | 6,935 |
| [Dec 20 green / #1164](https://github.com/samsolomon/sim-atlanta/actions/runs/50574166619) | 385.77 s | 924.77 s | 6,947 |
| [Dec 20 flake / #1163](https://github.com/samsolomon/sim-atlanta/actions/runs/50576676175) | 561.67 s | 1,367.02 s | 6,941 |
| [Dec 20 green / #1166](https://github.com/samsolomon/sim-atlanta/actions/runs/50577852830) | 373.42 s | 894.56 s | 6,987 |
| [Dec 20 flake / #1170](https://github.com/samsolomon/sim-atlanta/actions/runs/50602413010) | 573.67 s | 1,385.55 s | 6,957 |
| [Dec 20 green / branch base](https://github.com/samsolomon/sim-atlanta/actions/runs/50637414012) | 381.35 s | 912.74 s | 6,982 |

Counts use `gh run view <id> --log | wc -l`. #1163 added the route-interval
sweep and is the first observed Dec 20 failure on main. Its new file took
2.90 s in that failure. The sections test alone went from 37.30 to 55.14 s
across the same runs and back to 36.42 s on the next green. All six runs
logged six terrain-unavailable messages each. The timing jump spans the
suite and the separate bake run. The evidence points to runner-wide
slowdowns, with #1163 adding a small amount of work. The root cause of the
slowdown is unverified.

Use the draft PR to track the final head and five green CI attempts. After
each green, run `gh run rerun <id>` and record the attempt and job ID.
GitHub retains the workflow run ID across reruns. Use the first green's
full log and the branch base above for the before-and-after numbers.

The console-filter-only head `fe51f150a` passed attempt 1 in 389.87 s with
4,253 log lines (job 156257847897), then failed with zero failed tests and
one worker RPC timeout in 558.12 s with 4,220 lines (job 156261047543).
Both attempts are under workflow run 50640011814. The CI workflow now caps
Vitest at two workers. Compare its green web wall times with the 389.87 s
green at three workers and track the 15% target (448.35 s). Stop if the
capped head shows the same timeout and use the slowest files from its log
to propose a pool split.
