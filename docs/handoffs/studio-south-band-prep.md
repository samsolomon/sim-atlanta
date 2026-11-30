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

## Decided (Sam, 2026-11-29)

Row 1 only (`summerhill-north`, z 1100…1500), then the east. Rows 2 and 3 are deferred. Landmarks:
the cauldron as it stands, and Grant Mansion if in the row. Stream; raise no ceilings. The plan
also gained the BeltLine loop's extent (87.1 km² board with a 300 m margin).

## Next

1. Answer the plan's three open points: Grant Mansion crosses the edge by 3.4 m; the Convocation
   Center is in the row but unnamed; and the flyovers stop at z 1100 while row 1 is white.
2. The row 1 build starts at the plan's "Build sequence, row 1" step 0: the bank-carve PR merged.
   #756 and 2c are already in.
3. Re-measure against `test:perf` on the build's base: the plan's figures span several commits.

## State

- No services running; no perf lock held.
- Local only, gitignored: `.venv`, `data/raw/ept` (lidar tiles), `data/raw/meta_chm`, and
  `web/public/data` copied from the `merge-batches` worktree.
- Other downloads sat in the session scratchpad and are not needed again: the tools re-fetch them.
- For the junction owner: the plan's §3 notes two unmapped deck-like surfaces on today's board.
