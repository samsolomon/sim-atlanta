# GA 400 and I-85 ramp joins · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/ga400-joins`, one commit for each change. Strip only, so visitors see no change.

1. **Joins.** Each of the eight ramps that meet GA 400 or I-85 runs beside it and its lane opens or closes gradually. All eight gores have stripes, most have a crash cushion, and the shoulders carry through. `web/scripts/tiles/roads/joins.ts` shapes the rows before the kit draws them. The kit itself is unchanged.
2. **Dark dashes.** The dark dashes on the grass were ink on a bank I had cut at about 40 degrees where GA 13 passes under I-85. The east side now climbs at about 23 degrees. The west side stays steep, because I-85's bridges end there.
3. **White zigzag.** The square zigzag is a mapped crossing with a jog in the median. It is drawn straight. It is the only one like it in the strip.
4. **Soft to sharp.** Where a drawn ramp carries on from soft paint, its lines and kerbs come up over 30 m, and the paint runs on under it.

**Pictures.** [Day](../log/ga400-joins/day.jpg) and [night](../log/ga400-joins/night.jpg), before and after, High and Low, with all four together.

**Still there.** A few short ink marks where GA 13 passes under I-85, most on Low. The surveyed embankments beside I-85 and GA 400 further south are inked the same way: they are real slopes. On Low, I-85 stays paint.

**Estimated:** stripes, crash cushions, taper lengths and the bank's slope.

**Not checked:** a phone, a moving approach, street-level photos of the gores, and draw counts in City.

**Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild.
