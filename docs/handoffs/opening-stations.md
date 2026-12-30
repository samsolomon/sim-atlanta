# Buckhead opening stations · Refs #1309

The track owner wires the hooks after both branches are ready. The branch starts at `5c24f6e2b` (draft #1492). The strip switch remains off.

- Far draw input is `stationGeometry(id, 'far', tier)` in `station-mount.ts`. Append its packed attributes and rebased indices to the shared rail batch. Its lamp data is a flat stream of five floats per entry, in order vertex, red, green, blue and gain. Add the destination vertex offset to each lamp. Keep each station’s first index and index count in the resident prefix before `approachStart`.
- Use `stationMount(id, root, index, first, count, ledger)` for the near draw. Call `update(camera.position, ready, night, wet)` after road and detail publication. Call `rebind(activeIndex)` after an approach geometry replacement and before that frame’s update. The old and new buffers may have copied collapsed indices through the swap. Pass the same wetness factor as the shared rail material. Night uses the batch lamp curve and the Lenox planted bed follows the scene’s dormancy and snow. Readiness means the applicable station detail and terrain correction are resident. Dispose the mounts before the far buffer and ledger. Far is restored on exit, eviction or budget refusal. Near has its own ledger charge because collapsed indices still occupy the far batch.
- `branchYields`, `branchBerths` and `branchGhost` are in `buckhead-station-adapter.ts`. Ground cuts need the shared strip bake, with the Lenox three-part correction described in [the station survey](buckhead-stations.md#what-bake-2-must-carry).
- Lindbergh Center uses the track batch's existing lit station and its existing berths. MARTA's strip stations are Lindbergh Center, Buckhead and Lenox. Armour Yard has a rail maintenance facility and a proposed passenger stop, so its yard railway and shop are the relevant models. [MARTA rail map](https://itsmarta.com/uploadedFiles/Interior-Rail-Map-33-33_2019_v2.pdf#page=1) · [Armour Yard station proposal](https://www.axios.com/local/atlanta/2024/04/12/new-marta-stations-krog-street-armour-joseph-e-boone-drive)

## Budget

| Form | Tier | Buckhead vertices / triangles / bytes | Lenox vertices / triangles / bytes |
| --- | --- | ---: | ---: |
| Far | Low | 286 / 134 / 16,100 | 144 / 76 / 8,400 |
| Far | High | 286 / 134 / 16,100 | 152 / 80 / 8,944 |
| Near | Low | 2,712 / 1,514 / 141,672 | 1,500 / 770 / 76,380 |
| Near | High | 5,604 / 3,112 / 291,672 | 3,216 / 1,650 / 165,812 |

Bytes cover standalone CPU and GPU attributes and indices plus the CPU lamp stream. The shared far batch also retains 1,260 Low or 1,284 High bytes of original indices for swaps, bringing the packed increment to 25,760 Low or 26,328 High bytes. Appending far consumes no new draw. Each attached near station consumes one draw and uses the existing vertex-coloured Lambert shader. No textures.

Use 230 Low and 234 High triangles for the far budget. Packing omits the second triangle on each of Buckhead's 20 triangular roof slopes and shares vertices only with equal packed position, lighting normal, paint and gain. Actual Low far draws use 210 triangles. The Low east ledger at `reports/strip-low-squares/i85-west/east/ledger.md` already reserves all 230 (154 Buckhead and 76 Lenox). Its must-have total is 1,499,458, leaving 542 triangles. Use the full far forms.

### High track-owner hook

In `northWay`, apply a vertex lookup only while emitting static, unlit track quads in the initial rail sweep. Start after the 5,200 sleeper vertices. Clear the lookup when the sweep ends, before unrelated geometry enters the batch. Keep the current quad normal and colour calculations. For each corner, key the lookup by Float32-rounded XYZ, the three packed Int8 normal components and the three raw Float16 colour words. On a hit, use that existing vertex index. On a miss, write the vertex and advance the vertex cursor. Emit the six indices using those four resolved IDs and leave the index count and winding intact. Keep lit quads, sleeper rewrites, stock and approach replacement out of this lookup.

The two packed far stations add 438 vertices to the 65,321-vertex all-supports baseline. The first 4,300 vertices after the sleeper allocation contained 1,738 matching position, normal and colour records in the day and night probe. Reclaim at least 224 vertices before appending the stations, then verify the packed vertex count is at most 65,535 on the all-supports fixture and that the expanded position, normal and colour streams match the original sweep. Preserve the station index offsets in the resident prefix across approach replacement.

Station references, fitted and estimated levels, and the Lenox night-photo gap are in [the station survey](buckhead-stations.md). The final ground audit and admission check need the track owner’s combined branch and corrected bake.

## Checks

The Low corner test loads the actual bake 2 road-ends overlay (strip `60cc0f31`) and calls the throwing road update through 80 samples across four cell corners while the station meshes are mounted and evicted. It peaked at 45,414 of 47,013 indices. Four entries and four exits restored both station index spans. Repeat with the release packet using `STATION_ROAD_PIN=<overlay directory> pnpm --dir web exec vitest run src/city/tiles/station-mount.test.ts`. The test isolates the road index capacity from the pending whole-scene triangle admission.

Lindbergh’s two folded roofs and open south platforms are visible in the station survey. The platform length in the existing model is 184.4 m in the z direction, with its street plaza 6.4 m above the rail bed. The night exterior shows warm interior light behind the glass and pools on the paved approach. This pass retains the existing model’s estimated lighting and levels. [Day, Gold Line platform](https://commons.wikimedia.org/wiki/File:Northbound_MARTA_Gold_Rail_Line_Train_Arrives_at_Lindbergh_Center_Transit_Station.jpg) · [Night, west-side exterior](https://commons.wikimedia.org/wiki/File:Lindbergh_Center_at_night.jpg)

## City review captures

These use the bake 2 City camera-test app with a temporary station hook and independent station ledger. The road and detail lifecycles are City’s own. The separate ledger lets the swap run while the combined production admission is still open. The installed preview uses separate far meshes to show the geometry while the track owner works on High indexing.

The contact sheets show Buckhead, Lenox and Lindbergh Center from left to right, at 430 m. The day and night cameras match.

| Tier | Day | Night |
| --- | --- | --- |
| Low | [14:00](../log/opening-stations/low-day-sheet.jpg) | [22:00](../log/opening-stations/low-night-sheet.jpg) |
| High | [14:00](../log/opening-stations/high-day-sheet.jpg) | [22:00](../log/opening-stations/high-night-sheet.jpg) |

The original stills, camera positions and browser walk trace are in Studio reports under `opening-stations-stills/INDEX.md`.

The Low browser walk hit four sharp road cells in eight samples, with three station entries and three returns. Index use stayed at or below 46,830 of 48,429, with no capacity fallback. It published five different detail pairs and an empty set.

The staged timetable, road, station and swap suites passed all 38 checks. Type checking passed. The swap regression covers both directions of a shared rail index replacement, with a Uint16 base and Uint32 detail index. Unit coverage includes snow, wet shade and full night on the first near frame. Weather changes on the final combined build still need a City pass.
