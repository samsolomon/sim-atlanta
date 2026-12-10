# Mount profile: parked until the A16 is back

- **Owner:** City coordinator (runs the phone). The mount-profile worker has finished.
- **Branch:** `mount-profile` (pushed, never merge: it carries timing marks in `web/src`). Based on
  main `570723138`.
- **State:** measured on the Studio only (6× throttle). **No A16 numbers yet.**
- **Next action:** run `~/Developer/ref/codex-batch/mt-mp/A16-RUN.md` (Studio) when the phone is back,
  then analyse with `tools/mount-profile/README.md`. Step 2 there (`run.mjs --mode android`) has not
  been tried on a phone.
- **Results so far:** `~/Developer/ref/codex-batch/reports/mount-profile.md` and the two raw output
  files beside it.
- **Don't rebuild the frozen dist** (`mt-mp/dist`): the tarball's checksum and its source maps go
  with it. Any `web/src` change also needs `pnpm data:bake` first.
