# Studio memory work handoff (2026-11-29)

Owner: the memory agent on the Mac Studio (worktree `white-far-memory`). This session is being retired.
Everything below has merged, and the A16 gate passed.

## Merged

| PR | What | Measured |
| --- | --- | --- |
| #742 | White far form on Low (no coloured far boxes built) | Low −8.5 MB |
| #748 | Landmark opener: BofA, Ansley, Centennial; `?open=board` keeps the full board | Default-view budget re-based on the opener |
| #750 | Shadow-depth prewarm (`core/prewarm.ts`) | Low clock sweep has 0 late compiles; `_lateCompiles` is empty |
| #752 | 2c: building colours, normals and style ids packed to bytes; near houses freed 5 s after they leave the near band | Low −13.5 MB, High −18 MB, R16 route −35 MB (Low) and −52 MB (High) |
| #753 | Phones rotate between BofA and Centennial; Ansley wide-only, opened at 1287 m on High | High Ansley 282.6 MB (ceiling 300) |

## Open ideas (not started; each needs a coordinator decision)

- **Ansley on Low in wide windows.** It measured 178.3 MB at 1287 m against the 190 ceiling, so the
  2400 m minimum (`opening-shots.ts`, `minDist.low`) could go. The coordinator chose to keep it for now.
- **The houses far-far mesh on Low** (`house-lod.ts` `farFarMesh`, about 3.2 MB). Beyond 15 km the white
  far form hides the whole houses group, so this mesh may never show on Low. Check `VERY_FAR_M` (12 km)
  against `FAR_BUILDINGS_M` (15 km) before removing it.
- **High programs sit at 100 at the Centennial opener** (zero headroom; flagged in `docs/perf.md`).
  A new program anywhere near downtown needs an offset.

## Notes for the next agent

- Every browser run on the Studio takes `~/Developer/perf.lock` (mkdir), counts-only runs included. Put a
  trap on EXIT, INT, TERM and HUP. Background jobs time out at 2 h, so queue only short windows.
- A one-off "board night −9%" on the A16 was device variance: rotated pairs measured 41.7 against 41.8 fps.

## State

No services are running, and I hold no lock. The worktree's branches have all merged.
