# The R2-like SUV, rebuilt

Refs #1071. Study, sources, estimates and stills: [road-electric-suv.md](../road-electric-suv.md).

- **Replaced everywhere:** the Model Lab (`?view=models&v=r2Like`, same link) and City traffic on both tiers. The old body, its test and its study are deleted.
- **City:** High draws the close form, Low the City form. The R2 is 12% of SUV slots (1% in the first version) and shares one mesh with the Model Y.
- **Canyon Red** is on the R2 and the R3-like hatch, marked assumed. In traffic each tier has one red R2, and High has one red R3, on the Connector.
- **Live with no switch.** It needs `pnpm data:bake`, a `web/dist` rebuild and a deploy. The map data is unchanged.
- **Next:** the midsize pickup (Tacoma) redo, in its own PR.
