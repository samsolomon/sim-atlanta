# The motorway in three windows

[High day](high-day.jpg) · [High night](high-night.jpg) · [Low day](low-day.jpg) · [Low night](low-night.jpg)

Each sheet pairs the southern stack with the I-20 control, Peachtree and the I-85 edge. All cameras use 150 m distance, 54° tilt, 35° camera azimuth from +z toward +x and 32° vertical field. The night study changes the key and sky lights. These are isolated terrain and road renders. The station, moving vehicles, urban lighting and adjacent buildings are outside this proof.

The adapter borrows the same initial ribbon solver, paint, terrain, deck and bent passes as the control. The control uses the original south-band source with the same lab renderer. The [survey](../../../pipeline/prototypes/ga400/README.md) explains the measured and inferred surfaces.

| Site | Target x, z | Low full → held triangles | High full → held triangles | Lint clearance Low / High |
|---|---|---:|---:|---:|
| Peachtree | 2216, −10386 | 16,739 → 16,739 | 22,434 → 22,434 | 9.61 / 9.62 m |
| Stack | 3130, −7665 | 36,952 → 31,945 | 38,870 → 33,863 | 17.09 / 17.09 m |
| South edge | 2065, −6500 | 26,556 → 22,208 | 33,788 → 29,440 | 9.32 / 9.24 m |
| I-20 control | −138, 1018 | fixed | fixed | separate control |

Each candidate patch draws in three calls including its ground and supports. These are isolated render counts. The stack lint probe is at (3144,−7644) over I-85. The closer layer-2 ramp crossing farther west needs its own clearance check before integration. A 6 m mock girder fails the Peachtree clearance rule at both tiers.

**R16 handover.** Replay the recorded 5A near/r16 reservation at stops 16–19, twelve frames per stop. Held, held, released, held. The camera orbits the three windows and a fixed-detail control together. R16 ends at x 1800. The I-85 south exit is on east S1, so the held state affects admission even though the bridge is east of R16. The lab retains the shared structural prefix and all triangles touching the near 160 m area. Dropping the entire tail at 150 m lost lane paint. Even hidden soffits changed some edge pixels. With the near area retained, all twelve matched full/held views have zero differing pixels at 1280×720.

The replay exercises geometry selection only. It keeps both index choices resident. No savings, timing, full-board joins or streaming admission are claimed. The stack still has squared toes, shoulder discontinuities and unfinished ground joins. Peachtree has provisional approach widths and no station openings. Keep the candidate closed pending separately funded fallback and actual paired handover tests. No default change.
