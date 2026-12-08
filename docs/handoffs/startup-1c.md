# Start-up 1c: the frame gap, and what the first frame still waits on

Owner: start-up 1c agent (Studio). Branch `startup-1c`, from main at `7a00e935c` (1b, #897).
Task: the Studio coordinator's start-up 1c brief (2026-12-08). Status: measurements built; phone
run pending.

What changed:

- **A painted frame before the first render** (`city/city.ts`): `breathe(0)` before the
  placeholder race and `breathe()` before the first rAF. On the A16, City's setup tail (lights stage
  through `city:built`, 0.5–0.65 s) and the first render (0.4–0.6 s) ran back to back, a 1.1–1.4 s
  frame gap before the first frame.
- **Measurements for C and E** (`core/perf.ts` summary, `?perf=run`):
  - phases `surface:ready` (the Worker's ground has arrived and the main thread saw it),
    `terrain:surface-wait` / `terrain:surface-in` (either side of `await downtownSurface`: a gap
    between them is time the main thread waits on the Worker), and `landmarks:batch` /
    `landmarks:batched` (landmark batching);
  - `surfaceWorkerMs` (the Worker's own build) and `surfaceWorker` (`posted`, `start`, `end`,
    `received`, all on the page's clock);
  - `firstRender` (City's first render: CPU ms, and programs compiled before and after it).

Decided (coordinator, 2026-12-08): A (start the Worker earlier) dropped — the openings need the
MARTA alignments, and the 1b claim that the Worker ran 2.7 s with 0.76 s idle was an inference, now
corrected in `startup-1b.md`. E (parallel shader compile) only if High night programs hold at ≤ 100.
C as-is is not built; a stand-in variant is costed below for Sam.

Deploy: the terrain module changed, so `pnpm data:bake`, a rebuild and a redeploy.

## Results

(Phone run pending.)
