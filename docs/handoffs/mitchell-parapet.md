# Mitchell Street crossing footway: no parapets on the roadway · 2026-12-15

Owner: the wavy-viaducts worker. Branch `samsolomon/mitchell-parapet`, off main 652089bd0 (#1010).
Next: the coordinator reads the diff and gives the merge go. Deploy: `pnpm data:bake` and a rebuild
(`web/src/terrain/transport.ts` changed), not `pnpm data`.

The footway whose first point is (-490.94, 85.89) crosses Mitchell Street's roadway near (-495, 92) and
stood its parapets on the carriageway. `ROAD_CROSSINGS` lists it with Mitchell's centreline and a 5.2 m
half-width; `onCrossedRoad` drops the footway's parapets inside that band. Its grey tread stays, so it reads as
a crossing slab ([close](../log/mitchell-parapet/crossing-full.jpg), [wider](../log/mitchell-parapet/parapet.jpg),
High and Low, main against branch).

Lint (browser, both tiers): only the downtown step count moved, 273 to 275 m and 12 to 13 sites at High and Low,
so the ceiling is now 275 / 13, with the reason in `_stepNote` of `web/src/core/road-kit-budget.json`. Nothing else
moved (stacked road and walk, open edges, bridge rows, paint overlaps all equal main). tsc clean;
`src/terrain src/city/road` 373 passed, 1 skipped.

No test: the parapets are drawn in the baked mesh, which the unit tests do not read; the evidence is the stills
and the lint number.
