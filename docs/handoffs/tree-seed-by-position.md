# Tree seeds by position

Owner: merge integrator. Branch `samsolomon/tree-seed-by-position`.

A mapped tree's kind and colour now come from `cellRandom(x, z)` (`web/src/vignette/geom.ts`), not
from its place in the list. The scatter used without a canopy map still uses one stream.

- One-time visible change: nearly every generic canopy tree, and all 29 share previews.
- Deploy: rebuild `web/dist` (previews included). No new data.
- The species rollout already seeds by position. Its second round keeps a fixed number of candidates,
  so an edit can still swap a tree at that cut-off.
- Evidence: `docs/log/tree-seed/` (stills at 3 views, share-preview sheet).
