# AFC tower detail · 25 December 2026 · Refs #1244 and #1228

Branch samsolomon/afc-towers from 95095239d. Lab only. [Renders, sources, limits and draw budget](../log/afc-tower-detail/README.md).

Placement: `finish=batch` is the base form on both tiers (High 6,267 triangles, Low 5,823). On High, `finish=grid` (5,723) replaces it only near the towers. Follow the [placement rule](../log/afc-tower-detail/README.md#placement-rule). It is not built. The reserve is 6,340. Sam approved the silhouette in a30bda0f4. Openings, lid and clearances are unchanged.

The landmark batcher cannot hide one merged landmark today, and the swap needs that.

Estimated: ridge profile, bridge undersides, plinth courses, retaining wall, one lit row per floor and all night lighting.

Grok reviewed f7ed39988 and 961faea4c. The second review led to stronger tests and no model change. Next: Sam's and the coordinator's go on the exact head of the draft PR. A full `pnpm build` needs `web/public/data` copied from a sibling worktree.

Before a bake: count draws and programs in the City, check roof shadows, thin pieces under the ink pass at 150 m, and `pnpm audit:ground` in the City.
