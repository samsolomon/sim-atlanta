# AFC tower detail · 25 December 2026 · Refs #1244 and #1228

Branch samsolomon/afc-towers from 95095239d. Lab only, not pushed. [Renders, sources, limits and draw budget](../log/afc-tower-detail/README.md).

Proposed version: `finish=grid` on High (5,723 triangles) and `finish=batch` on Low (5,823), against the 6,340 reserve. Sam approved the silhouette in a30bda0f4. Openings, lid and clearances are unchanged.

Open decision: the grid needs one High draw by day and two after dark, plus one when shadows refresh. The Buckhead strip has no High selection draw to spare at its peak (220 of 220). Nothing is funded, and `finish=batch` on High (6,267) is the version that needs none.

Estimated: ridge profile, bridge undersides, plinth courses, retaining wall, one lit row per floor and all night lighting.

Next: the Grok review, then a draft PR after the coordinator's go. A full `pnpm build` needs `web/public/data` copied from a sibling worktree.

Before a bake: check roof shadows, thin pieces under the ink pass at 150 m, and `pnpm audit:ground` in the City.
