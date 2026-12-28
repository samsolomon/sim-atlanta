# The R2-like SUV, rebuilt

Refs #1071. Study, sources, estimates and stills: [road-electric-suv.md](../road-electric-suv.md).

- **Replaced everywhere:** the Model Lab (`?view=models&v=r2Like`, same link) and City traffic on both tiers. The old body, its test and its study are deleted.
- **City:** High draws the close form, Low the City form. The R2 is 11% of SUV slots (1% in the first version) and shares one mesh with the Model Y.
- **Canyon Red** is on the R2 and the R3-like hatch, marked assumed. In traffic each tier has one red R2, and High has one red R3, on the Connector.
- **Slots are not cars.** On High at midday, as the page opens, 7 to 9 slots on the road are R2s, but only 4 to 6 have a car, because City leaves out cars that would overlap. High also shows some as ordinary SUVs to save a draw. Of 174 views aimed at those slots, an R2 was drawn in 87 at 150 m, 81 at 400 m, 78 at 1 km and 92 at 2.5 km. On Low it was 63 of 69 at every distance ([table](../city-traffic-cars.md#how-many-of-those-are-drawn)).
- **Not checked in full traffic:** the red R3-like hatch, and the counts with all areas loaded.
- **Live with no switch.** It needs `pnpm data:bake`, a `web/dist` rebuild and a deploy. The map data is unchanged.
- **Next:** the midsize pickup (Tacoma) redo, in its own PR.
