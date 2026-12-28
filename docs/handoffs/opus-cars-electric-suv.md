# The R2-like SUV, rebuilt

Refs #1071. Study, sources, estimates and stills: [road-electric-suv.md](../road-electric-suv.md).

- **Replaced everywhere:** the Model Lab (`?view=models&v=r2Like`, same link) and City traffic on both tiers. The old body, its test and its study are deleted.
- **City:** High draws the close form, Low the City form. The R2 is 11% of SUV slots (1% in the first version) and shares one mesh with the Model Y.
- **Canyon Red** is on the R2 and the R3-like hatch, marked assumed. In traffic each tier has one red R2, and High has one red R3, on the Connector.
- **Assigned slots and drawn cars are counted apart.** At midday High has 7 to 9 R2 slots with a car as the page opens, and 3 to 8 with all areas loaded. High shows some as ordinary SUVs to save a draw. With the camera aimed at each one as the page opens, an R2 was drawn in 142 of 160 views at 150 m, 133 of 156 at 400 m, 135 of 156 at 1 km and all 155 at 2.5 km. Low drew every one ([table](../city-traffic-cars.md#how-many-of-those-are-drawn)).
- **If you measure this again:** moving the camera can load the 13th area, which rebuilds the traffic layers. Look the layers up again after each move.
- **Live with no switch.** It needs `pnpm data:bake`, a `web/dist` rebuild and a deploy. The map data is unchanged.
- **Next:** the midsize pickup (Tacoma) redo, in its own PR.
