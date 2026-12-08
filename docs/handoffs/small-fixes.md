# Small fixes handoff

- Owner and integration owner are the small-fixes worker. Branch `small-fixes`, based on `f04f6fdeb065cbd34773effe6cbe398728f875b1`. Both reviewers cleared the source and evidence at `d71346590b815a79425365a595cd38fd95985fcb`.
- Ponce City Market's pole now uses the same existing lit mesh as the flag's white stripes. The Fifth Street raised bed has a separate height reference within the shared leaf shader.
- The north and east clamps near Ansley behaved as expected in the tested drags and orbits. The evidence records the exact targets and settled poses.
- `pnpm data:bake`, `pnpm test` and `pnpm build` passed locally after staging the current east board and canopy packs. The Mac browser suite passed, including camera input, board exterior, north follow and link targeting.
- The full head `pnpm test:perf --no-build` passed without a retry or a late program compile in either tier. The Low east walk peaked at 349 MB heap versus 348 MB on main, with 173.6 MB peak geometry on both.
- Deployment needs `pnpm data:bake`, a rebuild of `web/dist` and a redeploy. The terrain sources are part of the ground-bake fingerprint. The PR uses the existing map data packs.
- The lawn trunk nearest the raised-bed lighting box is 6.21 m clear in z. Its clumps can reach at most 4.52 m from the trunk even on Low. The raised-bed clumps can reach at most 3.01 m and their trunks are at least 4 m inside the box. The matched overhead view shows the intended separation.
- [Ponce comparison](../log/small-fixes/pcm-comparison.jpg) · [Fifth Street comparison](../log/small-fixes/deck-comparison.jpg) · [Camera URLs, full frames and Ansley probes](../log/small-fixes/README.md)

## Checks and budgets

| Budget | Base | Head | Limit |
| --- | ---: | ---: | ---: |
| Low east walk peak heap | 348 MB | 349 MB | 355 MB |
| Low east walk peak geometry | 173.6 MB | 173.6 MB | 190 MB |
| Low east walk settled geometry | 172.7 MB | 172.7 MB | 190 MB |
| Low Ponce close view geometry | 157 MB | 157 MB | 190 MB |
| High night full-board draws with east enabled | 486 | 486 | 495 |
| High night full-board programs with east enabled | 94 | 94 | 100 |

The Low Ponce close run uses the tower camera from the matched frames with East S6 mounted. It also held at 101 draws and 81 programs on both builds. The largest submitted Low geometry figure in the full head suite was 184.5 MB at R16. No newly compiled programs appeared in the Low or High sweeps.

Next action is coordinator review after CI. [PR #898](https://github.com/samsolomon/sim-atlanta/pull/898) · [CI](https://github.com/samsolomon/sim-atlanta/pull/898/checks)
