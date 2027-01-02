# Low Midtown opening · 1 January 2027

The loading owner tested `samsolomon/midtown-warm-1645` at 8df1c7b01 on 20b8caeee.
The marked build reproduced manifest 6cd2ea70 twice. The selected opening owns
the Low paper deadline throughout the reveal. Only Bank of America Plaza
gets 150 ms. Other starts retain 420 ms even after a move to Midtown.

A16 medians in ms against frozen R98, alternating start order, cache disabled,
paired starts within 0.5 °C. Each run contributes its longest frame interval.

| Opening | Pairs | Ready | Worst gap | First colour gap |
| --- | ---: | ---: | ---: | ---: |
| Bank of America Plaza | 3 | 8002 → 7696 | 411.2 → 355.6 | 111.2 → 133.3 |
| Centennial | 3 | 7949 → 8076 | 366.6 → 411.1 | 333.3 → 344.4 |

The portrait default Midtown gate passed. Downtown finished 33.4 ms above
the earlier release median. We tried Ansley in two pairs and kept its original allowance because Ready was slower and the first colour gap grew.
Claude found the change mergeable and requested that reveal check.
See the draft PR for #1645 for the checks and individual results.
