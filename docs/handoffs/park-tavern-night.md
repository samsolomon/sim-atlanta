# Park Tavern night lights (branch samsolomon/tavern-night)

- `web/src/city/park-tavern.ts`: warm gable panes (wall colour by day), lit tower round windows, belfry and
  door lanterns in the wash batch, a light-wood eave band, `parkTavernPools`.
- `World.spillSteps` (`vignette/world.ts`) and the `spill` build option (`terrain/model.ts`): a small night
  light map on the board alone, for a row with no street light map. S5 is such a row.
- Deploy: web only. It touches `web/src/terrain`, so rebuild with `pnpm data:bake` as usual.
- Stills: `docs/log/park-tavern-night/`. Sources and estimates: `docs/landmarks/park-tavern.md`.
- Open for Sam: the eave lights are seen in winter and holiday photos only, and City shows them all year.
