# The line where two east rows meet

2026-12-14, branch `seams-edge`, behind `?east=1`. Two causes, both at the shared z edge:

- **Road ink.** Each row's ground map paints only its own road runs, cut at the edge. The x = 1800
  repair (`city/east-seam.ts`) now runs on row-to-row edges too, painted in the neighbour's row
  styles (Eastside Trail at S6/S7, Hulsey lanes at S9/S10). It paints one strip per task.
- **Light.** Each row's ground mesh computes its own normals at the edge. Built rows now share
  their rim normals (`city/north-seam-ground.ts`, the R16 helper with the edge passed in), and get
  their own back when one unloads. The rim pass finds its triangles by flag now: 4.2 ms cold and
  0.7 to 1.1 ms warm in Node for two Low rows, from 5.4 and 1.2 to 1.6 ms, same normals.

It is not a height step (shared-edge heights are identical) and not the skirt walls.

## Not measured yet

Long tasks in a browser. The rim pass on a row pair showed as 72 to 88 ms at 4x throttle in the
R16 profiles before the flag change. Read `area:east-*` neighbours in an A16 or profile run.

## A16 run sheet

Do not serve until the coordinator asks. Frozen builds, each with its head in a `.sha` file beside
it: `~/Developer/ref/codex-batch/seams-build/a16/base-dist` (`main` at `26a82eb80`) and
`pr2-dist`. Run as in [the far forms sheet](row-seams-farform.md) (from #990) with `pr2` in place
of `pr1` and port 5306:

```sh
d="$HOME/Developer/ref/codex-batch/seams-build/a16"
base='/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=bofa&east=1'
w="$base&motion=route:eastwalk"; s="$base&motion=route:eastseams"
for pass in 1 2; do for arm in base pr2; do
  python3 tools/perf-lock.py run --timed --name "A16 row edge $arm $pass" -- \
    node tools/device-gate.mjs --mode android --dist "$d/$arm-dist" --port 5306 \
    --output "$d/a16-edge-$arm.jsonl" "$w" "$s"
done; done
```

Pass rule, medians of two passes per route: every run sends a result and none reloads; FPS no more
than 3 lower; the worst frame gap after `ready` no more than 100 ms longer. By eye: the line where
S1 meets S2 is gone.
