# Freedom Parkway's bridge in the far rows

Integration owner `r47-cap-bridge`. Branch `far-parkway-bridge`, a release 47 candidate. Do not merge without the coordinator's go.

A far East S7 or S8 now draws its own Freedom Parkway carriageway decks, so the built row's half of the northern bridge no longer stops at the seam. How: [`docs/freedom-parkway.md`](../freedom-parkway.md#in-a-far-row). Code: `web/src/city/east-far-parkway.ts`, called from `east-far.ts`. Nothing under `city/stream/` changed, and no other row or bridge draws differently.

## For the coordinator to decide

A far S8 draws more than its part of the northern bridge: both carriageways to their western landings, the western bridge included. Past the northern bridge's south abutment the far ground stands 1–5 m under the road, so a shorter deck would end in the air. The North Highland exit stays painted, because a far deck there hung about 5 m in the air. Stills: [the whole far S8](../log/far-parkway-bridge/far-s8-whole.jpg), [its outer ends](../log/far-parkway-bridge/far-s8-ends.jpg).

## Stills

Before is release 46's far form (`origin/main`'s `east-far.ts`). Each caption says which rows were built after the load settled. Low holds one east row, so only High has a both-built frame. The [outer-ends frames](../log/far-parkway-bridge/far-s8-ends.jpg) are the exception: they are taken 200 ms after a camera jump, before S8 builds, and in the exit pair S7 was still built on the before side. East S8's bridge supports (release 46's, unchanged) appear as it mounts, so a later frame mid-build shows columns under the deck.

- [Sam's two cameras, High](../log/far-parkway-bridge/sam-views-high.jpg) and [Low](../log/far-parkway-bridge/sam-views-low.jpg)
- [North-end camera](../log/far-parkway-bridge/north-end.jpg)
- [22:00](../log/far-parkway-bridge/night.jpg)
- [Both rows built](../log/far-parkway-bridge/both-built.jpg)

## Cost

No new draw, program or texture: the decks merge into the far form's masses. Held geometry: S7 about 10 KB, S8 about 150 KB, each also copied into the merged mesh. The build is spread over frames; on the Studio S7 takes 3 ms (14 ms at 6×) and S8 about 30–60 ms (about 190 ms at 6×, longest single step about 80–95 ms).

## Known limits

- Far decks have no piers.
- The trail, the North Highland exit and the road under each deck stay painted on the far ground.
- At Sam's first camera the eastbound road in a far S7 is still the coarse painted one, with its pale edge ending in a small wedge at the seam, as on release 46.

## Review

Claude Sonnet on d2d5179a: nothing blocking. One plausible P2 (a far S8's outer ends unshown) was confirmed on rendering and fixed by leaving the exit painted. One P3 (`?perf&pack=off` would zero the decks' normals and colours) was fixed.

## Release

Needs `pnpm data:bake` (the downtown bake's code fingerprint covers `web/src`) and a rebuild. No `data:grade` change and no restage: `placeholder/east.bin.gz` and every `placeholder/far/*.bin.gz` hash the same after `data:grade` and `data:bake` as before.
