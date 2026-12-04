# Row 1: Olympic cauldron tower

PR [#825](https://github.com/samsolomon/sim-atlanta/pull/825), branch `samsolomon/olympic-cauldron`
(head: the PR's). Owner: the cauldron agent. Next: the coordinator's look and merge go, after CI. Model: `web/src/city/olympic-cauldron.ts`, dispatched from the
landmark list in `web/src/terrain/model.ts`. Evidence and sources:
[docs/landmarks/olympic-cauldron.md](../landmarks/olympic-cauldron.md); stills in
`docs/log/ui/olympic-cauldron/`.

- **Deploy:** `pnpm data:bake` (ground bakes and the white placeholder), a `web/dist` rebuild, a redeploy.
- **Decided by Sam:** the rings and "Atlanta 1996" are kept as built.
- **Before release:** re-check the cauldron's announced move.
