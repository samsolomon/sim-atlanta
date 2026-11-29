# City-wide intersection paint: sizing (not started)

Requested by the coordinator on 2026-11-28, after Sam's review of road kit part 1 (F2). Part 2 fixes F2's own junction only; this page sizes the same rule for the whole board, as a separate follow-up.

## The problem

At-grade streets are painted into each board's ground texture (`terrain/ground-map.ts`). Every street strokes its lane lines and centreline along its whole OSM way, so at a junction each crossing street's lines run straight through the other's carriageway. `junction-markings.ts` cuts lines at exactly one junction, hand-coded: Spring Street at 10th.

## Count

These are street junctions: nodes where at least two differently named streets meet, or where three or more way ends meet. Counted over the classes the painter treats as streets (residential, unclassified, tertiary, secondary, primary and trunk), at grade, from today's staged contexts.

| Board | Junctions |
|---|---|
| Downtown | 259 |
| Brookwood South | 158 |
| Midtown South | 127 |
| Midtown Central | 121 |
| Midtown Upper | 118 |
| Brookwood Station | 100 |
| South band | 84 |
| North band | 72 |
| Sweet Auburn | 46 |
| R16 | 46 |
| North corner | 41 |
| King | 10 |
| South corner | 3 |
| **Total** | **≈1,185** |

Crossings without a shared node aren't counted. These are a mapping error or a grade separation, and they need their own check.

## Approach

**One rule, the same one F2 uses** (`clipJunctionLines`, part 2). At each junction:
- The **junction box** is the union of the meeting carriageways out to their kerbs.
- Every lane line and centreline is clipped out of the box. The box is one surface owner, as part 1's merges are.
- Stop bars and crosswalks are drawn only where OSM tags them (`crossing`, `stop`, `traffic_signals`). Nothing is invented.

**Special cases first:**
- Ansley's circles and pavers;
- Spring at 10th (it becomes an instance of the rule);
- roundabouts, if any;
- divided-street junctions (Ivan Allen);
- junction decks;
- street-bridge approaches.

**Data:** none new. The junctions come from the road data the painter already reads.

## Budget

- **Geometry, draw calls, programs:** 0. It's paint in the existing board textures.
- **CPU at board paint:** one canvas clip region per junction box. The estimate is 1–3 ms per board at 1× (about 10–20 ms at 6×), paid when each board's texture is painted. I'll measure it on two boards before going City-wide.
- **Deploy:** the ground bake changes on every board (`pnpm data:bake`), so it needs a rebake and a release pixel compare, since every junction changes.

## Lint

A new count, `junctionLineCells`: line-coloured paint cells inside a junction box, per board, ratcheted to zero, like part 1's paint overlap.

## Effort and risk

- **Effort:** about a day for the rule, special cases and lint, plus a review sheet of 12 junctions (two per board type) by day and night.
- **Main risk:** junctions whose OSM nodes don't match how the streets are drawn, which would put the box in the wrong place. The review sheet and the lint's largest sites would catch these.
