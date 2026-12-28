# Winter trees

How City's generic trees look without their leaves, and how they get there and back (#1280). Sam chose this on 2026-12-26: the study's round 2 at strength 1. The rules are in `web/src/trees/winter.ts`.

**Heights of large trees are estimates.** The canopy map reads tall crowns short, and nothing here measures them. Which trees are old is a guess from their mapped size, and **no tree's species is known**. All of it is `illustrative`, like the rest of the trees, and carries no label on screen.

## Which trees change

Only bare ones. From 29 April to 4 November (28 April to 3 November in a leap year) every tree is exactly what it was before this change. City's seasons run on the day of the year, and that is days 119 to 308. Pines and magnolias never change.

| Tree | When bare |
|---|---|
| Most mapped trees | Crown on the top two thirds of the height, over a clear trunk. A crown mapped wider than 9 m also gets the height to carry it, an estimate |
| Large: a row's tallest tenth, 18 m or more as drawn | 24 to 29 m tall, or its mapped height if that is more. **An estimate.** Clear trunk to 30% of that, 1.5 times as thick |
| Crowns the rollout already enlarged to 24 m or more (Ansley Park) | Keep today's height, so the two don't stack. The large ones get a trunk 1.3 times as thick |
| Under 5 m, planted shrubs under 6 m, trees with no mapped height | Keep their shape |
| Within 18 m of the Kendeda walk | Nothing changes: blunt limbs, 56% see-through crown, whole leaf clumps |

- **Width is mapped, not estimated.** A large tree's bare crown is held to about its June width, so it reaches over no new street, track or roof.
- **Limbs** narrow to a near point on every bare tree except the walk's. The triangle count is the same as the blunt ones.
- **See-through crown:** 40% opaque at every distance. The lower tip reaches the foot of the limbs and overlaps the top of the trunk. The Kendeda walk keeps its original shape and 56% opacity.
- **Both tiers pick the same large trees,** from the row's full crown list (`largeCrowns` in `trees/rollout.ts`). A crown takes no place if the plan doesn't draw it, such as one cleared for an Ansley traffic island, or if it stands within 18 m of the Kendeda walk, where crowns are cleared or keep their shape. Low still leaves out about half of the tallest trees, as before. That is separate work.

## Through the year

Each tree follows its own leaf calendar, up to 14 days early or late (`vignette/time.ts` `leafState`). Days here are the tree's own.

- **Shape:** eases to bare over days 322 to 345, and back over 75 to 105. Trunk, limbs, see-through crown and leaves move together.
- **Leaves:** the last five clumps shrink or grow together instead of vanishing whole.
- **Spring:** leaves open from nothing over 12 days. A flowering tree's crown opens at an even rate over 16 days, whether its blossom or its leaves come first.
- **Limbs** appear below 97% leaf. The see-through crown follows below 60–75% leaf, staggered by tree. The Kendeda walk keeps its 35% threshold.

No tree changes height or width by more than 15% in a day. The most any does is 14.7% on High and 13.8% on Low, of 35,009 and 14,766 broadleaves on all 25 boards (`square-board/winter-rows.test.ts`). The Kendeda walk's trees aren't counted: they change as they always have. The rule is tight for small wide crowns, about 5 m tall and 8 m across, so new canopy data could break it. That test would fail.

## Cost

An area's bare trees share one limb mesh and one see-through crown mesh. The two rows beside the Kendeda walk add two more each, for the walk's trees. There are no new shader programs or textures.

`pnpm test:perf` passes with no ceiling raised. Against main:

- **Memory:** heap after garbage collection is 1 to 3 MB lower in nearly every entry, because World no longer stores a limb matrix per tree. The High east walk peaks at 459 MB of 460.
- **Triangles:** about the same in winter and summer. In leaf-out the full board on High rises 6% (3 April: 5.96 to 6.34 million) and the east walk on Low 6% (1.32 to 1.39 million).
- **Draws:** 2 to 4 more where the walk is in view, and up to 14 more on the full board in April.

## Checking it

`web/src/trees/winter.test.ts` holds the rules. `web/src/square-board/winter-rows.test.ts` builds all 25 boards on both tiers and measures every broadleaf each day of fall and spring. `web/src/city/kendeda-trees.test.ts` compares the walk's trees with a recording from main `0601abddb`. The scripts in `scripts/winter-trees/` read what City draws in Chrome, from any checkout. They cover the 12 boards City loads without streaming, not R16, Summerhill or the east rows:

```sh
node scripts/winter-trees/measure.mjs MAIN_CHECKOUT main.json high   # then . branch.json, and low
node scripts/winter-trees/compare.mjs main.json branch.json          # summer, the walk, the 15% rule
.venv/bin/python scripts/winter-trees/overlaps.py main.json branch.json
node scripts/winter-trees/shoot.mjs . OUT high nov,mar ansley,sherwood
```
