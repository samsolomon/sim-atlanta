# Freedom Parkway's bridge in the far rows

Integration owner `r47-cap-bridge`. Branch `far-parkway-bridge`, a release 47 candidate. Do not merge without the coordinator's go.

A far East S7 or S8 now draws its own Freedom Parkway road decks, so the built row's half of the northern bridge no longer stops at the seam. How: [`docs/freedom-parkway.md`](../freedom-parkway.md#in-a-far-row). Code: `web/src/city/east-far-parkway.ts`, called from `east-far.ts`. Nothing under `city/stream/` changed, and no other row or bridge draws differently.

## For the coordinator to decide

A far S8 draws more than its part of the northern bridge: both carriageways and the exit, to their landings, the western bridge included. Past the northern bridge's south abutment the far ground stands 1–5 m under the road, so a shorter deck would end in the air. [Stills](../log/far-parkway-bridge/far-s8-whole.jpg).

## Stills

Before is release 46's far form (`origin/main`'s `east-far.ts`). Each caption says which rows were built after the load settled. Low holds one east row, so only High has a both-built frame.

- [Sam's two cameras, High](../log/far-parkway-bridge/sam-views-high.jpg) and [Low](../log/far-parkway-bridge/sam-views-low.jpg)
- [North-end camera](../log/far-parkway-bridge/north-end.jpg)
- [22:00](../log/far-parkway-bridge/night.jpg)
- [Both rows built](../log/far-parkway-bridge/both-built.jpg)

## Cost

No new draw, program or texture: the decks merge into the far form's masses. Held geometry: S7 about 10 KB, S8 about 170 KB, each also copied into the merged mesh. The build is spread over frames; on the Studio S7 takes 3 ms (14 ms at 6×) and S8 about 30–60 ms (about 190 ms at 6×, longest single step about 80–95 ms).

## Known limits

- Far decks have no piers.
- The trail and the road under each deck stay painted on the far ground.
- At Sam's first camera the eastbound road in a far S7 is still the coarse painted one, with its pale edge ending in a small wedge at the seam, as on release 46.

## Release

Needs `pnpm data:bake` (the downtown bake's code fingerprint covers `web/src`) and a rebuild. No `data:grade` change and no restage: `placeholder/east.bin.gz` and every `placeholder/far/*.bin.gz` hash the same after `data:grade` and `data:bake` as before.
