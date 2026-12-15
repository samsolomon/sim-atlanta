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

Each side of a road repair now takes three frames: its own roads, both rows' roads, then the
compare, with the paint onto the board's canvas in a fourth.

## Seen and measured

[S1/S2, walking](../log/seams-edge/walk.jpg) and [close](../log/seams-edge/top.jpg): the long line
is gone. Close up, short breaks remain where a pale kerb and a path cross the edge. The line at
S8/S9 is gone too. The S6/S7 trail view and the S9/S10 lane view look the same as `main`: the
lane view shows no line on either, and at the trail two deck ends and a faint step in the ground
stop at the row edge on both.

Browser profile of `route:eastseams` at 4x (unminified build of this head): the repair still adds one
50 ms task (`healEastSeam`, 100% self, between `area:east-s4` and `area:east-s5`). Splitting the paint
step into its own frame moved it from 51 to 50 ms, so the cost is in the compare loop or in the
read-draw-read of the board canvas, which are still one step. It is no longer than the 58 ms
`healEastSeam` task the existing x=1800 repair already adds on `main` at R16. The other long tasks
(170 ms S8 build, 52 ms S7 build) are the same on `main`; the S8 one is #990's.

Full `test:perf` on this head (on `main` 1c180690d): every entry within its ceiling except
`low-east-walk-april` and `low-east-walk-july`, which expect unmounts `r16, east-s1, east-s2` and got
`r16, east-s1`: the old residency this branch's budget file still holds, fixed on `main` by #995.
Low east walk geometry 188.4 / peak 188.8 (210), heap 344 / peak 371 (370 / 400); low east seams
171.5 / 200.9, 324 / 356; high east walk 275.8 / 277.6 (300), heap 452 / peak 454 (460 / 460, so
little room). No late compiles (Low 81 programs, High 97). Log: `farform/perf-pr2.log` in the build
scratch folder.

## A16 run sheet

Do not serve until the coordinator asks. Frozen builds, each with its head in a `.sha` file beside
it: `~/Developer/ref/codex-batch/seams-build/a16/base2-dist` (`main` at `1c180690d`) and
`pr2-dist`. Run as in [the far forms sheet](row-seams-farform.md) (from #990) with `pr2` in place
of `pr1` and port 5306:

```sh
d="$HOME/Developer/ref/codex-batch/seams-build/a16"
base='/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=bofa&east=1'
w="$base&motion=route:eastwalk"; s="$base&motion=route:eastseams"
for pass in 1 2; do for arm in base2 pr2; do
  python3 tools/perf-lock.py run --timed --name "A16 row edge $arm $pass" -- \
    node tools/device-gate.mjs --mode android --dist "$d/$arm-dist" --port 5306 \
    --output "$d/a16-edge-$arm.jsonl" "$w" "$s"
done; done
```

Pass rule, medians of two passes per route: every run sends a result and none reloads; FPS no more
than 3 lower; the worst frame gap after `ready` no more than 100 ms longer. By eye: the line where
S1 meets S2 is gone.
