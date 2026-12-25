# AFC tower detail · 25 December 2026 · Refs #1244 and #1228

Branch samsolomon/afc-towers from 95095239d. Lab only, not pushed. [Renders, sources and limits](../log/afc-tower-detail/README.md).

- a30bda0f4: stepped roofs, ridge, penthouses, bridges, lobes and atrium. Sam approved this silhouette.
- 541b0f8e4: facade, bases, courtyard entrance and opening surrounds.

High is 5,640 triangles and Low 5,242, against the 6,340 reserve. Openings, lid and clearances are unchanged. The ridge profile, bridge undersides and night lighting are estimated.

Next: Sam looks at the detail renders, then the Grok review, a full `pnpm build` on the final head and a draft PR. `build:app` passes. The full build stops at the share previews because this worktree has no map data; copy `web/public/data` from a sibling first.

Decide before any bake: the glazing grid uses a hooked shader, which the City's landmark batcher skips. Drop the grid or fund one High draw.
