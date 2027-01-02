# Low Midtown opening · 1 January 2027

The loading owner tested `samsolomon/midtown-warm-1645` at 8df1c7b01 on 20b8caeee.
The marked build reproduced manifest 6cd2ea70 twice. The selected opening owns
the Low paper deadline throughout the reveal. Only Bank of America Plaza and
Ansley Park get 150 ms. Other starts retain 420 ms even after a move to Midtown.

A16 medians in ms against frozen R98, alternating start order, cache disabled,
paired starts within 0.5 °C. Each run contributes its longest frame interval.

| Opening | Pairs | Ready | Worst gap | First colour gap |
| --- | ---: | ---: | ---: | ---: |
| Bank of America Plaza | 3 | 8002 → 7696 | 411.2 → 355.6 | 111.2 → 133.3 |
| Centennial | 3 | 7949 → 8076 | 366.6 → 411.1 | 333.3 → 344.4 |
| Ansley Park (pinned) | 2 | 7770.5 → 7991.5 | 350.1 → 372.4 | 83.4 → 155.5 |

The portrait default Midtown gate passed. Downtown finished 33.4 ms above
the earlier release median. Ansley is normally wide only. Its first colour
gap grew in both pinned runs. Ask the coordinator to weigh that cost before
merge. Claude found the change mergeable and requested that reveal check.
See the draft PR for #1645 for the checks and individual results.
