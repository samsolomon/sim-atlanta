# Mount profiling (branch mount-profile: measure only, never merge)

`?perf=run&mp=1` records main-thread time per phase and per frame (`web/src/core/mount-profile.ts`).
The run commands for the Galaxy A16 are on the Studio: `~/Developer/ref/codex-batch/mt-mp/A16-RUN.md`.
Studio-only results and context: `~/Developer/ref/codex-batch/reports/mount-profile.md`.

## Build cap A/B (50 against 25 ms)

Package and run sheet: `~/Developer/ref/codex-batch/mt-mp/mount-remeasure/`. One-page table from its
results directory (no install needed):

```sh
node tools/mount-profile/ab.mjs RESULTS_DIR > table.md
```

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
  `share` is of all gap time. Rows:
  - `a decode`: JSON parse and grid transforms.
  - `b build`: section build steps (rows, King Memorial, Sweet Auburn).
  - `c setup`: adding a built section to the scene (mounted callback, connect, trees, north ghost).
  - `unmount`: removing a board.
  - `one-off deferred`: east rail and its MARTA alignments, once after ready.
  - `d compile` / `d buffers` / `d textures` / `d prewarm js`: GL calls and the prewarm step around them.
  - `other sliced`: sliced work outside section builds (traffic, far ground, house tiles, parks); see
    the per-step table above the hitch tables. Its totals include boot work before ready.
  - `draw+gl`, `render js`, `update js`: the ordinary frame.
  - `unmarked busy`: inside a long task, under no mark.
  - `no mark/longtask`: neither. **Don't read it as idle**: in the one gap checked against its CPU
    profile the main thread was busy throughout, in unmarked tasks too short to count.
- **Overhead:** before trusting shares, compare the marks-off run (no `mp=1`) with the marked ones on
  fps, gap count and gap total. Every GL call is wrapped, which may cost more on the phone.
- **Worst hitches:** the marks inside each of the longest gaps.
- **Mounts:** per section, fetch wall time, main-thread build ms and its longest step.
- **postWorst:** the five longest gaps after ready, comparable with the release gate's figure.
