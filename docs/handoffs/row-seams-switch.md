# Row seams, PR 1: the Low switch and the seam route (2026-12-12)

Owner: the seams worker (branch `seams-switch`).

- `?perf&eastcap=N` and `&eastfree=1` now apply on Low. Without `?perf`, Low keeps one row as before,
  and without `?east=1` no east row loads at all.
- New perf route `route:eastseams`: S4 south into S8.
- iPhone sheet and pass rule: [row-seams-iphone.md](row-seams-iphone.md). Not yet run.
- The hunk in `city.ts` is a spread after the fields it overrides, so that
  `samsolomon/east-large` still auto-merges there. It conflicts with this branch only where it
  already conflicts with main (`east-far.ts`, `east-far.test.ts`, `square-mosaic.ts`).
- Release: `pnpm data:bake`, rebuild `web/dist`, and stage the baked files. The downtown-streets
  bake fingerprint covers all of `web/src`; a stale bake only means the page builds those streets itself.
  No `data:grade`.
- Next: the partner-row rule (PR 2), then far bridge decks (PR 3).
