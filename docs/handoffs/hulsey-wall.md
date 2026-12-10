# Hulsey Yard wall handoff

The Hulsey wall worker owns the branch. The City coordinator owns the merge decision for release 44. The reviewed implementation is at `141e05f39`. The Krog approach clearance and joint-width corrections are at `d799d2cb5`. Paint overlaps use distinct depths at `37fdf380d`. The subsequent art pass at `d5b0349c6` paints to the cap and ground, with sweeping fields, outlined mid-size forms and irregular clusters of small marks. The third paint pass at `a669d39e2` replaces those sweeps with overlapping pieces. [Wall survey and art plan](../landmarks/hulsey-wall.md)

The 535 m wall follows the Wylie path from its turn near Krog. The cap is 3.15 m above trail grade, with the measured central section extrapolated elsewhere. The new wall replaces the overlapping run of the earlier south fence. The trail keeps its four-metre width. The new polygon artwork is illustrative and shared by both quality tiers. Geometry is 4,683 High and 2,867 Low triangles before the removal of 1,104 High fence triangles.

| Matched view | Before and after | Camera |
|---|---|---|
| Apron day | [Stills](../log/hulsey-wall/apron-day.jpg) | [550 m, 14:00](http://127.0.0.1:5380/?view=city&east=1&q=high&cam=2890,122,-34,65,550&t=2026-11-20T14:00:00-05:00&speed=0) |
| Apron full night | [Stills](../log/hulsey-wall/apron-night.jpg) | [550 m, 22:00](http://127.0.0.1:5380/?view=city&east=1&q=high&cam=2890,122,-34,65,550&t=2026-11-20T22:00:00-05:00&speed=0) |
| Trail day | [Stills](../log/hulsey-wall/trail-day.jpg) | [48 m, 14:00](http://127.0.0.1:5380/?view=city&east=1&q=high&cam=2890,142,-63,65,48&dev&mindist=20&t=2026-11-20T14:00:00-05:00&speed=0) |
| Trail full night | [Stills](../log/hulsey-wall/trail-night.jpg) | [48 m, 22:00](http://127.0.0.1:5380/?view=city&east=1&q=high&cam=2890,142,-63,65,48&dev&mindist=20&t=2026-11-20T22:00:00-05:00&speed=0) |

The final joint crops show the bend at [48 m](../log/hulsey-wall/bend-close.jpg) and [158 m](../log/hulsey-wall/bend-wide.jpg). The [Krog approach](../log/hulsey-wall/tunnel-mouth.jpg) stays open. [Low at 48 m](../log/hulsey-wall/trail-low.jpg) shows the same designs on the plain wall. Direct ground sampling found zero base gaps in 2,442 samples per tier.

Development Chrome comparisons used baseline `45a3d9cf9` and code head `d799d2cb5`. The corresponding day and night frames both submitted 95 programs. The apron submitted 139 day and 157 night draws on both branches. The trail submitted 143 day and 161 night draws on both branches. The production budget runs and CI results belong on the PR.

The web type check and ten selected yard tests pass. The Codex Astra low review confirmed two findings in `141e05f39`. The west end now stops clear of the paved Krog path, with a regression test. The concrete joints now use the full four-metre pavement width. The release needs `pnpm data:bake`, a rebuild of `web/dist` and a Worker asset redeploy. Shared edits are the furniture entry point and perimeter fixture under `web/src/city`, and the `ground-map.ts` paint hook and optional path-joint width under `web/src/terrain`.
