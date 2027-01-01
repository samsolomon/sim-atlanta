# Wide view after leaving Armour Yard · Refs #1659

The strip loading owner measured `samsolomon/settled-wide-1659` at `47d097905` against R97 (`56b25d4e1`). The trial includes the direct opening change from #1656. For review of this follow-up alone compare with `1fcc58f97`.

Open City Low at `2060,-6600,290,62,300`, clear, 4 January at 14:00 Atlanta. Wait for the strip model, drag by touch and set the final view to `1000,-3600,20,55,3500` through the performance camera. Measure from that move until every visible east row has shown its far form or detail. One cold pair per device. Phone starting temperatures were 35.1 and 35.2 °C.

| Measurement | R97 | Trial |
|---|---:|---:|
| Desktop last visible east row | 5.548 s | 2.238 s |
| Desktop worst gap after moving | 67 ms | 67 ms |
| A16 S3 visible | 26.218 s | 5.026 s |
| A16 S2 visible, last east row | 26.439 s | 6.597 s |
| A16 Midtown Upper mounted | 15.580 s | 15.670 s |
| A16 worst gap over 43 s after moving | 167 ms | 144 ms |

Desktop S4 detail arrived at 4.378 s versus 3.504 s. Its far form was visible at 1.458 s. The A16 requested S3 81 ms after North mounted and S2 72 ms after South mounted. The full approach test covers the one-second threshold, Follow, dragging and consumption of the turn. A mount that moves the camera can use up its own turn. The next mount offers another. Both tiers showed S5–S8 filling in at `1800,-1000,0,55,3500` on desktop.

Three focused suites passed 95 tests and the web typecheck passed. Rebuild the web bundle and refresh the release bake. No asset or budget changes.
