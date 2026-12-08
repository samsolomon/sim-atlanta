# Trail density handoff

- The trail-density worker owns branch `park-people-trail-density` in Studio's `park-people` worktree.
- Code head `756539e85fa8ddd06c15b13cec4f75defa8c0502` is rebased on `f04f6fdeb`.
  The original `826ecf29c` was pushed and verified before the rebase.
- At the Saturday peak, East S6 measured one eligible figure per 9.7 m on High and 19.5 m on Low.
  The 8 m and 16 m peak spacing stays in place. [Stills, counts, and camera URLs](../log/ui/park-people/trail-density.md)
- `pnpm test` and `pnpm build` passed. The local setup used refreshed board and canopy packs
  and a successful `pnpm data:bake` after the copied East S6 data failed the first bake.
- Grok found no issues. Claude identified a plausible risk of park thinning in a wide view that
  reaches the shared cap. The matched park and wide Fourth Ward views kept the same park counts.
- Studio measured 60 fps in every park and trail sample. Low east-walk peaked at 348 MB heap
  and 173.6 MB geometry on both revisions. High night with the east on drew 486 calls with
  94 programs on both revisions. [Performance numbers](../log/ui/park-people/trail-density.md#east-performance-budgets)
- Full `pnpm test:perf` passed 26 entries and both program sweeps with zero retries.
- Rebuild `web/dist` and use the normal redeploy. City assembles park routes at runtime
  from the existing road and terrain data. Data generation and baking are unnecessary for this change.
- The next step is coordinator review and merge approval.
