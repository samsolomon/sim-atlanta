# Armour Yard · 28 December 2026

Refs #1309 and #1228. The yard is on `samsolomon/strip-armour`, application head `6c6d3903e`, based on integrated mask and turnback main `04781340a`. The Studio coordinator owns integration and publication. The visitor build keeps the strip off.

## Matched City comparisons

| View | Low day | High day | Low full night | High full night |
| --- | --- | --- | --- | --- |
| Storage fan, 158 m | [Before and after](../log/strip-armour/low-day-close.webp) | [Before and after](../log/strip-armour/high-day-close.webp) | [Before and after](../log/strip-armour/low-night-close.webp) | [Before and after](../log/strip-armour/high-night-close.webp) |
| Whole yard, 780 m | [Before and after](../log/strip-armour/low-day-wide.webp) | [Before and after](../log/strip-armour/high-day-wide.webp) | [Before and after](../log/strip-armour/low-night-wide.webp) | [Before and after](../log/strip-armour/high-night-wide.webp) |

Each pair compares main `01800ad1f` with Armour application head `6c6d3903e`, using the same strip pin, clear weather, a frozen clock and a matched camera. The camera is `2219,-6668,250,70,158` at the fan and `2060,-6600,290,70,780` for the whole yard. The clocks are 15:01:05 and 23:01:05 EST on 8 January 2027, at the same phase of the four-hour example cycle. Both halves of each night plate use the same exposure lift for readability. The pair travels at up to 1.8 m/s and holds clear of the R16 turnout. Both tiers show four parked CQ400 pairs and one moving pair. One parked pair uses the full model on High. The other consists use the existing distant CQ400. The card marks yard position, timing and consist Illustrative. Passenger trips retain their existing source labels and Lindbergh turnback.

The mask ledger excludes 13 audited yard polygons. The repair shop replaces the largest, `ec07c0b1` (16,596.59 m²). The other outbuildings remain part of the launch-area decisions. The shop reuses the Lab model and its referenced day and night photography. The mapped lead, storage roads and shop approach use estimated grades. See the [shop survey and night references](armour-shop.md).

| Added on the full mesh | Low | High |
| --- | ---: | ---: |
| Triangles | 6,142 | 14,082 |
| Resident geometry and moving shape bytes | 593,442 | 1,473,030 |
| Charged bytes | 655,360 | 1,572,864 |
| Net draws, programs and textures | 0 / 0 / 0 | 0 / 0 / 0 |

Track, shell, lights and stock share the North Line indexed mesh. All four pairs fit the Armour allowance. `LOW_PARKED_PAIRS` is the Low-only population control if the combined launch needs the space. The full way stays resident with the strip and is disposed with it. The additional southern approach triangles are submitted only while detailed R16 is absent.

The seam experiment matched all six R16 terminal vertices within 1 mm. An additional railhead sweep at 0.25 m found where the same vertices had been joined in reverse. The corrected ribbons carry both rails through the first chord. On the 3118dae6 mask pin, 522 ballast faces clear sharp by 121 mm and coarse by 110 mm. The narrow coarse yield preserves every shared boundary height and the sharp geometry.

For a matching candidate, use the mask owner's refreshed application proofs and the existing strip/look pair. Repeat `node web/scripts/tiles/north-clearance.mjs STRIP_ROOT --armour`, `node web/scripts/tiles/join-budget.mjs BUILD`, and `node web/tests/armour-yard.mjs BUILD EVIDENCE` with the untimed Studio lock. The card proof taps a parked pair and the shunt, starts Follow, switches Graphics and leaves for Map. The shop blocks selection of through trains behind it. The coordinator still needs the integrated launch budget and phone pass before publishing.

The Follow regression holds the High graphics rebuild while a visitor searches for Lenox. City reopens at Lenox with Follow off. At 30×, following the pair's centre reduced the camera step from about 15.8 m to 0 m at both reversals. The 59 focused tests and web type check passed. The strip-off scan checked 44 outputs and found zero leaks.

The final review also checked High → Low → High while Low was still loading. The shunt stayed selected and Follow resumed. A North Line deck now blocks picks on a through train while yard stock is present. The packed overview test measures the fan's interior vertex at 249.7 m with the full yard and 251 m with Armour off or in pilot mode. Removing either wiring step fails the full-yard case. All 101 focused tests, the web type check and the strip-off scan passed on the rebased branch.
