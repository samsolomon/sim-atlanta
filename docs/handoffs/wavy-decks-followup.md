# Toothed decks over the railway, follow-up to #986 · 2026-12-15

Owner: the wavy-viaducts worker. Branch `samsolomon/wavy-decks-followup`, off main 6366254b7. Next: the
coordinator reads the diff and gives the merge go. Deploy needs `pnpm data:bake` and a rebuild, not
`pnpm data` (only `web/src/terrain/transport.ts` changed).

## What changed

`VIADUCT_DECKS` lists eleven more decks over the railway (named by the first point of their run), which now
take the same upper-hull smoothing with straight grades as the MLK and Mitchell viaducts. Footways beside
them ride with them: (-658, 447), (-670, 434), (-566, 178), (-574, -1144), (-648, -1106), (-572, -1132),
(-524, 374), (12, -149), (-195, -132), (-210, -137), (-353, -297). The test `viaducts.test.ts` fails without
the list (a listed deck dips 2.3 m between two tracks) and passes with it.

Pictures, main against branch, High and Low, matched cameras (bearing 45, tilt 55, 140 m), one sheet per deck
in [`docs/log/wavy-decks-followup/`](../log/wavy-decks-followup/).

Road lint (browser, both tiers, same ceilings): passes. High, main to branch: stacked road 1899 to 1898 m²,
stacked walk 1061 to 1043 m² (sites 40 to 39), step 394 to 395 m, open edges unchanged at 3974 m; Low moves the same way.
Elevated area +~500 m² (floor). Terrain and road-height tests (`src/terrain src/city/road`): see the PR.

## Left out, and why

- **(-293, 40) and (-191, -433)** are the decks the Gulch slab's ramps are built to meet. Smoothing either
  fails `slab.test.ts` ("ramps gently onto r28's streets", 2.6 m) and is not in the list. The slab owner
  would have to build the ramps to the smoothed heights first; the deck at (-191, -433) also takes six side
  service decks, whose steps widen 0.4 to 1.4 m if it moves. Both keep their teeth.
- **The three older side-deck joins** (-468, 52), (-526, -71), (-488, 84) are unchanged. Joining them to a
  raised deck moves their other ends. Join check over every side deck on a listed deck: one join moves, by
  0.2 m (-357, -294).
- **Parapet sidewalk at Mitchell (-483.7, 99)** (the footway whose first point is (-490.94, 85.89) crosses
  Mitchell's roadway and stands its parapets on it, [as on main](../log/wavy-decks-followup/parapet-crossing-main.jpg)).
  A change that skips its parapets within 5.2 m of Mitchell's centreline worked
  ([picture](../log/wavy-decks-followup/parapet-crossing-tried.jpg)) but raised the High and Low downtown
  step ceiling (275 m over 273, 13 sites over 12), so it is not in this PR. It is in the worker's scratchpad
  as `with-parapet.patch`; it needs a budget decision or a deck cut instead of a parapet gap.
- **Dark notch in the MLK link ramp steep orbit (550, 603):** not closed. Closer, from three sides
  ([one of them](../log/wavy-decks-followup/notch-close.jpg)), it is not a deck skirt gap: a navy patch of the
  trench lane with white crosswalk bars shows inside the deck's sidewalk strip next to the corner, so a
  ground-level lane paint reaches the deck's surface there. The cause was not isolated. Next step: audit the
  lane paint and the deck's tread cut there (`pnpm audit:ground`, `__wallRuns` diff).
- The footway at (-353, -297) now stands over two cross service roads (about 1 to 2 m up) where before it dipped
  to their level; it follows its street.
