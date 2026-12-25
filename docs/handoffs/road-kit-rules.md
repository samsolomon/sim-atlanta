# Shared road edges · Refs #1244

Road integration worker on samsolomon/road-kit-rules from fc41c6239. [Evidence and every legacy wall change](../log/road-kit-rules/README.md) · [offline lab](../../pipeline/prototypes/ga400/README.md). Studio originals, controls, lane intersections and test logs are in i285-tile/ga400-road-kit/rules.

This draft owns fork shoulder sharing, separate slab guards, mainline guards on fill and measured street deck sidewalks. Review the three changed locations in both tiers. The ramp guard at the I-20 lane gain extends 3 m. Keep the existing performance ceilings. Re-run `pnpm data:bake` and rebuild for deployment because the shared terrain source changes both bake fingerprints.

No flag changes or published GA 400 data. The strip bake, placement, North Line grade, boarding faces and AFC tower detail still await separate decisions.
