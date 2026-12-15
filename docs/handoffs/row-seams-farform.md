# East far forms beside R16, and the bridge-fork loop

2026-12-14, branch `seams-farform`. Both changes are behind `?east=1`, except the yield in
`buildSurfaceTransport`, which every board passes through.

## What changed

- Low now makes the coloured far forms while R16 is mounted. Before, the east strip stood white
  until a row built. [Before](../log/seams-farform/before.jpg) and
  [after](../log/seams-farform/after.jpg), the same moment of the east walk.
- R16 still turns white when S1 replaces it (the foreground of the "after" still). That is option D.
- The clipping of bridge-fork faces against treads (`terrain/transport.ts`) yields every 64 faces
  and tests each tread's box once. East S8 has 2,193 faces and 1,624 treads; its longest step in
  Node went from 44 ms (Low) and 62 ms (High) to 6 and 7 ms. Output is byte-identical on all
  boards at both tiers, and for the S7 and S8 far decks (48 of 48 hashes).
- A new `test:perf` entry, `low-east-far`, holds all eleven rows' far forms (`&eastfar=all`,
  under `?perf`) on the full board.

Shared file: `terrain/transport.ts` (also edited by the viaduct and Gulch work).

## Studio figures

Full `test:perf`, head against `main` at `93faab0b1`, Low, MB. Ceilings: 210 geometry and geometry
peak, 370 settled heap, 400 peak heap.

| Entry | Geometry | Geometry peak | Settled heap | Peak heap |
| --- | --- | --- | --- | --- |
| low-east-walk | 188.2 (188.2) | 188.6 (188.5) | 343 (343) | 370 (370) |
| low-east-seams | 171 (171) | 200.7 (200.7) | 323 (322) | 351 (356) |
| low-east-far (new) | 140.7 | 140.7 | 345 | see the PR |

`low-east-walk-april` and `-july` fail on this run because they still expect only S3 resident,
the one-row rule that #968 replaced. Their file on `main` says the same, so they fail there too.
The other entries passed.

## A16 run sheet

Do not serve until the coordinator asks. Frozen builds on the Studio, each with its head in a
`.sha` file beside it: `~/Developer/ref/codex-batch/seams-build/a16/base-dist` (`main`) and
`pr1-dist`. From a checkout with `tools/device-gate.mjs`, on the machine the A16 is plugged into
(copy the two folders there if it is not the Studio):

```sh
d="$HOME/Developer/ref/codex-batch/seams-build/a16"
base='/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=bofa&east=1'
w="$base&motion=route:eastwalk"; s="$base&motion=route:eastseams"
for pass in 1 2; do for arm in base pr1; do
  python3 tools/perf-lock.py run --timed --name "A16 far forms $arm $pass" -- \
    node tools/device-gate.mjs --mode android --dist "$d/$arm-dist" --port 5306 \
    --output "$d/a16-$arm.jsonl" "$w" "$s"
done; done
```

Pass rule, `pr1` against `base`, medians of the two passes on each route:

1. All eight runs send a result and none reloads. A16 memory is the risk: the far forms are new
   beside R16.
2. FPS is no more than 3 lower.
3. The worst frame gap after `ready` is no more than 100 ms longer. On the seams route the gap
   before `area:east-s8` should get shorter.

Also watch: does R16 turning white behind the camera on the east walk show on the phone? If it
does, D is next.

## D: a coloured far form for R16 (measured, not built)

Run through the east rows' own encoder and form builder in Node:

| | R16 | East S8, for scale |
| --- | --- | --- |
| Download, gzip | 23.5 KB | 21.3 KB |
| Geometry merged / kept for re-merging | 0.55 / 0.47 MB | 0.48 / 0.42 MB |
| Map at 0.25 px/m, with mips | 0.71 MB | 0.42 MB |
| Form build, Node | 5 ms | 3 ms |

The bake already reads R16's masses for its white, so build time does not grow noticeably. Its
`context.json` (114 KB gzip) is needed to paint the map, and R16 has fetched it by then. Estimate,
not measured: 1 to 2 agent days for the bake file, a second map beside the east strip's, the
handover at unmount, a perf entry and the A16 run. R16's raised highway would be flat paint; giving
it decks is about one more day.
