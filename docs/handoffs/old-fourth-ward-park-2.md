# Old Fourth Ward item 1, step 2: park detail (2026-12-06)

Owner: the east-s6 agent (worktree `east-s6`, branch `old-fourth-ward-park-2`). Coordinator: the Air
City-view agent. PR to main, not merged until the coordinator's go. Builds on #858 (merged, 188ec0f4f).

## Done

- `web/src/city/fourth-ward-park-detail.ts`, called from `fourth-ward-park.ts`: black steel railings on
  the high edge of walls dropping 1.2 m or more, a curved concrete overlook off the west bank, a static
  fountain spray, reeds and rocks at the shore. All in the shared structures mesh: 0 draws, 0 textures.
- `fourth-ward-park-tiers.ts`: the terraced rim, three granite tiers built up from the water line (Sam's artistic exaggeration; no ground cut; terraced rim). Fades near the stage and the mapped walls.
- Tests in `fourth-ward-park-detail.test.ts` (jet in the water, overlook from the bank, board halves sum to the whole).

## Not done

- The cascade: no source fixes its position. The depth question waits for Sam's answer via the coordinator.

## State

My dev servers and headless Chromes are stopped. Deploy: no data change; a rebuild of `web/dist`.

## Cost (Low, park view, 14:00, perf lock held; base = main with #858)

Geometry 156.5 to 156.4 MB (no change), programs 81 both ways (80 at 22:00), draws 30 and 50 both ways, Low +1.6k triangles; High +1.6k of 3.07 M, 96 programs both ways.
