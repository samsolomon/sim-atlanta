# R16 far form • 2026-12-15

Owner is the seam-r16-far worker. Integration belongs to the City coordinator.
#1001 merged at 1b238c5b7 and passed the coordinator's A16 gate. The follow-up
on `samsolomon/r16-ready-hitch` changes documentation only. No device rerun
or release hold is needed for this investigation.

## First hitch after ready • 2026-12-15

**Leave the R16 handover alone.** On the A16 the largest gap immediately after
`ready` grew from 722 and 667 ms to 778 and 934 ms. The Studio profiles did
not reproduce that difference. None of the five D runs even requested the
far file during the first four seconds after ready.

| Low east walk | Five gaps in run order (ms) | Median (ms) |
| --- | --- | --- |
| Before #1001, cb781fdb9 | 317, 300, 300, 283, 283 | 300 |
| With #1001, 1b238c5b7 | 300, 283, 300, 300, 283 | 300 |

Each number is the largest consecutive animation frame timestamp gap that
started in the `ready` phase, as in the device gate. In all ten runs this
was also the largest gap in the first two seconds. The gap began 94–124 ms
after ready. In the five D profiles, 62–65% of samples between the two
frame callbacks included Three.js `setProgram`, including 42–45% in
`WebGLProgram.onFirstUse`. These are nested samples. They point to shader
setup as a place to investigate on the phone. They cannot tell us why the
two phone runs differed.

In the extended D run the gap ended at +415 ms. The detailed R16 board
mounted at +26,634 ms. The far file request started at +33,089 ms,
triangulation ran at +33,110–33,125 ms, and the separate map and mesh
setup ran at +33,135–33,152 ms. Deferring either would miss the hitch by
over 32 seconds. The capture script read `area:east-s1` at 69,380 ms and
`ready` at 4,698 ms from the phase log (`run.log`, D run 1). It then took
[this still](../log/r16-far/ready-profile-s1.jpg). R16 remains in colour in
the foreground. The overlay still shows the preceding LOD swap.

### Reproduction and evidence

Studio scratch directory `~/Developer/ref/codex-batch/r16-hitch` holds
`run.sh`, `ready.mjs`, `analyze.mjs`, the ten raw profiles (`base1.json`
through `base5.json` and `d1.json` through `d5.json`) and `analysis.txt`.
Run `node analyze.mjs d*.json base*.json` there to read the saved profiles
without a browser. Each arm used a separate downtown bake, unminified Vite
build and fresh Chrome launches at 384 × 692, DPR 1, 4× CPU slowdown and
1 ms sampling. The pairs alternated which build went first. Only the D
scratch copy added timing marks around far loads, geometry and map setup.
The route was `/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=bofa&east=1&motion=route:eastwalk`.

## Original implementation

Code a95bca4ba targeted main cb781fdb9 after #991. The tested build was
bc0beec5a against main 7149ae8d1 after #990. Git range-diff showed an identical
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

## Original A16 run sheet • passed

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
