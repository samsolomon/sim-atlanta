# Studio lighting study, final handoff (2026-11-30)

Owner: the lighting agent on the Mac Studio (worktree `weather-light`). Coordinator: the Air
City-view Claude. The agent's work is finished.

## Status when written

- #774 (look) head `75a998d18` and #775 (shadows) head `911985853`: CI green, not yet merged. The
  coordinator approved the toned-down backdrop.
- merge-batches merges #774, then #775, and runs `test:perf` on the merged main. They conflict in
  `web/src/city/city.ts` (keep both import lines) and `docs/build-log.md` (keep both entries). The
  local branch `study/merge-both` (`aba327fa4`, on main `c9f39ca08`) holds that resolution; `pnpm build`
  and the web tests (1865 passed, 1 skipped) passed on its code.
- #775 needs the coordinator's A16 run before release 26 ships.
- Web only: no `pnpm data`; the release needs a `web/dist` rebuild.
- Not reviewed by Codex (both rounds were used): the snow sky fix, the -3° shadow reach gate, and the
  toned-down and blue-hour backdrop colours.

## Parked ideas

- **Cloud shadows.** City draws none. The dark band Sam saw was the shadow camera's box.
- **Street-level sky.** At the cameras studied the studio table covers the whole background, so
  `scene.background` never shows. A visible sky for low views is separate work.
- **Centennial noon ladder miss.** The camera faces the sun and sees shaded walls, so overcast stays
  brightest (86 against clear's 83; main before #774: 98 against 87). Cause: full cloud's extra sky fill
  (`overcastShare` in `web/src/city/cloud-veil.ts`).

## Smaller things left

- A faint warm sun lights the city and casts shadows down to about -3°.
- Around 10:00 the clear backdrop is only a faint blue-grey; the 24° stop in `sky-look.ts` sets it.
- Low keeps its 520 m shadow box. A live zoom across High's box steps has not been watched, only stills.
- Studied and left out: distance haze, a stronger key, a warmer noon key.

## Cleanup, once Sam is done with the sheets

- Delete `study/weather-light-sheets` on GitHub (public repo, images only). Some sheet links in the PR
  bodies point at its commits.
- Delete the local branches `study/light-levers` (lever switches, never merge) and, after the merge,
  `study/merge-both`.
- No dev servers or browsers are running, and the perf lock is not held.
