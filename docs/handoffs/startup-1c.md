# Start-up 1c: the frame gap, and what the first frame still waits on

Owner: start-up 1c agent (Studio). Branch `startup-1c`, from main at `7a00e935c` (1b, #897).
Task: the Studio coordinator's start-up 1c brief (2026-12-08). Status: phone run passed (coordinator, 2026-12-09); PR for release 40.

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

Galaxy A16, Low, 1c `b4acf2064` (bake adopted on all 10 runs) against a main build whose downtown
bake did not adopt, so base first-frame numbers are not release 38's. The coordinator's runs:
`studio:~/Developer/ref/device-gate/c1.txt`, `c1-new.jsonl`, `c1-base.jsonl`.

After ready, worst / second-worst frame gap, main → 1c:

| Opener | main | 1c |
| --- | --- | --- |
| default ×3 | 356/344, 356/300, 511/367 | 367/356, 345/289, 367/311 |
| east walk ×2 | 1289/767, 1589/622 | 1000/389, 733/378 |
| route north ×2 | 844/400, 645/389 | 389/300, 378/344 |
| Centennial | 389/389 | 345/300 |
| Ansley | 544/489 | 445/389 |
| full board | 344/289 | 411/322 |

`loadLongestTaskMs`: north 716, 533 → 306, 261; default 354, 221, 472 → 263, 222, 223. Ansley
255 → 443 and the full board 283 → 411 are one run each. That is inside the spread one build shows on
the default opener (221–472), and the summary does not time-stamp tasks after ready, so these runs
cannot say what the task was. Two more runs of each would settle it.

Before ready, the worst gap is now under 1 s on the default opener (978, 733, 611; 1b 1078–1267),
east walk, north and Centennial. Ansley (1056) and the full board (1011) still have one just over.
First frame on the default opener: 7997, 7806, 7298 ms (1b 7833–8627).

Studio, 6x CPU (`pnpm test:perf`-style runs, `?perf=run`): low-north `loadLongestTaskMs` 187 and 179
on 1c against 300 and 301 on main (ceiling 300); the default opener 164–191 against 301–304. The
cause was the arterial cars' first frame: a queue's first `at()` replays every car since the
earliest trip started, 260 ms at 6x in one task. That replay now runs in sliced tasks before the
layer shows, and its programs compile on the prewarmer's hidden layer.

### Phone budget, default opener (medians of 3, measured)

| Phase | 1b (ms) | 1c (ms) |
| --- | --- | --- |
| boot | 872 | 874 |
| `city:open` + data | 713 | 672 |
| alignments | 433 | 381 |
| landmarks 1 / 2 / 3 | 664 / 446 / 470 | 627 / 436 / 409 |
| waiting on the Worker (`surface-wait` → `surface-in`) | — | 227 (49–288) |
| ground, after the Worker's surface arrives | 1432 incl. batching | 1316 (993–1318) |
| landmark batching | (in ground) | 548 (523–775) |
| sidewalks and trails | 150 | 115 |
| streets and freight / transport | 277 | 245 |
| streets and freight | 328 | 257 |
| streetcar | 335 | 319 |
| MARTA | 171 | 167 |
| lights | 85 | 77 |
| `city:renderer` | 76 | 74 |
| `city:built` | 523 | 570 |
| `city:built` → first frame (a painted frame, then the first render: 195–206 ms CPU, 6 programs) | 550 | 274 |
| `ready` after the first frame | 823 | 846 |

The Worker builds the ground in 260–473 ms, but it starts 1.0–1.8 s after it is posted. On every
run it starts within about 12 ms of a main-thread task ending. Inferred: its start-up needs a turn
on the main thread, which the landmark stages hold. On the route north runs the main thread waits
226–356 ms for it.

### C, stand-ins (inferred, for Sam)

At 6x on the Studio, 1,132 of the landmark creators' 1,204 ms could wait until after the first
frame. Only `theLandmark`, the landmark deck, the congress centre apron and AmericasMart's surface
data must stay. On the phone that is about 1.38 s of the 1.47 s landmark stages, assuming the same
share. Batching (548 ms) shrinks to the stand-in boxes. The catch is the Worker. With the landmark
stages gone, the main thread reaches the ground at about 2.05 s, and today's Worker surface arrives at
3.4–4.0 s. If that arrival does not move, C buys only the batching, about 0.5 s. If the Worker starts
about 1 s after it is posted, the arrival moves to about 3.2–3.4 s, and C buys about 0.7–1.2 s.

Expected first frame on the default opener: without C 7.3–8.0 s (measured); with C about 6.6–7.3 s
(inferred). The deferred ~1.4 s comes back after ready and must be sliced like the arterials. Still:
`~/Developer/ref/startup-1c/c-standins-centennial.png` (masses kept, SkyView gone, towers as plain
extrusions).
