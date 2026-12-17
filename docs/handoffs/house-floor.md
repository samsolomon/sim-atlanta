# house-floor: houses no longer sink into the ground

Branch `samsolomon/house-floor`. The change is in `web/src/city/residential.ts`;
`foundation()` is unchanged, so landmarks keep their floors.

- **Rule:** floor = max(floor as before, highest ground on the wall line - 0.9 m), so no house is buried over 1 m.
- **Porches:** same 6,140 (High) and 6,139 (Low) as before. 883 now stand more than 1.5 m
  above the approach (122 more than 2.5 m, worst 5.0 m) on a taller solid base and longer
  stairs. Low draws up to five treads on those, two on the rest.
- **Trade-off:** 2,511 houses now show more than 1.5 m of downhill wall (1,239 before).
  The mid-grade alternative shows less (1,726) but leaves 2,535 buried over 1 m.
- **Deploy:** needs `pnpm data:bake` (white placeholder) and a `web/dist` rebuild.
- **Not covered:** hand-built houses with their own finishes, and non-house small buildings.
- Stills (today | 1 m limit | mid-grade): `docs/log/house-floor/`.
