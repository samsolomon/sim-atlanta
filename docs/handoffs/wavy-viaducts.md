# Wavy viaducts over the rail cut · 2026-12-14

Owner: the wavy-viaducts worker. [PR 986](https://github.com/samsolomon/sim-atlanta/pull/986),
code at b823f294b. Next: the coordinator decides on the blocking review finding below, then the
queued stills, the `?slab=on` check and the browser road lint go into the PR.

## Cause and fix

An inferred deck takes the highest ground under each station plus clearance over rail, so it
grew one tooth per track (dips up to about 5 m). Inside `VIADUCT_BLOCK` (MLK and Mitchell) a
deck over the railway now takes the upper concave hull, with straight grades. Mitchell also had
three decks arriving at one node at three heights; `LEVEL_NODES` levels them, and Ted Turner
Drive's arm ends along Mitchell's deck (`LEVEL_ARM`).

Shared file: `web/src/terrain/transport.ts`. Deploy needs `pnpm data:bake` and a rebuild, not
`pnpm data`. No new meshes, materials or programs.

## Known limits

- **Side decks that join a raised deck stay at their own height.** Step at the join, main to
  branch: the service bridge at (-468, 52) 5.3 to 6.4 m; the service bridge at (-526, -71) 5.6
  to 7.8 m; the footway at (-488, 84) 6.6 to 8.0 m; a short sidewalk at (-298, 27) 0.0 to 0.9 m.
- Both ends of the MLK viaduct still ramp steeply. That is the lost deck, older than this change.
- The same teeth are still on other decks over rail downtown, outside the block: (-658, 447),
  (-670, 434), (-566, 178), (-574, -1144), (-648, -1106), (-572, -1132), (-293, 40),
  (-191, -433), (-524, 374), (12, -149), (-195, -132), (-210, -137), (-353, -297). Smoothing
  (-293, 40) raises the deck the slab's ramps meet, and a slab test fails.

## Part 2

`~/Developer/ref/codex-batch/gulch-slab-status/places-photos.md`: both places look wrong to
someone who knows them. Russell plaza is the one to do first. Nothing was built.
