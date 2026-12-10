# Citizen O4W and SPX Alley

The BeltLine frontage worker owns the branch and validation. The City coordinator owns integration. The model adds Citizen's upper cladding and balconies, lit trail-level shops, awnings and patios, and refines the lower SPX retail frontage. It avoids end-wall storefronts and places umbrella tables only on the two southern SPX blocks, where they clear the access paths. All affected geometry is more than 110 m south of the rail reservation north of Irwin. [Photo evidence and estimates](../landmarks/citizen-spx-frontage.md)

The rebased model head is `03234f8ed`. The single Claude Sonnet review confirmed the SPX path overlap and Citizen end-wall issues in the earlier pass. Both are fixed in that model head. The City type check and existing east-board tests pass. The final matched 14:00 and 22:00 stills and production budget checks on the rebased head are queued through the untimed Studio wrapper. Then update this handoff and open the second PR for CI. The far packet and white placeholder require `pnpm data:bake` and a web build.

[Sam's angle, 328 m](http://localhost:5370/?view=city&east=1&q=high&cam=2414,-173,-38,65,328&t=2026-11-20T14:00:00-05:00&speed=0) · [Shopfronts, 150 m](http://localhost:5370/?view=city&east=1&q=high&cam=2407,-143,-64,47,150&t=2026-11-20T22:00:00-05:00&speed=0)
