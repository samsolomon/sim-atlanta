# Electric variants in City High traffic

Refs #1071. The R2-like electric SUV targets 1% of High SUV slots. The illustrative compact crossover robotaxi targets 10% of in-zone passenger slots, drawn from sedan, SUV, hatch and van. Pickup assignments and the Low fleet carry over. Routes and vehicle positions are simulated. The City taxi uses the merged Lab I-PACE traffic mesh and light paint palette.

The dated convex polygon in `web/src/city/electric-traffic.ts` uses City metres from Five Points. It covers the interior of the mapped service area across Downtown, Midtown and north to the board edge at z = −6,500 m. A course needs all of its geometry inside and all of its source roads in the surface-street classes. Connector traffic, freeway roads and links never qualify. [December 2026 service map](https://waymo.com/waymo-on-uber/)

The renderer first seats and queues the generic fleet. Then it can replace permitted roofs, bodies and lamps using the same instance transforms, brake and fade attributes and material. It counts the batches the generic frame would submit and tries the full candidate mix first. A fully replaced generic batch pays for a draw. Folding a whole distant hatch or van batch into the existing SUV batch can also pay for a draw. The two new batches need at most two offsets per layer. At tighter budgets the robotaxi has priority over the R2-like SUV. The Astra Model Y-like can enter later through the same assignment and draw gates.

The paired measurements and the fixed-camera City renders accompany the draft. A normal web rebuild ships the change. The coordinator owns the visual review and merge decision.

[Downtown daylight](../log/electric-traffic/downtown-day.jpg) · [Downtown night](../log/electric-traffic/downtown-night.jpg) · [Midtown daylight](../log/electric-traffic/midtown-day.jpg) · [Midtown night](../log/electric-traffic/midtown-night.jpg)

The four after stills show 6, 4, 3 and 1 visible robotaxis at the saved cameras. Counts use in-frame projection and a camera sightline to the model. The paired before stills have none. The frames use the same paused time and camera in each pair.
