# South band preparation handoff (2026-11-29)

Owner: the south-band-prep agent on the Mac Studio (worktree `south-band-prep`, branch
`samsolomon/south-band-prep`). Coordinator: the Air City-view Claude. The PR is a draft: merge
only on the coordinator's go.

## Done

- [`docs/south-band-plan.md`](../south-band-plan.md): extent, data inventory, lost-deck survey,
  road and bank risks, landmark shortlist, perf budget, build sequence.
- Tools, results, maps and cameras in [`docs/log/south-band/`](../log/south-band/tools/README.md).
- No City code, scene geometry, pipeline stage or board wiring changed. Nothing needs
  `pnpm data`, a rebuild or a redeploy.

## Next

1. Sam: the five decisions at the top of the plan (south edge, outline step, landmarks, cauldron,
   memory).
2. The build agent starts at plan §7 step 0: road-kit-i20 and its bank-carve follow-up merged.
3. Re-measure against `test:perf` on the build's base: the plan's figures span several commits.

## State

- No services running; no perf lock held.
- Local only, gitignored: `.venv`, `data/raw/ept` (lidar tiles), `data/raw/meta_chm`, and
  `web/public/data` copied from the `merge-batches` worktree.
- Other downloads sat in the session scratchpad and are not needed again: the tools re-fetch them.
- For the junction owner: the plan's §3 notes two unmapped deck-like surfaces on today's board.
