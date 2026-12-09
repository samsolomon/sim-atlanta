# Skatepark and North Avenue entrance

- The skatepark worker owns the branch. The Studio coordinator owns integration.
- The model is `5f725f82a` on `3a5c552ae`. Claude and Grok cleared that revision after the path-edge fix. Later commits contain evidence and handoff notes.
- The matched Orca captures and production comparison are complete. Default High day and night stay at 99 programs. The High night board stays at 486 draws. Both Low close views add zero geometry bytes. [Matched stills and counters](../log/skatepark/README.md)
- The landmark notes record sources, estimates and reproducible review cameras. [Landmark notes](../landmarks/skatepark.md)
- The complete `pnpm test`, `pnpm build` and `pnpm data:bake` passed. The full-city ground runner completed High and stalled on Low. A paired audit using the same solver and assembled eastern row meshes confirmed zero new penetrations on either tier.
- The next step is coordinator review and merge approval after CI.
- For release packaging, run `pnpm data:bake` to refresh the east far form, then rebuild `web/dist`. The source-data pipeline needs no regeneration.
- Local setup refreshed the ignored east S7 and S8 packs from this worktree’s staging logic. It also refreshed east S6 to satisfy the full-board bake’s seam validation. The tracked source packs were untouched.
