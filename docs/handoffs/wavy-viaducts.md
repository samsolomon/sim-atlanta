# Wavy viaducts over the rail cut · 2026-12-14

Owner: the wavy-viaducts worker. [PR 986](https://github.com/samsolomon/sim-atlanta/pull/986),
code at 3bb181ab2, CI green. Next: the coordinator reads the diff and gives the merge go.

The sidewalk join at (-298, 27) that the first version broke is fixed (`PINNED_JOINTS`). One job
is still queued on the Studio lock: it shows the new test failing without the fix, prints the join
heights and takes the before/after shot. It logs to `fix.log` and writes `sidewalk-fixed.jpg`, both
in the worker's scratchpad `/private/tmp/claude-501/-Users-samsolomon-orca-workspaces-sim-atlanta-wavy-viaducts/fed52a35-eeb3-45b9-b830-fab3d19bb825/scratchpad`.
It swaps `web/src/terrain/transport.ts` in this worktree while it runs, and restores it.

Stills, main against branch: [viaducts](../log/wavy-viaducts/viaducts.jpg),
[close](../log/wavy-viaducts/close.jpg), [full size](../log/wavy-viaducts/mlk-close-full.jpg),
[side-deck joins](../log/wavy-viaducts/joins.jpg), [`?slab=on`](../log/wavy-viaducts/slab.jpg).
The browser road lint passes; no budget is raised.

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
  to 7.8 m; the footway at (-488, 84) 6.6 to 8.0 m; a short sidewalk at (-298, 27) 0.0 to 0.9 m before its fix.
  The sidewalk is fixed in 3bb181ab2 ([the break before the fix](../log/wavy-viaducts/sidewalk-crop.jpg)).
  The other three are left: they look the same as main in the stills, and joining them would change
  their other ends and grades.
- A sidewalk with its parapets crosses Mitchell's roadway at the level node. Main has it too.
- Both ends of the MLK viaduct still ramp steeply. That is the lost deck, older than this change.
- The same teeth are still on other decks over rail downtown, outside the block: (-658, 447),
  (-670, 434), (-566, 178), (-574, -1144), (-648, -1106), (-572, -1132), (-293, 40),
  (-191, -433), (-524, 374), (12, -149), (-195, -132), (-210, -137), (-353, -297). Smoothing
  (-293, 40) raises the deck the slab's ramps meet, and a slab test fails.

## Part 2

`~/Developer/ref/codex-batch/gulch-slab-status/places-photos.md`: both places look wrong to
someone who knows them. Russell plaza is the one to do first. Nothing was built.
