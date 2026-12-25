# AFC tower detail · 25 December 2026 · Refs #1244 and #1228

Branch samsolomon/afc-towers from 95095239d. Lab only, not pushed. [Renders, sources and limits](../log/afc-tower-detail/README.md).

- a30bda0f4: stepped roofs, ridge, penthouses, bridges, lobes and atrium. Sam approved this silhouette.
- 541b0f8e4: facade, bases, courtyard entrance and opening surrounds.
- 84e98e12d and the commit after it: bases seated on the ground, lit panes on the glazing grid, and a fallback finish for the City landmark batch.

| Total triangles, reserve 6,340 | High | Low |
|---|---:|---:|
| Current finish (`finish=grid`) | 5,547 | 5,171 |
| Fallback (`finish=batch`) | 6,317 | 5,849 |

No draw is funded, so production should take the fallback: it joins the existing batch without another draw. It loses the fine grid and the concrete joints. Openings, lid and clearances are unchanged. The ridge profile, bridge undersides, plinth courses and night lighting are estimated.

Next: the Grok review on the final head, then a draft PR after the coordinator's go. A full `pnpm build` needs `web/public/data` copied from a sibling worktree.

Before a bake: check roof shadows, thin pieces under the ink pass at 150 m, and `pnpm audit:ground` in the City.
