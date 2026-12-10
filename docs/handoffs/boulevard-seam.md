# Boulevard track seam (release 45)

Branch `boulevard-seam`. Sam saw long points where the Hulsey tracks end east of the Boulevard bridge on release 44 (`5bbb7afbf`).

**Main with #942 alone.** Painted track does continue from every end: the five ground ways (`144595771`, `539939093`, `539939098`, `905879528`, `973262184`) and both MARTA decks (`905879530`, `905879533`) start from the same crossing points as the built row. The decks look right. The five ground tracks still read as points on High and Low, because the paint is much softer than the raised track. On Low the neighbouring painted tracks merge into one band. With East S9 built and S10 far, paint also falls into Boulevard's cut for a few metres.

**Cause.** Ours. `hulsey-track-joins.ts` gives both rows one end section lying along z = 280, which the tracks cross at about 20°.

**Fix.** `handoffPieces` and `drawHandoffTracks` in `east-far-rail.ts`. The far form of S9 or S10 holds raised track from the shared section to one line square across the corridor. It's drawn only while the neighbouring row is built. The built rows and their z = 280 sections are unchanged, so two built rows meet as before.

**Other edges.** At x = 1800 (King Memorial to S10) the tracks cross about 20° off square. The stills show no points, so it is unchanged. No ground rail in the other east rows' files ends on z = -520 or z = 1100.

**Camera.** The link's own camera faces west and leaves the hand-off out of frame. Sam's screenshot has been turned north-west; `__setView(-40,57,260,1960,300)` reproduces it. Both are in `docs/log/boulevard-seam/`.

**Cost** at Sam's view, main to branch: High night 164 → 163 draws, 95 programs, 98 textures; Low day 123 draws, 80 programs, 81 textures. Far mesh vertices rise by 2,028 on High and 408 on Low. The Low east-walk heap was not re-measured; the added arrays are about 8 KiB per row.

**Deploy.** Rebuild with `pnpm build` and deploy. No data or bake change (nothing under `web/src/terrain` changed).
