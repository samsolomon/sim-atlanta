# Ansley clubhouse handoff

Ported from the archived `study/ansley-clubhouse` (`b0f69ba1`, in `~/Archive/sim-atlanta-worktrees-2026-11-26/all-local-branches.bundle`) onto main `3e9ff2c65` as fresh commits, by the clubhouses-port worker. Not merged or rebased: the study branched from an old base.

- **Carried:** `web/src/city/ansley-clubhouse.ts`, `surfaces.graniteAshlar()` (cherry-pick of `12291227`, a new `granite-ashlar` kind appended to `SURFACE_KINDS`), the dispatch line in `terrain/model.ts`, the evidence in `docs/log/ui/ansley-clubhouse/`.
- **Changed for main:** the grounds (pool, apron, drive, bed, hedges, spruces, flagpole) no longer make their own `landscapeMesh`. `ansleyClubGround(ground, builder)` appends to the golf-flag mesh (`terrain/golf.ts`, packed), and the tee markers moved onto that mesh, so draws and programs match the base on the full-board frames (numbers in the evidence README). `sections.ts` no longer disposes a separate grounds mesh.
- **Not carried:** `e73af591` (broadleaf trunks run into the centre clump, a change to every tree in `vignette/world.ts`). It is not landmark work and is not on main; decide it separately. The study's old stills were also dropped (they show the Nov 25 board); all stills here are new.
- **Deploy:** `web/src/terrain/golf.ts` changed, so `pnpm data:bake`, rebuild and redeploy.
- **Open:** minor ink speckle along the drive's draped edges in the close view; no night photograph exists, so the warm panes are illustrative.
