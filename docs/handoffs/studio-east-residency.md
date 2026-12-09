# East strip residency: handoff for the tile-tree plan

2026-12-08. Owner until now: the east-zoom Studio agent (stopped after #896). Everything is behind `?east=1`.
Details of each change are in [`studio-streaming.md`](studio-streaming.md).

## State

| PR | Merged as | What it did |
| --- | --- | --- |
| #885 | `3e13177f` | A row stays mounted while it is on screen; zooming out no longer pulls the target west |
| #889 | `fedf2a479` | S6/S7 seam moved to z −1930, so Historic Fourth Ward Park is whole in S7 |
| #892 | `98f89a93` | Up to two neighbouring rows draw a coloured far form instead of white |
| #896 | `62c9e660` | Stopgap: loaded rows stay coloured, and High keeps two built (below) |

Deploy for #892: `pnpm data:bake` (new `scene/placeholder/far/`) and rebuild `web/dist`.

## Held or owed

- **S11 beside an empty row 1 tile** when the south white file 404s. Fixed on
  `samsolomon/east-three-items` (`53a9ca12`), pushed with no PR (coordinator: hold). Not reviewed or
  fully tested, and it conflicts with main in `square-mosaic.ts` (#889 also rewrote `stem()`) and in
  `studio-streaming.md`.
- **High only: keep R16 or row 1 mounted beside an east row.** Not built (coordinator: hold). Since
  #896 High draws far rows with R16 mounted, so it no longer needs that rule changed.
- **On Low,** the row stays white while the target is on R16 or row 1, and Show full board leaves R16
  white on an east row. Accepted: holding both ends at 351–352 MB against 340.
- **Owed from #885:** a touch pinch over the strip (coordinator). The A16 east walk passed on #896.

## What residency costs

Figures are from `test:perf` on the Studio; heap is MB of JS heap.

- **Low's limit is heap, not geometry or draws.** The east walk peaks at 349–354 against 355, and
  repeat runs differ by a few MB. R16 with the full board already peaked at 347 without `?east=1`,
  and the east white adds 4–5 (the budget entry's note). There is no room for another resident row.
- **A second built row** (S6 and S7 together) cost +14 MB on Low and +18 MB on High.
- **Keeping R16 or row 1 beside a row** ends at 351–352 MB on Low and 432–434 on High (limit 460).
- **A coarse coloured form is nearly free.** Three rows held 0.79 MB of geometry and no shader
  program (4 draws then, 2 for any number since #896). The ground map is 4 m a texel on Low and 2 m on High. On a phone it looks soft
  at 700 m and reads well from 1,700 m.
- **The High night board has little room:** 486 draws against 495 with `?east=1`.

## For the plan

Measured or seen:

- Sam's complaint was about what is on screen, not where the orbit target is. Screen share with
  hysteresis (`city/stream/east-view.ts`) settled it.
- A coarse level for everything visible did more for the view than holding one more full row would.
- A cut through a landmark of interest is the first thing noticed. #889 moved a seam to keep a park
  whole. Choose tile edges around places, or let a place span tiles that mount together.
- Moving a seam exposed code that assumed rows line up with their western neighbours: seam road ink,
  building seam matching, load order, bridge identity and abutment walls.
- Every new level needs its own answer for bridges (the ground painter skips them), landmarks
  (average colour by area, not by vertex) and files that arrive late, are missing or are stale.

Suggested, not tested:

- Bake the coarse level's ground image. Today each far row fetches and parses the full
  `context.json` and paints a canvas in the browser. I did not isolate what that costs in heap.
- Build level changes into one swap owner. The white, the far form and the built row are three owners
  of the same ground, and the one review bug in the hand-over was a late white drawing over colour.

## Stopgap: recently viewed rows (#896, 2026-12-08)

**Delete it when the tile tree lands.** It answers one complaint (detail dropping as another row takes
the screen, and white rows whose data had loaded) and is not a base to build on.

What it does, all behind `?east=1`:

- Every loaded row draws coloured at any zoom, as one ground mesh, one building mesh and one atlas
  (`city/east-far.ts`). Nothing new is fetched past a 5 km orbit. Low holds none while R16 is mounted.
- High keeps two built rows (`highEastRows`), least recently viewed out first, one while the target is
  on R16 or row 1 or zoomed past 5 km, and none on the full board. Low keeps one.
- **The 20 MB line** (`heavyRowMB`, `city/stream/stream-city.ts`): a built row with more geometry than
  this leaves before another builds. That is S2 to S5 and S10; S1, S6 to S9 and S11 can stay. The row
  figures were read on 2026-12-08, so a row that gains detail can cross the line.
- **The R16 hold** (`rowLeaving` in `city/square-mosaic.ts`, `rowToLeave` in `stream-city.ts`): R16
  and row 1 wait, up to 8 s, for High's second row to leave before they build.

To delete it: the three names above, `keeps`, `leaves`, `look`, `heavy` and `eastCap` in
`stream-city.ts`, the strip atlas in `east-far.ts` and its entry in `materials/budget.ts`, the
`eastcap` override in `core/perf.ts`, and the resident rows in the `high-east-walk` budget entry.

For the plan:

- The heap peak is the overlap of what stands and what is building. Budget a swap, not a resident set.
- Row weights differ almost threefold (11 to 30 MB of geometry, S1 against S4). Count bytes, not tiles.
- The coloured far form has no lit windows, so at night it reads unlit beside a built row. Lit windows
  wait for the tile work.

Owed or untested:

- The full `test:perf` on merged main belongs to the release 39 build.
- Deploy: rebuild `web/dist`; no new data beyond what main already bakes.
- South rows S8 to S11 have geometry figures (S8 to S10) but no heap walk.
- The row 1 half of the R16 hold has no test of its own and was never walked.
