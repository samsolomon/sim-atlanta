# Tier chips on crossing, freight and bus cards (R51 audit finding 4)

Branch `samsolomon/ui-card-chips`, for release 53. **Deploy needs `pnpm data`**: without the new
fields in `crossings.geojson` and `freight.geojson`, the crossing card shows no chips and the freight card only the one on its train count.

- The pipeline writes a tier per attribute (`trainsTier`, `maxSpeedTier`, `railroadTier`,
  `passengerTier`, `tracksTier`, `rightsTier`; null with no value).
- 66 open public crossings have no day or night count in FRA's file. They showed "~0"; now `dayTrains`,
  `nightTrains` and `trainsTier` are null and the card says "Not reported". The view never guesses one. The bus route
  and position use their `Sourced` tier. Gzip: crossings +7 KB, freight +1 KB.
- **Call to check:** FRA inventory and NARN facts (speed, railroad, tracks, rights) are
  `reported`. `docs/data-model.md` and the Key now say "filed by an operator or agency", not
  only "average".
- Not chipped: FRA ID and bus number (identifiers), titles and subtitles (the bus route excepted).
- Seen, not changed: a bus fix with no report time reads `Live` (`web/src/live/buses.ts`);
  train cards call that case `Reported`.
- Train cards and City's simulated freight card are untouched.

Checks: `tsc`, web map/model/ui tests, `cargo test`, `pnpm build`. Stills (before = live R51)
are in `docs/log/ui-card-chips/`.
