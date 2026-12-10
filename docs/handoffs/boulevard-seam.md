# Boulevard track seam (release 45)

Branch `boulevard-seam`. Sam saw long points where the Hulsey tracks end east of the Boulevard bridge on release 44 (`5bbb7afbf`).

**Main with #942 alone.** Painted track does continue from every end: the five ground ways (`144595771`, `539939093`, `539939098`, `905879528`, `973262184`) and both MARTA decks (`905879530`, `905879533`) start from the same crossing points as the built row. The decks themselves continue, but the built deck's rails and sleepers end in two points on them. The five ground tracks still read as points on High and Low, because the paint is much softer than the raised track. On Low the neighbouring painted tracks merge into one band. With East S9 built and S10 far, paint also falls into Boulevard's cut for a few metres.

**Cause.** Ours. `hulsey-track-joins.ts` gives both rows one end section lying along z = 280, which the tracks cross at about 20°.

**Fix.** `handoffPieces`, `drawHandoffTracks` and `drawHandoffGuideway` in `east-far-rail.ts`. The far form of S9 or S10 holds raised track from the shared section to a line square across the corridor, 24 m past the last crossing, and rails and sleepers on the far MARTA decks to their own line. It's drawn only while the neighbouring row is built. The built rows and their z = 280 sections are unchanged, so two built rows meet as before. The hand-off takes its height from the far ground, so at the seam it can sit up to 14 cm off the built track.

**Other edges.** At x = 1800 (King Memorial to S10) the tracks cross about 20° off square. The stills show no points, so it is unchanged. No ground rail in the other east rows' files ends on z = -520 or z = 1100.

**Camera.** The link's own camera faces west and leaves the hand-off out of frame. Sam's screenshot has been turned north-west; `__setView(-40,57,260,1960,300)` reproduces it. Both are in `docs/log/boulevard-seam/`.

**Cost** at Sam's view, main (`a54202baa`) to branch: High night 164 draws, 95 programs, 98 textures on both; Low day 123 draws, 80 programs, 81 textures on both. Far mesh vertices rise by 3,404 on High and 704 on Low, about 80 KiB and 17 KiB of arrays.

**Release gate** on `a23695c93`, one run each of `test:perf` under the Studio lock, after restaging and rebaking. Both passed with no retries.

| Case | Measured | Limit |
|---|---:|---:|
| Low east walk, peak heap | 350 MiB | 351 |
| Low east walk, heap after collection at finish | 325 MiB | 340 |
| Low east walk, peak geometry | 174.6 MiB | 190 |
| Low east walk, finish geometry | 173.6 MiB | 190 |
| High night board, draws / programs | 478 / 93 | 486 |
| High night board with `east=1`, draws / programs | 482 / 93 | 486 |

Programs at the default High view: 95. The `east=1` board's 482 draws is over the 478 target and matches the figure in `yard-cars-2.md`. The Low walk mounts S1 to S3 and never S9 or S10, so it checks the shared code and not the hand-off geometry itself (about 17 KiB of arrays per far Hulsey row on Low).

**Deploy.** Rebuild with `pnpm build` and deploy. No data or bake change (nothing under `web/src/terrain` changed).
