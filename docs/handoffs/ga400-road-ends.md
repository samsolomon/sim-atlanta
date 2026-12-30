# Where a street leaves the drawn area · 29 December 2026 · Refs #1244, #1309

Strip only, flag off. For bake 3. One shared rule, `run_out` and `tones` in `pipeline/prototypes/ga400/arms.py`, for the four ends of Lenox Road and Peachtree Road. The seven ramp ends keep the 30 m fade they have.

- The road, its sidewalks and islands come down over the last 20 m, from 0.30 to 0.48 m above the ground to 0.06 m.
- Lines and kerbs come up out of the asphalt over 45 m on Peachtree Road. On Lenox Road they stopped where the street narrows, 26 m in, and come up from there to 55 m.
- The asphalt turns into the painted street's colour over the last 20 m. Colours are per point, so this takes no triangles.
- Sidewalks keep their colour, which the painted ones share.

**Joints.** The stills showed specks of ground at the Lenox Road end (2150, -10938): one face was cut 3 cm from a corner that its neighbour kept, which left a gap 21 m long and 4 mm wide. A corner beside a cut now counts as on it. No such gap is left at the four ends.

**Price.** Near: 220 triangles. Far: 115 of road and 64 of ground. 0 draws, no new program: 82 on Low and 97 on High at most, before and after.

**Also changed.** Asphalt is no longer one exact colour, so the tools that find road by it also take the blend's own colours, and nothing outside those 20 m has one (a test): `strip_road.py`, `road-indices.mjs` and `lane_table.py`. The whole pack's ceiling in `test_ga400_mainline.py` went from 26,100 to 26,300; the one for a pair of near squares did not change.

**Estimated.** The 20 and 45 m, and that the paint's colour looks the same as the asphalt's under the lamps.

**Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild.

**Seen.** Stills before and after, day and night, both tiers: the dark edge is gone at every end but one, and Lenox Road is one surface from end 11 to end 6. End 10, near (2146, −10938), is not judged: a building hides it in both stills.

**Left to do.** Stills of end 10 from above and from the east. Full web tests and the strip-off build (`CHECK_STRIP_OFF=1`). The count at the tight spots together with the plain I-85. The lane table changed with the lowered ends, so this road pack must never ship with an older lane table: a test on the hash and the heights catches it. Say in the PR that the test's ceiling went from 26,100 to 26,300.
