# Three tracks under the Congress Center and Red Deck

Gulch district PR 7, #1061. [North approach](../log/gulch-gwcc/01-halls-high-13.jpg) · [South approach](../log/gulch-gwcc/02-south-high-13.jpg) · [Covered track sources](../undercroft.md) · [Site study, page 50](https://www.hksinc.com/wp-content/uploads/2025/03/20250321_GWCC-SiteThreshold-Summary-HKS-update.pdf#page=50).

The three Overture alignments end at different points. The stored middle line runs south to north. Follow the covered ways from north to south to match their adjoining tracks. T2 joins T3 via cb111ee0, T0 joins T29 via 82d909d1, and T1 joins T30 and T5 via 93cbb978. T3 and T17 are short switch legs entirely under the plaza. The track-level view looks through the open garage. All three covered ways retain continuous ballast to the switches. D97 crosses the three alignments on the existing 322.2 m plaza, which supplies its walking surface and carries its paint. The mapped tunnel ends near z −307. The south face is at −218 to −230. The slab carries the plaza right over the gap. The separate Atlanta Terminal service keeps its distances, timing and clipping.

Bed heights of 311.6–313.2 m NAVD88, a 319.25 m lobby underside, 16 m clear width and 1 m south beam depth are illustrative. The public entrances, roofline and 322.2 m plaza stay in place. The small Five Points verge colour adjustment belongs to the earlier four-track opening.

## Cameras

Use `/?view=city&clean&q=high&t=2026-12-17T13:00:00-05:00&cam=` and these tuples. Check Low and 22:00 as well.

| View | Tuple |
| --- | --- |
| Congress Center | -567,-532,180,63,220 |
| South slab edge | -566,-220,0,61,225 |
| Plaza | -548,-389,62,55,626 |
| District | -520,40,40,60,950 |
| Five Points verge | 211,156,132,59,266 |

For the two track-level checks, use the dev camera with a 5 m minimum orbit. The north eye is (−567, −8.6, −558), looking at (−567, −9.2, −522). The south eye is (−562, −6.6, −178), looking at (−564, −7.6, −224). All six coordinates per view are scene metres.

Run `pnpm data:bake` and `pnpm build` on change or revert. The staged GWCC tests use the replayed freight mesh, the Congress Center shell, the surrounding roads and the slab edge. Check both directions for side walls or supports entering the rail envelope.
