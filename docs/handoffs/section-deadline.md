# Progress watchdog for neighborhood section reads

Refs #1275, related #1261. Branch `samsolomon/section-deadline`, from `4eb0427c6`. The code is at `e2423cc73`. Next: the Studio lead reviews it, opens the draft PR and decides on `test:perf`.

A section file that stopped mid-download never settled, so the neighborhood stayed white with no notice. Now 30 s without a byte ends the wait, and the existing "Could not load…" notice appears with Retry. There is no new UI, text, shader program or texture.

![A stalled file before, after, and after Retry](../log/section-deadline/01-stall-before-after.jpg)

## How it works

- `web/src/core/read-watch.ts` counts seconds without data. One watch covers a section's `ground.json`, `ground.i16` and `context.json`, and a chunk of any of them starts the count again. At 30 s it aborts the fetches and rejects the reads itself.
- **Why 30 s:** TCP resends a lost packet about 1, 3, 7 and 15 s in, so 30 s of silence means four resends in a row went unanswered. This is reasoning, not field data. A slow file that keeps arriving has no time limit.
- It counts one-second ticks, not wall time, so a phone that slept mid-download isn't failed the moment it wakes.
- **Checksum:** `crypto.subtle.digest` can't be aborted, so the wait is bounded by the same 30 s and a late result is ignored.
- **Neighborhood outlines (`core/places.ts`):** every section and the place card share one read, so one stall used to hold up every section. Now the waiting callers go on without outlines, as they already did after a failure. The next caller, Retry included, starts a fresh read. This also applies when the first read fails outright.

## Not covered

- King Memorial, Sweet Auburn and City's own start-up files have separate loaders with no deadline.
- Brookwood Station, Brookwood South and R16 also wait for a code chunk (`import('./brookwood')`), which can't be aborted.
- The optional ground bake and cut patch reads in `sections.ts`. No visitor reads them today. Watch the patch read if `CUT_SITES` gets an entry.

## Checks

- **Stalls:** `stalled-read.test.ts` and `places.test.ts` add nine tests. Eight are red on the old code, each run on its own: `context.json`, `ground.i16` and `ground.json` stalling (each then recovers through Retry), a server that never answers, a checksum that never returns, the shared outlines stalling, and the outlines being read again after a stall or a failure.
- **Slow file:** the ninth sends a piece every 20 s for 160 s and must not be failed. The old code has no limit, so it passes there. It is red if the limit covers the whole download instead of the silence.
- **Real browser:** Chrome on dev servers of the old and new code, Low, with half of `north-band/context.json` sent and then nothing. Old: no notice after 36 s. New: "Could not load the north section." with Retry at 29.9 s, and the connection closed. Retry made one new request and the section loaded.
- **Normal loads:** old and new code made the same 67 requests in the same order and built byte-identical geometry, transforms and names for all 22 areas, on Low and High, from the staged data. King Memorial and Sweet Auburn were bare stand-ins for S9 and S10 to join.
- **Cost:** reading the largest section's `context.json` and `ground.i16` took a median 79.3 ms, against 78.2 ms before (Chrome, 6x CPU slowdown, 40 alternating pairs, about 62 chunks per load from a local server). No phone was measured.
- **Suites:** Rust, pipeline (strict), worker, type check and `pnpm build` pass. The web suite ended with 3,118 passed and 4 failed. All four were browser tests that couldn't start because port 5173 was in use. Given separate ports, all four passed; the snow test needed a second rerun because Chrome didn't start.
- After those runs, `e2423cc73` changed only a comment and the new tests' waits. The type check, the app build and the affected tests passed again on it.
- `test:perf` and an iPhone or A16 run were not done. The review charter lists `test:perf` for loading code.

## Release

No data source or format changes. Any `web/src` edit makes the baked downtown streets stale, so run `pnpm data:bake`, then rebuild `web/dist`. It rides the next release with its A16 gate.
