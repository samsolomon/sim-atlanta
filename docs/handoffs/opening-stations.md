# Buckhead opening stations · Refs #1309

Sam owns City integration. The track owner wires the hooks after both branches are ready. The branch starts at `5c24f6e2b` (draft #1492). The strip switch remains off.

- Far draw input is `stationGeometry(id, 'far', tier)` in `station-mount.ts`. Append its packed attributes and rebased indices to the shared rail batch. Its lamp data is a flat stream of five floats per entry, in order vertex, red, green, blue and gain. Add the destination vertex offset to each lamp. Keep each station's first index and index count.
- Use `stationMount(id, root, index, first, count, ledger)` for the near draw. Call `update(camera.position, ready, night)` after road and detail publication. Readiness means the applicable station detail and terrain correction are resident. Dispose the mounts before the far buffer and ledger. Far is restored on exit, eviction or budget refusal. Near has its own ledger charge because collapsed indices still occupy the far batch.
- `branchYields`, `branchBerths` and `branchGhost` are in `buckhead-station-adapter.ts`. Ground cuts need the shared strip bake, with the Lenox three-part correction described in [the station survey](buckhead-stations.md#what-bake-2-must-carry).
- Lindbergh Center uses the track batch's existing lit station and its existing berths. MARTA's strip stations are Lindbergh Center, Buckhead and Lenox. Armour Yard has a rail maintenance facility and a proposed passenger stop, so its yard railway and shop are the relevant models. [MARTA rail map](https://itsmarta.com/uploadedFiles/Interior-Rail-Map-33-33_2019_v2.pdf#page=1) · [Armour Yard station proposal](https://www.axios.com/local/atlanta/2024/04/12/new-marta-stations-krog-street-armour-joseph-e-boone-drive)

## Budget

| Form | Tier | Buckhead vertices / triangles / bytes | Lenox vertices / triangles / bytes |
| --- | --- | ---: | ---: |
| Far | Low | 286 / 134 / 16,100 | 144 / 76 / 8,400 |
| Far | High | 286 / 134 / 16,100 | 152 / 80 / 8,944 |
| Near | Low | 2,712 / 1,514 / 141,672 | 1,500 / 770 / 76,380 |
| Near | High | 5,604 / 3,112 / 291,672 | 3,216 / 1,650 / 165,812 |

Bytes cover standalone CPU and GPU attributes and indices plus the CPU lamp stream. The shared far batch also retains 1,260 Low or 1,284 High bytes of original indices for swaps. Appending far consumes no new draw. Each attached near station consumes one draw and uses the existing vertex-coloured Lambert shader. No textures.

Use 230 Low and 234 High triangles for the far budget. Packing omits the second triangle on each of Buckhead's 20 triangular roof slopes and shares vertices only with equal packed position, lighting normal, paint and gain. Actual Low far draws use 210 triangles, 181 more than the projected 29 available. Reserving the full 230 takes 201 triangles of headroom. High's two packed far stations need 438 vertices, taking the 65,321-vertex baseline to 65,759. Returning 224 vertices elsewhere would bring the batch to 65,535. Both are integration gates.

Station references, fitted and estimated levels, and the Lenox night-photo gap are in [the station survey](buckhead-stations.md). Matched-day/night City captures and a Low walk across real road-cell corners require the track owner's combined branch and corrected bake.
