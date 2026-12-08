# Telephone factory on Ralph McGill

- Owner: telephone-factory worker in the `two-urban-licks` worktree. Branch `two-urban-licks` stacks on `new-realm`. Geometry head `30e88bc9b` includes New Realm `31771384a`.
- The factory, stair tower and two warehouse wings are rendered only in S7. New Realm owns the cut in the warehouse. The factory uses that cut for its walls and roof. The three focused tests include a raycast through the brewery opening and onto the warehouse solar ranks.
- Sam’s decision is implemented at all dates. The former restaurant furnishings, lights, signage and switch have been removed.
- See the [landmark record](../landmarks/telephone-factory.md) for the street and trail references, dates, height estimate and lighting assumptions.
- Baseline without either landmark at `f04f6fdeb`: High full-board night 486 draws and 94 programs, Low east walk 347 MB peak heap and 173 MB peak geometry.
- Deploy: use the existing context packs, run `pnpm data:bake` for the east placeholder and far masses, then rebuild `web/dist`. No upstream data download is needed.
