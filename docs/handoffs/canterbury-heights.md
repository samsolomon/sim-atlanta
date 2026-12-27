# Canterbury Junction heights · 25 December 2026 · Refs #1157 and #1228

Branch samsolomon/canterbury-split from main 70b86e3bd. Lab only: nothing in web/src, no placement, no bake. Sam approved the survey version on 25 December.

**What it shows.** The outer Red pair climbs on its own decks, and the west one crosses above both Gold tracks near (2930, −9140). The Gold pair rises gently on a low bank. The brown block and the flat board are gone. `&before` no longer does anything here: the flat comparison is retired with the approved split. The model stops just past the crossing with a plain cut end, set by `LENGTH` (600 m).

* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5480 --strictPort`. Open `/?view=models&dev&kit=canterbury&whole&clean`, with `&q=low` for Low.
* Pictures: [crossing](../log/canterbury-split/1-crossing.jpg), [low side view](../log/canterbury-split/2-side.jpg), [climb](../log/canterbury-split/3-climb.jpg), [the split](../log/canterbury-split/4-split.jpg), [High and Low](../log/canterbury-split/5-low.jpg). BEFORE frames come from the approved model on main, same cameras.
* Files: `canterbury-track.ts` (alignment, structure, ground), `canterbury-clearance.ts` (car pose and sweep), `canterbury.preview.ts` (trains and board). Heights are in `pipeline/prototypes/canterbury/`: `profile.json` for the tracks, `ground.json` for the land.

| | Low | High | Static track meshes |
|---|---:|---:|---:|
| Before | 1,186 | 3,832 | 2 |
| Now | 1,982 | 6,892 | 1 |
| Agreed range | 2,250–2,550 | 7,500–7,800 | 1 |

The board (2,660) and sixteen cars are extra and are lab scenery. Switches take 208 of the 1,500 Low allowance, and the rest is under 4.7 triangles a metre.

**Clearance.** A CQ400 box, placed by its two bogies, runs along all four tracks both ways against the drawn mesh. Least height above a Gold roof, from the fitted model:

| Girder, bed to underside | Least gap | Result |
|---|---:|---|
| 1.45 m, used | 1.10 m, under a cross-beam | passes |
| 1.80 m | 0.92 m | passes |
| 2.00 m | 0.72 m | fails the 0.9 m limit |
| 2.75 m, deepest City girder | touches | fails |

**Before placement:** re-run this sweep on the placed tracks. The least gap, 1.10 m over a Gold roof, is under a cross-beam whose 1 m depth is an ESTIMATE, and the 0.9 m limit is an ESTIMATE too. Neither is a MARTA figure.

**Measured from USGS lidar:** bed and deck tops, deck starts (152 m west, 268 m east), deck width of about 6 m, outer wall about 1.5 m, inner wall about 0.5 m on the east deck and 0.6 m rising to 1.05 m on the west one, and the two cross-beam tops. The ground is surveyed except for 182 of its 1,254 cells, which had too few returns. Of those, 112 are straight lines across a gap, most beside or under the decks, and 70 lie past the outermost returns at the board's edge and repeat the nearest one. The aerial shows where the beams stand.

**ESTIMATED:** railhead (7 cm above the bed), girder depth and shape, beam depth, legs, the 9 m wing walls at each abutment, the ramp in the west inner wall (drawn from 360 to 440 m past the split), every pier and its spacing, the 0.9 m limit, and all night light. **INFERRED:** which direction uses which track.

**Changed from the approved plan:** the outer tracks no longer kink by 2.4 degrees where they leave the switches. They stay within 0.6 m of the approved curves. The switches themselves are unchanged but follow the surveyed 1% climb.

**Next.** On the map the tracks cannot end in a cut. Placement needs all four carried to the strip edge, as listed on #1228. `survey.json` came from a one-off script that is not in the repo; `ground.py` and `profile.py` are.
