# Mount profiling (branch mount-profile: measure only, never merge)

`?perf=run&mp=1` records main-thread time per phase and per frame (`web/src/core/mount-profile.ts`).
The run commands for the Galaxy A16 are on the Studio: `~/Developer/ref/codex-batch/mt-mp/A16-RUN.md`.
Studio-only results and context: `~/Developer/ref/codex-batch/reports/mount-profile.md`.

## Reading the results

Analyse on the Studio, from a checkout of this branch (`pnpm install` first), against the **same
dist the phone ran** (its source maps name the profile frames):

```sh
M=$HOME/Developer/ref/codex-batch/mt-mp
node tools/mount-profile/analyze.mjs $M/a16/timed.jsonl > $M/a16/timed.txt
node tools/mount-profile/analyze.mjs --dist $M/dist $M/a16/profiled.jsonl > $M/a16/profiled.txt
```

Keep the two apart: the profiler adds overhead, so take timings from `timed` and function names from
`profiled`. A run counts only if it reads `settled true` and `downtownBake adopted:true`, and an
east walk must list `sample mounts east-s1,east-s2,east-s3`.

- **Hitch tables:** frame gaps of 100 ms or more after ready. `median` and `worst` are per gap;
  `share` is of all gap time. a = decode, b = row build, c = object setup, d = GPU compile and upload.
  `main idle/<50ms` is gap time with no long task and no mark (GPU, compositor or short tasks).
- **Worst hitches:** the marks inside each of the longest gaps.
- **Mounts:** per section, fetch wall time, main-thread build ms and its longest step.
- **postWorst:** the five longest gaps after ready, comparable with the release gate's figure.
