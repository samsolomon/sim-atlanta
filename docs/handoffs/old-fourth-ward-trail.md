# Old Fourth Ward item 2: the Eastside Trail (2026-12-06)

Owner: the east-s6 agent (worktree `east-s6`, branch `old-fourth-ward-trail`). Coordinator: the Air
City-view agent. PR to main, not merged until the coordinator's go.

## Done

- `web/src/terrain/eastside-trail.ts` (with tests): 5.5 m paving and shoulders, the Ponce de Leon, North
  Avenue and Ralph McGill bridges, lamps and their night pools. East-s6 and east-s7 only.
- One-line hooks in `terrain/transport.ts`, `terrain/ground-map.ts`, `terrain/model.ts` and
  `square-board/sections.ts` (the last two approved by the coordinator for the night light maps).
- Decisions, sources and gaps: `docs/landmarks/old-fourth-ward.md`, item 2.
- Stills: `docs/log/old-fourth-ward-trail/`. Cameras (`?view=city&east=1&dev&mindist=20&cam=`):
  North Avenue `2566,-1916,18,52,110`, Ponce `2497,-2164,12,52,110`, McGill `2846,-1509,-40,66,120`,
  trail `2640,-1745,-40,55,260`; McGill side view `2846,-1509,-130,74,70`.

## Cost

No new draws or programs. Low geometry with `?east=1`, measured on `46a325a9e` with the baseline's
tour: **178.6 MB** at the z −3300 street view with S6 mounted (177.6 on `8604bcf48`), 8.4 MB under the
187 MB limit; 160.5 MB at 600 m over S6. The tour's highest reading is 183.3 MB on its R16 leg,
before S6 mounts (182.5 on `8604bcf48`). The two night light maps add about 3.9 MB of texture on Low
and 10.9 MB on High, with mipmaps, which the geometry figures do not include.

## Open, for a follow-up

- The folded piece of wall at the inside corner of the Ponce ramp.
- A faint row of dots across the McGill deck near its south end, seen from overhead.
- A thin ink line beside Ralph McGill is on main too (`mcgill-line.jpg`).

## Deploy

`pnpm data:bake` (terrain code changed) and a rebuild of `web/dist`.

## Next

Item 3, Ponce City Market step 2. Later: the Freedom Parkway overpass in S8, the three-level pond water,
people and bikes (held for the citywide parks work).
