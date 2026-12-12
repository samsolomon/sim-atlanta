# Row seams, PR 3: the far rows' road-bridge decks (2026-12-12)

Owner: the seams worker (branch `seams-decks`, stacked on `seams-rule`, PR #968). It does not depend
on the iPhone result, but it sits on PR 2's branch: retarget it if PR 2 waits.

## What was wrong

The far form already draws the decks baked into a row's far file. The bake dropped **every** deck in a
row when any bridge way, a footpath included, ended on the row's west seam (x 1800), because there is
no seam gate across x. S1, S3 and S8 lost theirs that way.

Now only the runs that end on that seam are left out (`eastDeckRuns`), and Freedom Parkway's, which
the far form draws itself.

| Row | Far decks gained |
| --- | --- |
| S1 | Buford-Spring Connector (2), Cheshire Bridge Road |
| S3 | Piedmont Avenue (2) |
| S8 | Randolph Street, Highland Avenue (2) |

The plan counted 83 bridge ways. Most are footways and paths, which far decks skip by design, or
stand under 2 m over the ground and read as paving. S4, S5, S9 and S11 already had their decks.

## Row edges

No road deck added here crosses a row-to-row edge. The road ways that do touch one are S1's Northeast
Expressway (the bake's sample found no deck height for it; not checked in a built S1), S7's 26 m of Freedom Parkway (on the ground)
and S8's Parkway decks (`east-far-parkway.ts`).

## Cost

No new draw, program or texture: the decks merge into the far form's masses. 39 points in all.
`placeholder/east.bin.gz` grows 207,335 → 207,640 bytes (it was already over the 150 KB note).
Board and south files are byte-identical.

## Release

Needs `pnpm data:bake`, a rebuild of `web/dist`, and a restage: `scene/placeholder/east.bin.gz` and
`scene/placeholder/far/east-s1`, `-s3`, `-s8.bin.gz` change, and `data:bake` also refreshes the
downtown-streets bake. No `data:grade`: it only writes ground patches, and no code it runs changed.

## Known limits

- Far decks have no piers, and the road stays painted on the ground under each.
- The white placeholder shows the same new decks before the far colour form loads.
- The far ground is 40 m coarse and has no banks, so a deck end can stand off it: −2.3 to +4.5 m at
  the new decks' ends (below zero is sunk into it), and +0.6 to +6.7 m on the far decks S4–S11
  already had. No ground work was done here.

## Stills

`docs/log/row-seams/decks-*.jpg`, before and after, 14:00 and 22:00. The two Parkway cameras, S4/S5
and S9/S10 show no visible difference: the rows beside those cameras are built. The four `decks-far-*`
shots block the row's `ground*` file so it stays far under a close camera, which is why they carry
the "Could not load an eastern section" notice.
