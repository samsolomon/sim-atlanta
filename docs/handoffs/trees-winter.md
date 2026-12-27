# Winter trees (#1280)

Branch `samsolomon/tree-rollout`, from main `0601abddb`. The code is at `e7261e097` plus the review round 1 fixes below. Next: the Studio lead takes it back to review and opens the PR.

Bare trees get a clear trunk, a higher crown, tapered limbs and a gradual fall and spring. Summer and the Kendeda walk's trees don't change. This is the study's round 2 at strength 1, rewritten in the real source with no plugin and no flag. **Heights of large trees are estimates, and no species is known.** Rules: [trees-winter.md](../trees-winter.md).

![Ansley Park and Sherwood Forest on 4 January, before and after](../log/trees-winter/january.jpg)

Day and full night beside main, High and Low, for all three places: [25 November](../log/trees-winter/nov.jpg), [its night](../log/trees-winter/nov-night.jpg), [25 March](../log/trees-winter/mar.jpg), [its night](../log/trees-winter/mar-night.jpg).

## Where it is

- `web/src/trees/winter.ts`: the rules, and the two meshes that draw bare trees.
- `web/src/vignette/world.ts`: applies them in `treeSteps` and `seasonSteps`.
- `web/src/trees/rollout.ts` `largeCrowns`: picks the large trees. `terrain/model.ts` passes them, and the walk's trees, to World.

## Different from the study

- **Blossom trees open at an even rate** instead of easing, still over 16 days. The study left 56 trees on High and 78 on Low changing width by more than 15% in one day. Now none do. Every other tree near the share cameras matches the study to the millimetre.
- **World no longer stores a limb matrix per tree.** The study added 2 to 3 MB of heap, and main's High east walk already peaks at its 460 MB ceiling.
- The walk's limbs now leave the ink mask when a board is disposed. The study leaked them.

## Review round 1

- **Large trees:** a crown the plan doesn't draw (cleared for an Ansley traffic island, or replaced by a species) no longer takes a large tree's place. The ranking and the renderer now share one rule, `notDrawn` in `trees/rollout.ts`. **No tree changes today.** The ten rows checked clear four crowns, all in `midtown-upper`, and none was in the top tenth. City drew the same 14,567 trees on High and 6,634 on Low before and after, on all 12 days compared. R16 wasn't mounted there; its plan alone gives the same 300 large trees.
- **Leap years:** no tree is changed on days 119 to 308. That is 29 April to 4 November, or 28 April to 3 November in a leap year. The code was right and the dates were wrong: every season curve runs on the day of the year, and on main leaves also start to drop on 4 November 2028.
- Each new test fails without its fix: the ranking test with the old ranking, the window test with the old dates.
- Rerun after the fixes: type check, all of `src/trees`, the Kendeda tests, `pnpm build`, and `measure.mjs` with `compare.mjs` on both tiers. All pass. `test:perf`, `audit:ground`, the full `test:release` and the browser tests were not rerun, because no drawn tree moved.

## Checks

Run before review round 1, except the first three rows, which were measured again with the same results.

| Check | Result |
|---|---|
| Summer (days 120, 172, 200, 290, 307), both tiers | Every tree identical to main |
| Kendeda walk, 12 days | 21 trees on High and 6 on Low, all identical |
| Largest one-day change, all 14,546 trees on High and 6,628 on Low | Height 9.3%, width 14.3%. On main: 32.7% and 87.1% |
| Bare crowns over streets, tracks, roofs | High 214, 0, 330 and Low 74, 0, 120, same as main. No new overlap |
| `pnpm test:perf`, all entries, both tiers | Passed, 0 retries, no ceiling raised |
| `pnpm audit:ground` | High and Low identical to main, line for line |
| `pnpm test:release` and the browser tests | Pass in separate runs, see below |
| `pnpm build` | Passes |

- **Tests:** everything passes, but in two runs. `SKIP_BROWSER_TESTS=1 pnpm test:release` exits 0, and the 28 browser tests pass one file at a time (`npx vitest run tests --no-file-parallelism` in `web/`).
  - Plain `pnpm test:release` failed both times on this Mac, and main has the same two problems. Several browser tests start on port 5173 at once, and `follow-north` asks for R16 early under load: 2 of 3 runs on main, 2 of 3 here.
  - Two bake tests also failed at first, on a street bake staged before this change. They pass after `pnpm data:bake`.
  - Two pipeline tests skip because they need pinned release files.
- **Low audit:** compare it with both checkouts freshly baked. A stale bake hides 636 downtown street samples, on main as well.
- **Overlap counts** leave out downtown, King Memorial and Sweet Auburn, whose streets are stored elsewhere.
- **`test:perf` against main:** one full run on each, the branch's on code identical to `e7261e097`. Both used the older street bake. High east walk peak 460 to 459 MB, so there is still almost no room. Low east walk: geometry 186.6 MB both, heap after GC 343 to 341, peak 371 to 374 (ceiling 400). High visit 98 programs both. Textures the same in every entry. Low R16 reads 1.19 million triangles against 1.02 on main, but main's run was the odd one: release 77's own runs read 1.19 million too. The other costs are in [trees-winter.md](../trees-winter.md#cost).
- **Garden lights:** five of the 13 trees that hold the light curtains stand 21 to 25 m from the walk, so they change shape. The curtains still hang inside their crowns, checked on 14 December by day and night.

## Not done

- No phone run. Late March and early April matter most, when leaves, limbs and see-through crowns all draw.
- Low still leaves out about half of the tallest trees. That needs its own issue.

## Release

No data source, format or on-screen label changes, so `data-model.md` stays as it is. Terrain shapes don't change, but `terrain/model.ts` has a few new lines, so the downtown street bake goes stale. Run `pnpm data:bake`, then rebuild `web/dist`.
