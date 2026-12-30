# Branch stations on the shared way

Refs #1309. Rail integration owner, 30 December. Visitor switch off. Depends on the Gold crossing and the station hooks.

**Architecture review.** The High resident batch has 266 free vertex addresses and the two stations need 438. Share identical static freight vertices within a short window, retaining Uint16 and the original triangle order. Keep the far index ranges ahead of the replaceable approach. Rebind when the way index changes. Restore far before releasing near on reclamation.

**Product design review.** Check the Lenox mouths and the Buckhead trench on admission, denial, both weather tiers and night. Readiness requires local sharp ground. The gate remains closed through the paired station cuts, train berth, outline and Follow checks.

## Integration price

The station hooks at f84b4deee join Gold 7be5ef8de. Across 104 checks, the whole static High freight position stream matched before and after indexing. The resident High batch has 64,107 vertices at the synthetic full-support case. The Low batch has 31,129. The resident stations add 210 Low triangles and 214 High. The preflight allows 230 and 234. Its full quad allocation plus retained indices and light stream reserves 27,260 B Low and 27,828 B High. Near stations retain the [hook prices](opening-stations.md). Both use the existing night level and rain factor.

The older Low east screen with 179 ends therefore projects 1,499,953 after packing, or 1,499,994 at 220 ends. These omit later GA 13 and traffic changes. Only the combined owner can clear the final peak. Station denial leaves the resident faces intact. The Low integration test admits Lenox, changes rail buffers, then reclaims detail and verifies the exact restored indices. The bake check includes the station allowance in both R16 orders.

## Control images

[28 City captures](../log/opening-station-link/station-sheet.jpg) on 9972984e, pinned 29 December 2026. Rows show High day, High 22:00, Low day and Low 22:00. Columns show the return, Buckhead far and near, the eastern approach, Lenox far and near, and Lenox Road. Both station meshes attached at 400 or 430 m and detached at 1,040 m. No browser exception. Four corner walks in the hook test used at most 44,877 of 46,749 indices over 80 samples.

- [Buckhead](../log/opening-station-link/high-14-buckhead.jpg) shows the roof bays and walkway between the two roads.
- [Lenox](../log/opening-station-link/high-14-lenox.jpg) shows the plaza and both vaults. The shared cut and rail approaches still need the terrain owner's paired bake. [Low night](../log/opening-station-link/low-22-lenox.jpg) needs a final matched check with trains.
- [Lenox Road on Low](../log/opening-station-link/low-14-portal.jpg) still lacks the freight ribbon. On High the NS bed crosses the painted street. Keep gated for deck protection.

The app build and type check passed. The data bake passed seven tests with the optional tile test skipped. Rebuild transport and app before deploy. No new service or change to train confidence.
