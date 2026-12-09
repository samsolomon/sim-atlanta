# Piedmont Park details handoff

Owner is Codex on `samsolomon/piedmont-park-details`. State is plan approved and baseline reshot. Sam accepted all six defaults on 2026-12-08. [PR #900](https://github.com/samsolomon/sim-atlanta/pull/900) carries the current branch head. Both final reviews examined evidence commit `65a22847f` before this handoff and build-log entry.

- [Plan and Saturday counts](../landmarks/piedmont-park-details.md)
- [Eight composites and camera URLs](../log/piedmont-park-details/README.md)
- Before and after #895, Piedmont held 115 and 41 on High at 960 and 1,480 m, and 61 and 22 on Low. The after candidate counts were 249 and 172 on High and 130 and 89 on Low. Neither cap bound.
- The future combined allowance is up to +0.579 MB High geometry, +3 High night draws, +0 MB Low geometry, zero programs and zero textures. This docs-only branch did not run base/head benchmarks. [Historical #895 budget measurements](../log/ui/park-people/trail-density.md)
- The local CI-equivalent tests and web build passed after restaging the east packs with the checkout’s staging script. CI status is on PR #900. The capture-only timer worked around Orca’s stalled native animation frames. The matched reshoots hide the opening canvas and retain the original cameras and clocks.
- The capture servers and tabs are closed. This PR has no deployment, web rebuild, `pnpm data` or `data:bake` requirement. Implementation will need the web build, with data work as noted in the plan.

Next, land the entrances and Oval, then the Greystone approach. Sam cleared the small dog enclosure and Park Tavern edge to follow in that order. Hold the large enclosure for the reserved rail strip. Register current photo or survey anchors before building.
