# #1276: smaller R16 build steps

**Branch:** `samsolomon/gc-1276-units`, from main `1d15fd902`. Refs #1276. Draft, not for R78.

**Next action:** the coordinator pushes and opens the draft PR, runs the full timed `pnpm test:perf` once R78 is done with the lock, then arranges the A16 run with the units kit.

## Why
On the A16, coming back to R16 could freeze the app for 172 ms or more. V8 marks its heap in small steps that follow allocation, and a frame can only end where the build yields. One large build step could collect 27 marking steps before the frame could end.

## What changed
- The R16 rebuild, and the traffic rebuild just after it, yield more often. Nothing is reordered, so the shapes are the same.
- Several steps also make less garbage: face normals, nearest point on a track, signals, traffic lanes and lowered ground vertices.
- A build dropped part way now frees what it made. `LatestBuild` closes the build it stops, and transport does all its yielding before it registers a mesh.
- No new programs, textures or meshes. Nothing visible changes.

## Results
| Studio, 4x CPU, Low | Before | After |
|---|---:|---:|
| Steps in the R16 rebuild | 18,038 | 25,925 |
| Steps over 1 MB, rebuild plus the 3 s after it | 140 | 18 |
| Steps over 8 ms, same span | 12 | 1 |
| Wait for R16 to return | 8.27 s (7.98 to 8.34) | 8.07 s (8.03 to 8.28) |
| Mesh hashes, Low and High | | identical |

"Before" is main `1d15fd902`. The wait is the median of six plain joins per side, alternating, on `9199b5f86`, one small table change before the final code. The step counts are medians of three profiled joins per side on `2eafcbd01`. V8's heap counters move in lumps, so the over-1 MB count varies: 138 to 144 before, 16 to 22 after.

The hashes cover 744 meshes on Low and 783 on High. Rain and snow are left out: they are placed at random on every load. An early version made the wait 0.6 s longer, because frames stopped overrunning their budget. Saving ground work and merging the tiniest steps won that back.

**Still over a limit:** the target was none, and a few remain. The over-8 ms ones change from run to run: ground edges (up to 9.7 ms), grade cuts (11.3 ms) and one landmark, Shepherd Center (9.2 ms). The over-1 MB ones are mostly 1.0 to 1.5 MB, and the largest was 2.9 MB (grade cuts).

## Checks
- New tests in `web/src/city/r16-build-units.test.ts` count the work between yields. Others cover dropped builds and stepped traffic lanes.
- Codex reviewed it four times, with two rounds of fixes. Four problems are fixed: two leaks when a build is dropped, a missed yield, and a test that skipped its last step.
- **Open from the last review:** `cuttingYieldsSteps` in `terrain/cutting.ts` prepares a whole track run before its first yield, so a very long run would be one long step. On R16 it reached 0.7 MB and 2.4 ms at most in three runs, inside both limits.
- `pnpm test:release` passes (3,165 web, 32 Rust and 31 worker tests), and so does `pnpm build`.
- Memory ceilings hold, and none was raised. `low-r16`, `low-r16-stay` and `low-r16-visit` read within 1 MB of main. `low-r16` is over its 340 MB heap target on both: 346 on main, 347 here. `low-east-walk` read 336 MB after GC and 358 at peak; `high-east-walk` read 422 and 444.
- `follow-north.test.ts` can fail with `early: 1` when R16 is asked for early. Main does it too: 1 of 6 runs, against 0 of 6 here.
- `christmas-midnight` and `city-snow` both ask for port 5173, so they can fail when run together. Both pass on separate ports (`CITY_CHRISTMAS_PORT`, `CITY_SNOW_PORT`).
- **Not run:** the full timed `pnpm test:perf`, because R78 has the lock first. The memory rows above ran untimed. No phone run yet.

## Deploy
Touches `web/src/terrain`, so the ground bake goes stale: run `pnpm data:bake`, then rebuild `web/dist` and deploy.

## Not fixed here
In one of the 72 phone collections read so far, V8 ended marking early and marked the whole heap in one 277 ms pause. Smaller steps cannot prevent that. The option to rebuild R16 off the main thread is sized separately for Sam.
