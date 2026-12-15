# Gulch slab integration · 2026-12-14

Owner is the gulch-slab-on worker. Base b5d697833, including #981. See the
[production plan](../plans/gulch-slab-production.md). Both lint rules stay.

- Rebuilt the 5 m surface from 8,941,403 USGS points. The scan covers 156,576
  nodes. Archived surface.npz outside git in the coordinator's gulch-slab-status
  directory. Full regeneration matches the draft fixture byte for byte.
- State Farm Drive follows OSM 1545451832 and 562444412. The estimated 6 m
  approach meets the arena ramp at different elevations on each side. Beyond
  the junction OSM 586620630 continues to the 4 m bridge. Its release 50
  tread at z = -140 is -9.48 on both tiers.
- Six service bridges (release 50 transport runs 72, 121, 128, 129, 139 and 141)
  sit at about -8.5 to -10.5 m under the -1.6 m arena street. Keep their own
  decks and heights. Elliott Street keeps its own paint under Andrew Young.
- The sidewalk filter used to extend 4 m beyond both ends. Keep the last
  projecting quad where the approaching walk enters the street.
- The east ramp chord cut through the drawn ground by 5 cm on both tiers.
  A 10 cm adjustment to one shoulder cleared the crown. The shallow kerb
  meets rising ground without a dotted outline. The apron now reaches
  the arena ramp and the lawn covers the notch at the near corner.
- [Matched stills](../build-log.md#2026-12-14--three-street-levels-at-the-arena)
  at cam=-548,-389,62,55,626, High, 14:00 EST. Native road lint passed on
  both tiers. Native audit completed at 0.5 m across all 13 areas on both
  tiers. #916 already supplied the native mode, so no #817 patch needed.
  The isolated 3.4 × 6 m envelope clears the south portal on the through
  track. No City train has been added to that bed.

Production remains off. Release requires data:bake, a rebuild and a share-preview
comparison. Next check bus and freight tracking, then switch and measure against
release 50. Store the original positions once with indices for hidden triangles,
then check replay parity and compressed size against the 0.8 MB duplicate array.
