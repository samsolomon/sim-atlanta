# Five Points east cut · #1060 and #1061

Gulch district PR 6. Start with [the Central view](../log/five-points-cut/01-central-high-13.jpg) and [the Pryor view](../log/five-points-cut/02-pryor-high-13.jpg). All comparisons use the same clock and camera on both sides. Use `/?view=city&clean&q=high&t=2026-12-17T13:00:00-05:00&cam=` plus the tuple. Also check Low and 22:00.

| View | Camera |
| --- | --- |
| Shirley Clarke Franklin Blvd (Central) | 211,156,132,59,266 |
| Pryor | 175,113,-67,62,201 |
| Viaducts | -521,14,40,53,570 |
| MLK and Centennial | -643,-72,32,54,265 |
| Arena frontage | -683,-140,-105,55,375 |
| Nelson | -488,207,102,62,338 |
| Parking aisles | -475,-5,13,44,445 |

The [alignment study](../five-points-east-trench.md) supplies the local frame. The four-track opening, walls, 319.6 m coping datum and approach grades are illustrative. The X connector's short continuation under Central is scenery only. Service paths, train clipping and the source polyline endpoint stay as before.

The section kit matches directed endpoints. Pryor D206 and D204, Wall D244–245 and Central D247 and D250–253 share pavement triangles at the corners. D249 enters across the Central walk and resumes at the retained driveway cap. D255 and D258 keep their grades beyond the north landing. The taller plaza steps across Pryor need their own level study. Keep them out of this grading footprint.

Run `pnpm data:bake` and `pnpm build` together on change or revert. Check `east-cut-streets.test.ts` with staged Downtown data and compare both tiers of road lint, ground contact and the seven views. No new feeds, materials, programs or budget changes.
