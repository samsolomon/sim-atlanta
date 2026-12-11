# MARTA viaduct columns (release 46)

Branch `marta-piers`. Sam saw the Hulsey MARTA deck floating east of the Boulevard bridge on release 45 (`90b19899e`).

**Which form.** Both.
- Built East S10 had no columns at all. The clearance test rejected all of them: the eastbound track's for a freight track 3.7–4.1 m away (limit 3.8 m), the westbound's for a footway.
- Built East S9 lost the westbound track's columns for most of the way from Krog to x 2018, to DeKalb Avenue, Decatur Street and their sidewalks.
- The far form of either row never drew any.

**Fix.** `hulseyPiers` in `hulsey-yard.ts` is one list of 46 columns for both rows and for the built and far forms. Each column belongs to one row by its centre, so the row line neither doubles nor drops one. They continue King Memorial's rhythm and style (26 m, 1.6 m square, same colour), one under the pair of decks. This replaces the old 1.25 × 1.3 m columns per track at 27 m (about 58 of them), so S9's existing columns change too.

**Moved.** Boulevard has a 42 m span and Krog a 40 m span, so no column stands in either street. Along DeKalb (about x 2146–2343) the columns stand on the edge of the sidewalk, about 1 m or more clear of the roadway. Positions are illustrative, as before.

**Other far-form viaducts.** Only the east rows have a far form. Besides S9 and S10, East S1 has a 100 m freight bridge (x 3402–3500, z about −6310) that the far form draws without supports. It is not changed here.

**Deploy.** Rebuild with `pnpm build` and deploy. Nothing under `web/src/terrain` changed.

**Review.** `pnpm review` (Claude Sonnet) on `3d2067e57` found one fault, confirmed and fixed: columns I had moved up to 2 m south to miss the DeKalb sidewalk no longer reached under the north deck. They are back on the centreline, and a test now holds every column under both decks.

**Budgets**, one `test:perf` run each on base `8b7e17f4d` and head `6f6561ce8` under the Studio lock, after `data:grade` and `data:bake`. No retries.

| Case | Base | Head | Limit |
|---|---:|---:|---:|
| High night board, draws / programs | 478 / 93 | 478 / 93 | 486 |
| High night board with `east=1`, draws / programs | 482 / 93 | 482 / 93 | 486 |
| High default, programs / textures MB | 95 / 772 | 95 / 772 | |
| Low east walk, peak heap MiB | 349 | 350 | 351 |
| Low east walk, heap after collection | 324 | 325 | 340 |
| Low east walk, peak geometry MiB | 174.6 | 174.6 | 190 |

The `east=1` board stays over the 478 target by the same 4 draws as the base. The Low walk mounts East S1 to S3 and never S9 or S10, so it doesn't load any column.

**Stills** in `docs/log/marta-piers/`. Sam's framing is `cam=1855,319,19,65,250` (the screenshot is turned from the link's −71).

**Seen, not changed.** At the row line a small step shows in the deck's side where a built row meets a far one. This branch doesn't change deck geometry.
