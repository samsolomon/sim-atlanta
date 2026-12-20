# Christmas lights, part 2

Issue #1057. The Christmas lights worker owns integration on `samsolomon/xmas2-holiday`, based on `443d6c5d3`.

- Wide night at 1,580 m with the house lights, tree and card. [Before and after](../log/xmas-2/wide.jpg)
- Plaza at 220 m from the same camera. [Day](../log/xmas-2/day.jpg) · [Night](../log/xmas-2/night.jpg)
- The plaza is between buildings 100 and 300. The plaza map and daytime views identify the courtyard. The night view shows a multicolour tree and strings across the plaza. City uses Woodruff Park's warm bulbs and star. The scene placement and 12 m cone scale with a 7.6 m lower tier are estimates. [Site map](https://colonysquare.com/map/?xpos=2103&ypos=1003) · [Day and night photos](https://leasing.jamestownlp.com/wp-content/uploads/2026/05/CSQ_LeasingDeck_20260407_TG_A.pdf#page=7)
- Far-house roofs emit one warm point using three existing roof vertices and the existing facade program. The original roof colour and shadow remain intact when the point is off. The card reuses the detail panel for an ambient note near an active display, including on a vehicle card.
- Checked 22 December at 20:00 ET, 7 January at 00:00:05 ET and 14 July at 23:00 ET. The tree, far glow and card appear at the December clock and are absent at the other two clocks.
- Release needs `pnpm data:bake` and a new `web/dist` build. The Studio lead owns the merge after the draft PR checks.
