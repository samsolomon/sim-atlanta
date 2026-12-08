# Night lighting and the Ansley edge

The before frames use `origin/main` at `f04f6fdeb`. The High tier and the clock are pinned in every camera link.

[Ponce side by side](pcm-comparison.jpg) · [Fifth Street side by side](deck-comparison.jpg)

Matched frames were captured in a private headless Chrome profile. Both finished frames were also inspected in Orca using a temporary timer in place of its stalled browser animation frames and a CSS override to show the canvas. The review shots use the same cameras and a different viewport. [Ponce in Orca](pcm-orca.jpg) · [Fifth Street in Orca](deck-orca.jpg)

| Still | What to look at | Camera |
| --- | --- | --- |
| Ponce [before](pcm-before.jpg) · [after](pcm-after.jpg) | The flag floats above the tent of lights before the fix. The after frame has a visible pole from the roof to the flag. | [9:00 PM, northeast of the tower](http://127.0.0.1:5304/?view=city&q=high&dev&mindist=20&speed=0&t=2026-11-20T21:00:00-05:00&cam=2368,-2106,-125,66,440&east=1) |
| Fifth Street [before](deck-before.jpg) · [after](deck-after.jpg) | The taller raised-bed crowns in the lower row catch more uplight in the after frame. The lawn crowns above them provide a reference. | [9:00 PM, north deck](http://127.0.0.1:5304/?view=city&q=high&dev&mindist=20&speed=0&t=2026-11-20T21:00:00-05:00&cam=65,-2578,180,35,80) |
| [North edge before gestures](edge-before.jpg) | The orbit begins 30 m from the north edge of R16. | [2:00 PM, north edge](http://127.0.0.1:5304/?view=city&q=high&dev&mindist=20&speed=0&t=2026-11-20T14:00:00-05:00&cam=1450,-6470,180,55,800) |
| [North edge after gestures](edge-probe-180.jpg) | The target returns to the board after hitting the north edge and remains on it during orbit and diagonal pan. | [Final orbit, rounded](http://127.0.0.1:5304/?view=city&q=high&dev&mindist=20&speed=0&t=2026-11-20T14:00:00-05:00&cam=1318.839,-6481.529,-106.592,52.064,800) |
| [East edge after gestures](edge-probe-0.jpg) | The target stops at x = 1800 m and the same drag still moves it north along the edge. | [Final orbit, rounded](http://127.0.0.1:5304/?view=city&q=high&dev&mindist=20&speed=0&t=2026-11-20T14:00:00-05:00&cam=1800,-5286.416,73.409,52.064,650) |

The camera issue did not reproduce in these probes. From the north-edge link, a 230 px outward pan stopped at z = −6500 m, and the reverse pan moved back to z = −6379.652 m. A 125 px right-button orbit then changed the bearing by about 73° and kept the 800 m orbit. The east-edge probe started at `cam=1770,-5350,0,55,650`. It panned in both directions before orbiting. The last diagonal pan reached x = 1800 m, advanced 83.4 m along the edge and kept the 650 m orbit. No anomalous jump, jitter or stuck target was observed in either probe.
