# GA 400 and I-85 ramp joins · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/ga400-joins`, one commit for each change. Strip only, so visitors see no change.

1. **Joins.** Each of the eight ramps that meet GA 400 or I-85 runs beside it and its lane opens or closes gradually. All eight gores have stripes, most have a crash cushion, and the shoulders carry through. `web/scripts/tiles/roads/joins.ts` shapes the rows before the kit draws them. The kit itself is unchanged.
2. **Dark dashes.** The dark dashes on the grass were ink on a bank I had cut at about 40 degrees where GA 13 passes under I-85. The east side now climbs at about 23 degrees. The west side stays steep, because I-85's bridges end there.
3. **White zigzag.** The square zigzag is a mapped crossing with a jog in the median. It is drawn straight. It is the only one like it in the strip.
4. **Soft to sharp.** Where a drawn ramp carries on from soft paint, its lines and kerbs come up over 30 m, and the paint runs on under it.

**Pictures.** [Day](../log/ga400-joins/day.jpg) and [night](../log/ga400-joins/night.jpg), before and after, High and Low, with all four together.

**Still there.** A few short ink marks where GA 13 passes under I-85, most on Low. The surveyed embankments beside I-85 and GA 400 further south are inked the same way: they are real slopes. On Low, I-85 stays paint.

**Estimated:** stripes, crash cushions, taper lengths and the bank's slope.

**Not checked:** a phone, a moving approach, and street-level photos of the gores.

**Low, measured in City with the road on.** At the tightest place, where the strip meets the east squares, 1,497,251 triangles become 1,497,840 (589 more, 2,160 under the cap). Draws stay at 208 of 220 and memory peaks at 97.8 of 100 MiB. Nothing was refused.

**Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild.

**Open, for bake 3: the ground inside the north tunnel mouths.** The two Buckhead bores open at z −8106.2 and −8106.6. The ground is 0.14 to 0.31 m below the bed at the lip, then climbs inside: 1.1 to 2.1 m above the bed at 3.5 m in, 2.3 to 3.6 m at 5 m and 3.8 to 5.1 m at 7 m. The opening is 5.12 m high. For bake 2 the bores get a dark back wall about 1 m inside each mouth. To open the full 7 m, cut the ground row at z −8100 from x 2135 to 2150, renew the two hashes for square 0/40/30 in `north-track.ts`, and carry the tunnel roof back to z −8095, or a hole shows behind it.

**The drive behind the southwest Lenox mouth.** The cap inside the west track's mouth is 2.8 m, not 3 m. At 3 m it pulled the ground under service drive 83179430 down to 279.8 m, below the planted lid. The drive now lies at 283.6 m, as surveyed. The Gold owner's full-width probe finds at least 0.087 m above the lid near the camera.

**Open, for bake 3: the same drive in the far ground.** Beyond about 2,200 m, or in squares away from the view, 414 of that probe's 2,962 samples are still below the lid, by up to 1.40 m at (2923.5, −10063.5). The far mesh splits that ground cell along the other diagonal.
