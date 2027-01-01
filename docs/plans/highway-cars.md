# Highway cars: the same car carries on across x 1820

Refs #1484, #1309, #1244. Nothing is built yet.

**Today.** Two separate fleets meet at x 1820 on I-85. One dissolves while the other forms. The Buckhead one is switched off for visitors.

**What I measured.** With every board loaded, 58 of High's 120 downtown highway cars cross x 1820. Most take about 566 s for a round. The drive from the line to the north end of GA 400 takes about 325 s.

## Steps
1. **One car, one clock.** A Buckhead highway car is a downtown car past the line: same model, paint and speed. Its place comes from that car's own clock, both ways. Nothing dissolves at x 1820.
2. **The split.** Each trip goes to GA 400 or I-85 by the reported share, 84,100 of 204,000, chosen from the car and trip number.
3. **High first.** Trucks carry on too. The separate Buckhead highway fleet goes away.
4. **Low next, same design.** Highway cars share the street cars' allowance of 6,400 triangles and give way with them. Same meshes and programs, no new draw.
5. **Over the decks.** Street cars stop about 130 m short of the Lenox and Peachtree decks. They drive across on the lanes in the road's lane table, once #1536 is in. They use the same allowance.

## Decision for you
Downtown deals its cars again whenever a board loads, so a car could change as it nears the line.
- **Recommended:** give the crossing lanes one fixed deal. No car changes, but some downtown highway cars get a new place and paint once.
- **Otherwise:** keep downtown exactly as it is and accept a rare swap while boards load.

## Checks before it is switched on
- No car lost, doubled or changed at the line, both ways, over a full day's clock and when the clock jumps.
- No jump in height at the line or onto a deck.
- Low and High limits measured on the release road and data. No limit rises.
- Recordings by day and night on both tiers, then the phone.

## Order
- I do not edit `road-traffic.ts` until #1577 merges, and I agree the change with the traffic owner first.
- High is one PR, Low the next, the decks the third. Each needs an app rebuild and no strip rebuild.

**Risk.** Low at the Midtown line lends its car allowance away, so few or no highway cars show there.
