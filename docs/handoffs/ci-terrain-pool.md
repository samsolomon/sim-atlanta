# Separate terrain test pool (#1188)

The Studio lead owns integration. Branch `samsolomon/ci-terrain-pool` starts
from `fa03b19c3`, the merge of #1189. That PR's two-worker web suite passed
five consecutive runs and averaged 473.30 s. Its fastest and slowest were
386.33 s and 576.92 s. The three-worker console-filter-only green took
389.87 s and the next attempt hit the worker RPC timeout.

CI runs `ground-bake.test.ts` and `approach-joints.test.ts` in a fresh
Vitest invocation after the regular release suite. The invocations share
the existing data, setup, fork pool type, and time limits, and each must
pass. Local test discovery stays the same. Local Vitest discovery found
514 files, divided into 512 regular files and exactly two terrain files
with no omissions or duplicates.

The draft tests three workers for the regular suite and two for terrain.
Report the sum of both web Vitest wall times on each fresh push, along
with the run ID and any worker RPC timeout. Keep the regular cap at three
only after five consecutive successful pushes of identical trees. If the
trial fails, restore two regular workers. No data generation, bake,
release rebuild, or deployment is needed for this change.
