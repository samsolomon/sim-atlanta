# East strip residency: handoff for the tile-tree plan

2026-12-08. Owner until now: the east-zoom Studio agent (stopped). Everything is behind `?east=1`.
Details of each change are in [`studio-streaming.md`](studio-streaming.md).

## State

| PR | Merged as | What it did |
| --- | --- | --- |
| #885 | `3e13177f` | A row stays mounted while it is on screen; zooming out no longer pulls the target west |
| #889 | `fedf2a479` | S6/S7 seam moved to z −1930, so Historic Fourth Ward Park is whole in S7 |
| #892 | `98f89a93` | Up to two neighbouring rows draw a coloured far form instead of white |

Deploy for #892: `pnpm data:bake` (new `scene/placeholder/far/`) and rebuild `web/dist`.

## Held or owed

- **S11 beside an empty row 1 tile** when the south white file 404s. Fixed on
  `samsolomon/east-three-items` (`53a9ca12`), pushed with no PR (coordinator: hold). Not reviewed or
  fully tested, and it conflicts with main in `square-mosaic.ts` (#889 also rewrote `stem()`) and in
  `studio-streaming.md`.
- **High only: keep R16 or row 1 mounted beside an east row.** Not built (coordinator: hold). It would
  switch the far form off on High unless "no far rows while R16 is mounted" changes with it.
- **On Low,** the row stays white while the target is on R16 or row 1, and Show full board leaves R16
  white on an east row. Accepted: holding both ends at 351–352 MB against 340.
- **Owed from #885:** an A16 run of the east walk and a touch pinch over the strip (coordinator).

## What residency costs

Figures are from `test:perf` on the Studio; heap is MB of JS heap.

- **Low's limit is heap, not geometry or draws.** The east walk peaks at 349–354 against 355, and
  repeat runs differ by a few MB. R16 with the full board already peaked at 347 without `?east=1`,
  and the east white adds 4–5 (the budget entry's note). There is no room for another resident row.
- **A second built row** (S6 and S7 together) cost +14 MB on Low and +18 MB on High.
- **Keeping R16 or row 1 beside a row** ends at 351–352 MB on Low and 432–434 on High (limit 460).
- **A coarse coloured form is nearly free.** Three rows hold 0.79 MB of geometry and add 4 draws and
  no shader program. The ground map is 4 m a texel on Low and 2 m on High. On a phone it looks soft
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

Throw it away with the tile tree. High keeps two built rows (`highEastRows`), a row over
`heavyRowMB` leaves before another builds, Low keeps one, and every loaded row draws coloured
(`city/east-far.ts`).

For the plan:

- The heap peak is the overlap of what stands and what is building. Budget a swap, not a resident set.
- Row weights differ almost threefold (11 to 30 MB of geometry, S1 against S4). Count bytes, not tiles.
- The coloured far form has no lit windows, so at night it reads unlit beside a built row.

Open:

- High, walking back onto R16: R16 started building while the second row was still leaving (peaks up
  to 489 MB against 452–460 on release 37). R16 and row 1 now hold their build until it has gone.
  Unit-tested; the timed walk is on the PR.
- South rows S8–S11 have geometry figures (S8–S10) but no heap walk.
