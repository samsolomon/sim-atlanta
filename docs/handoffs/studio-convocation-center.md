# Convocation Center handoff (2026-12-03)

Owner: the convocation agent on the Studio (worktree `row1-convo`, branch
`samsolomon/convocation-center`). Coordinator: the Air City-view Claude.

- **Model:** `web/src/city/convocation-center.ts`, mounted by the landmark dispatch in
  `web/src/terrain/model.ts`, so it unmounts, batches, lights and bakes its white masses with the row.
- **Research:** `docs/landmarks/convocation-center.md`. Stills: `docs/log/convocation-*.jpg`.
- **Cameras:** `?view=city&stream=eager&t=2026-11-20T14:00:00-05:00&speed=0.001` (night `T22`),
  north-east `cam=272,1258,216,70,330`, south-west `cam=268,1266,36,70,330`.
- **Deploy:** `pnpm data:bake` (ground code hash and row 1's white masses), a `web/dist` rebuild
  and a redeploy.
- **Shared with the cauldron work:** both add to the same dispatch chain and rebake `south.bin.gz`.
  Keep both lines, then bake once.
- **Next:** a still framed with the cauldron once its model has merged.
