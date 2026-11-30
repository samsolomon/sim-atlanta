# Studio weather light handoff (2026-11-30)

Owner: the lighting agent on the Mac Studio (worktree `weather-light`). Coordinator: the Air City-view
Claude. Two PRs for release 26; neither merges until the coordinator has seen the sheets and says go.

- `samsolomon/weather-light` (this PR): the look. `web/src/city/cloud-veil.ts`, `sky-look.ts`,
  `twilight.ts`, and `uLift` in `web/src/vignette/grade.ts`.
- `samsolomon/shadow-edge`: the shadow edge fade and reach. The coordinator runs the A16 for it.
- Both append to `docs/build-log.md`: whichever merges second resolves that.

## Next

1. Coordinator: show Sam the toned-down frames (`toned-*.jpg`), then give merge-batches the go: this
   PR first, then `samsolomon/shadow-edge`. Sam asked for the backdrop toned down; done.
2. Open for Sam: noon at the Centennial opener (overcast brightest), and the faint warm sun from 3°
   below the horizon.
3. Merging both PRs conflicts in `web/src/city/city.ts` (the two new import lines: keep both) and
   `docs/build-log.md` (keep both entries). The local branch `study/merge-both` has that resolution;
   it built and passed the web tests.
4. Not started: shadow reach on Low; a distance haze and a stronger key were studied and left out.

## State

- Study code (never merge): local branch `study/light-levers`.
- Study sheets: branch `study/weather-light-sheets` on GitHub (public repo, about 60 MB of images).
  Delete it once Sam has finished with the sheets.
- Capture and sheet scripts lived in the session scratchpad and are not kept.
- Data came from the `heap-765` worktree's staged `web/public/data`, plus `pnpm data:bake`.
- Web only: no `pnpm data`; a release needs a `web/dist` rebuild.
