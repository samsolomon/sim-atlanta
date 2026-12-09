# Hulsey Yard kit

The yard-kit worker owns the branch. The coordinator owns the merge decision. The yard integrates the merged rail rollout at `608f707d3`. The next step is the matched production capture and budget comparison. [Survey, counts, assumptions and reuse plan](../landmarks/hulsey-yard.md)

The February aerial puts the 1,052 m string on spur `osm:way:9260640`. The fixture places 37 illustrative cars and 375 illustrative boxes. It also restores the roof over the mapped western truck inspection lanes, two paired-head masts and the Wylie panel fence. PR #924 keeps this spur in the #921 physical rail fixture; the new R16 and Brookwood row-pack path remains intact. The freight simulation and timetable keep their existing paths.

| Frame | Camera and clock |
|---|---|
| Day | [Sam’s camera at 14:00](http://127.0.0.1:5319/?view=city&east=1&q=high&cam=2554,116,-71,67,928&t=2026-11-20T14:00:00-05:00&speed=0) |
| Full night | [Same camera at 22:00](http://127.0.0.1:5319/?view=city&east=1&q=high&cam=2554,116,-71,67,928&t=2026-11-20T22:00:00-05:00&speed=0) |
| East apron | [Stack rows and parked string](http://127.0.0.1:5319/?view=city&east=1&q=high&cam=3210,84,-50,55,380&t=2026-11-20T14:00:00-05:00&speed=0) |

Both tiers retain all 37 cars. The terrain test samples both truck centres on every car against the actual S9 surface. The maximum difference was 1.9 mm Low and 2.3 mm High.

The fresh worktree copied staged static data, regenerated east packs using this checkout’s square-board staging script, and ran `pnpm data:bake`. Release with a fresh bake, `pnpm build` and a Worker static-asset redeploy. No new feed, credential or upstream request is needed.
