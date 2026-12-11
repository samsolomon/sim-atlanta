# Handoff: split the repeat big mount steps (release 46)

Branch `mount-brookwood`, base `8b7e17f4d`, code at `868a9a331`. Owner: the mount-brookwood worker.
**Next:** the City coordinator runs the A16 package; merge waits for the coordinator's go.

## What changed

- `brookwoodGrid` is a generator that yields after each grid row and runs under the frame budget
  (no Web Worker). The track bed is worked out once per column and the segment list once per row.
- The North Line's GTFS path matching, profile and guideway yield as they go, and the line starts
  in a step of its own, apart from the end of the station row's build.
- `inMappedTunnel` tests a way's bounds before its segments (`northGhost` and follow use it).
- Not done: Midtown upper `board`. Its median on the A16 is about 62 ms, like other rows (167 ms was
  one run), and it is canvas painting in `terrain/model.ts`.
- `SHARE.idleMaxMs` and `web/src/city/stream/` are untouched.

## Output is unchanged

A temporary dump test hashed base and branch on the staged rows, both tiers: the graded ground
bytes of Brookwood south, station and R16, the North Line draft profile and every mesh attribute,
the ghost alignment with and without a mouth, and `inMappedTunnel` on a 3 m lattice at three
reaches. All identical. `city/mount-steps.test.ts` keeps the check on synthetic input, against
copies of the old grid and tunnel loops.

[Matched stills](../log/mount-brookwood/matched.jpg), grade pass off, clock held. Outside the UI,
Low differs on 0, 0 and 192 pixels (none by more than 32 levels). High differs by the same amount
as two captures of the base build do (1, 6 and 26 pixels over 32 levels against 1, 8 and 21).
The view above the Midtown tunnel shows no ghosted train; the ghost alignment is covered by the
hashes only.

## Studio numbers (6× CPU throttle, not phone numbers)

Medians; cold route n=3 per side, R16 n=2, alternating. The Studio under-reads GPU compile about 3×.

| Cold route | before | after |
| --- | ---: | ---: |
| `brookwoodGrid`, most in one frame, ms | 84 | 11 |
| `brookwoodGrid`, total, ms | 160 | 25 |
| North Line, most in one frame, ms | 110 | 33 |
| `northGhost`, most in one frame, ms | 84 | 37 |
| gap time from ready to the station row, s | 2.9 | 2.6 |
| gap at the station mount that holds `northGhost`, ms | 183 | 150 |
| ready to the station row, s | 24.4 | 25.8 |

That last gap is still there; most of the rest of it is the station's mounted callback (65–75 ms).

R16 route: gap time 3.5 → 2.7 s, gaps of 100 ms or more 27 → 20.5, ready to station 25.2 → 25.8 s.

**Possible cost:** the station row landed 0.6–1.4 s later (medians). The station and Brookwood
south rows each took about 0.3–0.4 s longer from build start to mounted, which fits sliced work
waiting for its turn at the frame budget instead of overrunning one frame (an inference). Midtown
rows, whose code is unchanged, also read 0.06–0.17 s slower each, so part of it is not this change.

## Phone

No A16 numbers yet. Package and run sheet:
`~/Developer/ref/codex-batch/mt-mp/mount-brookwood/` (`A16-RUN.md`, about 22 minutes). It has the
default opening view (5 runs per build, plain production builds) and the gap runs (instrumented).
Check the "ready to station" row there too.

## Checks

- Web and worker tests, type check and `pnpm build` pass. Rust and pipeline are untouched (CI).
- `pnpm test:perf` passed, 0 retries: Low east-walk peak heap 350 MB, peak geometry 174.6 MB;
  High programs 95 default and 93 board; High night board 478 draws. Over target but under the
  ceiling, not measured on base: Low R16 heap after GC 344 MB (target 340), Low R16 longest task
  156 ms and Low north load longest task 158 ms (target 150).
- Review (Claude Sonnet, `868a9a331`): sound; one minor deploy note (below).

## Deploy

`web/src/city/brookwood.ts` is on the bake fingerprint path: run `pnpm data:bake` and rebuild
`web/dist` (a release's `pnpm data` does). Without it the downtown streets build in the browser.
No data or Worker change.
