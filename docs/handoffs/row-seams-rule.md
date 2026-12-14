# Row seams, PR 2: the pair at the nearest row edge (2026-12-12)

Owner: the seams worker (branch `seams-rule`, stacked on `seams-switch`, PR #966).
**Does not merge before the iPhone result** ([sheet](row-seams-iphone.md)).

## The rule

With `?east=1` on Low, two east rows stay built: the one under the target and the next one within the
mosaic's 300 m reach (`eastSeamPair`, `residency.ts`).

- The partner may build before the target reaches the edge, and a third row may not.
- Neither half of the pair leaves for the other, however heavy. A third row leaves before either
  builds.
- A built partner is held 150 m past the reach, so pacing the middle of S6 (570 m) doesn't swap it.
- No pair, and so the old rules, when the view is past 5 km out, when R16 or row 1 is needed or stood
  on, when row 1 is within reach, or when a needed row outside the pair would make three.
- `low-east-stay` and `low-east-visit` now pass `&eastcap=1`, so they still measure S6 alone.
- High is unchanged. Without `?east=1` Low's cap is still 1 and no east row loads.

What is not fixed: the outer edges of the pair, x = 1800 past the pair, S1/R16, S11/row 1, and High's
S9/S10 seam (the parked question).

## Numbers

Studio headless, Low, 384×692, `pnpm test:perf` (2026-12-12):

| Entry | Built at the end | Heap after GC | Peak heap | Peak geometry |
| --- | --- | ---: | ---: | ---: |
| `low-east-walk` | S2, S3 | 341 | 367 | 188 |
| `low-east-seams` (new) | S7, S8 | 320 | 352 | 200 |

Ceilings, east-strip entries only: geometry 210, settled heap 370, peak heap 400.

`test:perf` fails on two High triangle ceilings only (High board 7.32M/6.85M, High night board
7.72M/7.50M), as `main` does. Those entries don't load the east strip.

## Release

`pnpm data:bake`, rebuild `web/dist`, and stage the baked files (the downtown-streets bake
fingerprint covers all of `web/src`). No `data:grade`.

The rule also builds pairs no perf route measures, among them S3+S4, S8+S9 and S10+S11.

## Next

PR 3: road-bridge decks in the far rows.
