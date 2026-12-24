# 5A Buckhead scenery · 24 December 2026

Tile worker owns draft [#1233](https://github.com/samsolomon/sim-atlanta/pull/1233).
Scheduling head c4776b24d uses pinned baseline 6c65509b1. CI passed at 4b07b1aec.
Subsequent CI attempts hit HTTP 503 on traffic and crossing downloads. The flag
stays off. [Stills, measurements and reproduction](../log/i285-tile-pr5a/README.md)
and [civil reservations](../plans/i285-tile-tree.md) cover the separate
comparison build. Rebuild with the archived inputs, pnpm data:bake and a
web rebuild. Public data and production application bytes matched main.
Only the regenerated social JPEGs differed.

The repeat left 2.171 MiB on Low and 3.932 on High. R16 can overlap
one child. The Low housing approach needed a second atlas retry, taking
387.5 ms versus 208.3 ms. The new device kit adds housing and diagonal
approaches to check that wait. The original comparison kit stays frozen.
The western near-edge guard can leave coloured terrain indefinitely.
Confirm the look and the coordinator-run A16 comparisons before deciding
any further work. Keep the Canterbury North Line footprint grade-neutral.
Track routing, station models, normal camera access, merge and deploy
remain on hold.

The four-way highway stripe now survives the 1 m paint pass. At −6500
the existing City road material still looks darker and has a different
verge. Review sheet 06 before accepting the transition. Ground data
continuity alone cannot establish visual parity.
