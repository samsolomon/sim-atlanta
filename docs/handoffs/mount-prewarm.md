# Compile a row's shaders before it mounts

Owner: mount-prewarm agent (Studio). Branch `mount-prewarm`, from main at `8b7e17f4d`, for
release 46. Status: PR open, not merged. **No A16 numbers yet**; the phone run is waiting.

## What changed

Row mounts never went through `prewarmer.upload()`: only the arterial cars did. A built row went
straight into the scene, so a row in view compiled its new shaders in the frame that also uploaded
and first drew it, and a row out of view compiled them from the prewarm rescan 500 ms later.

Now `addSection` waits on `mosaic.beforeMount` before a built section joins the board
(`prewarmer.compileAhead`, `core/prewarm.ts`): one object per uncompiled material is drawn into the
4x4 scratch target, with the area attached only for that draw and its scenery clipped as it will be.
A frame stops at the first new program. R16 waits a second time for the structures its seam steps
add. The wait starts only once the boot prewarm has finished.

Nothing links in the background: the A16's Chrome has no `KHR_parallel_shader_compile`
(coordinator's check). A program still costs what it costs; it now has its own frame.

## Results (Studio only; the A16 compiles about 3x slower)

- Programs: the same set by cache key as base in both probe routes; counts unchanged in `test:perf`.
- Mount frames from Midtown south through R16 link no program (base: 1 to 5 each).
- Studio 6x, four runs per build, "Show full board" pressed: the `midtown-upper` mount gap
  117–150 ms → under 100, Brookwood south 0–100 → under 100, R16 133–183 → 117–133.
- Cost: each section waits 150–570 ms before it mounts. The last row lands about 1–3.5 s later
  (`low-north` `lastAreaMs` 30.0–30.1 s → 30.6–31.3 s). Time to ready is unchanged.
- Early "Show full board" (0.4 s after ready): not improved, 350–400 ms on both. Its programs are the
  boot backlog, all in view at once; spreading them would mean delaying the reframe.
- Tap 6 s after ready: no gap over 100 ms but one, on base. It was already cheap on the Studio.
  The phone run answers this.
- `test:perf` passed with no retries at `730d29934`: High 95 programs, board 93, High night board
  478 draws, Low east-walk peak heap 350 MiB (base 350), Low geometry at most 185.5 MiB.
- Matched stills (High, settled, grade off): base against head differs no more than base against
  itself at R16, Brookwood, Midtown upper and the full board (`docs/log/mount-prewarm/`).

## Phone run

`~/Developer/ref/codex-batch/mt-mp/mount-prewarm/` on the Studio: `A16-RUN.md` and
`mount-prewarm-a16.tar.gz`. Part 1 is this change's gaps. Part 2 is the coordinator's default-view
check and the #950 `gl_FrontFacing` isolation (a suspect only; this PR does not touch it).

If the `1.5s before` gaps are as long as the old mount gaps, the change only moved the stall and is
worth less than its slower fill.

## Left alone

- King and Sweet Auburn mount through `mosaic.mount`, not `addSection`, and still compile as before.
- Buffers (8–14 MB a row) still upload in the mount frame.
- `AHEAD_STEP_MS` (8) trades fill time for frame time if the phone's fill is too slow.

No terrain change, so no `data:bake` beyond a release's usual one. Web rebuild and redeploy.
