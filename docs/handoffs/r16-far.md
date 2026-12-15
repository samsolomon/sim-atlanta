# R16 far form • 2026-12-15

Owner is the seam-r16-far worker. Integration belongs to the City coordinator.
Code a95bca4ba targets main cb781fdb9 after #991. The tested build is
bc0beec5a against main 7149ae8d1 after #990. Git range-diff shows an identical
patch after rebase. No stream/ edits.

The east loader keeps R16's two meshes separate from the eleven rows' merged pair.
A fast crossing waits for an outstanding load and rechecks permission before
unmounting. A missing file or a five-second fetch timeout falls back to white.
The highway is painted flat. Run `pnpm data:bake` and rebuild the web bundle.
The source data is unchanged. No deploy or merge without coordinator approval.

## Studio results

The [before](../log/r16-far/before-028.jpg) and [after](../log/r16-far/after-028.jpg)
captures are 45.63 and 45.73 seconds into the page. The [next before](../log/r16-far/before-029.jpg)
and [next after](../log/r16-far/after-029.jpg) show the last edge after S1 mounts.
These are Low mobile Chrome renders. The main capture used the browser's downtown
street fallback. The timed runs used fresh downtown bakes on both sides.

The compressed file is 24,064 bytes. The bake, release tests and build passed.
Studio logs and frozen builds are in `~/Developer/ref/codex-batch/r16-d`.
Figures in MB show D / main. The full far case includes hidden R16 and 11 east rows.

| Low | Geometry | Peak geometry | Settled heap | Peak heap |
| --- | --- | --- | --- | --- |
| Walk | 188.9 / 188.4 | 189.2 / 188.8 | 344 / 343 | 366 / 370 |
| Seams | 171.5 / 171.5 | 200.9 / 200.9 | 324 / 324 | 354 / 355 |
| Far | 141.7 | 141.7 | 347 | 347 |

The full suite failed April and July at 367 MB peak heap against their 355 MB
limit. Main also failed at 366 and 367 MB respectively. High visit reached 98 programs on both builds. No R16 far builder appeared among the
14 longest tasks in the 4× CPU slowdown walk profile (`proftwo.json`).
This profile cannot rule out a shorter task over 50 ms.

## A16 • wait for the coordinator

Use the same two passes and thresholds as [the east walk](row-seams-farform.md#a16-run-sheet).
Confirm the adjacent .sha files before testing. Watch the foreground when S1
replaces R16, and watch for a stall or white flash.

```sh
root="$HOME/Developer/ref/codex-batch"
url='/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=bofa&east=1'
for pass in 1 2; do
  for arm in base d; do
    dist="$root/r16-d/d-dist"
    if [ "$arm" = base ]; then dist="$root/r16-d/before"; fi
    python3 -I "$root/perf-lock.py" run --timed --name "A16 R16 $arm $pass" -- \
      node tools/device-gate.mjs --mode android --dist "$dist" --port 5306 \
      --output "$root/r16-d/a16-$arm.jsonl" \
      "$url&motion=route:eastwalk" "$url&motion=route:eastseams"
  done
done
```
