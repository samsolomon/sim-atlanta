# Skatepark and North Avenue entrance

- Owner: skatepark worker. The Studio coordinator owns integration.
- State: `skatepark`, model commit `5f725f82a` on `3a5c552ae`. Both read-only code reviewers cleared the model after the path-edge fix.
- The matched Orca captures are complete. The production comparison is running before the PR opens. [Matched stills](../log/skatepark/README.md)
- The landmark notes record sources, estimates and reproducible review cameras. [Landmark notes](../landmarks/skatepark.md)
- Deploy: run `pnpm data:bake` to refresh the east far form, then rebuild `web/dist`.
- Local setup refreshed the ignored east S7 and S8 packs from this worktree’s staging logic. It also refreshed east S6 to satisfy the full-board bake’s seam validation. The tracked source packs were untouched.
