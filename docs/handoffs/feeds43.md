# Release 43 feed handoff

The feeds43 worker owns the pin and verification. The release coordinator owns merge and deployment. The branch head and check results are on the PR.

## MARTA

The public static archive still matches the release pin. Calendar coverage is August 22 through December 11, 2026. SHA-256 is `f4a36309f42858d3c55bf46298395471621ba6ec1888a141c543a1190a52e2e1`. [Public MARTA GTFS](https://itsmarta.com/google_transit_feed/google_transit.zip)

Frozen release 42 (`8ead5397`) showed MARTA in City and the 2D map at 08:00 ET on December 12. Both scene corners said **Inferred**, and the selected westbound Green Line train's position read “Inferred from MARTA’s last published timetable (ended Dec 11)” with an **Inferred** chip. The frozen timetable gives 20 MARTA trains at that time, with the same trip starts, routes and positions as December 5 at 08:00 using regular Saturday service. [City still](../log/feeds43/city.jpg) · [2D map still](../log/feeds43/map.jpg)

## Amtrak

I used the current public Amtrak ZIP retrieved December 9. No raw ZIP turned up in the release 41 worktree, evidence directory or packaged tarball. The regenerated Crescent timetable, routes, stops and paths match the frozen release 41 data exactly. The archive SHA-256 is `88c7bce39ac15ea58b8d47aa4ff3ddee963db3bcb91cebd15599b11deb2f72a3`. Crescent coverage is December 6, 2026 through December 6, 2027 inclusive. [Public Amtrak GTFS](https://content.amtrak.com/content/gtfs/GTFS.zip)

Compared with the prior pin and its frozen release 42 data, trip counts for trains 19, 20 and 220 are 10 → 10, 18 → 17 and 1 → 1. The calendar drops train 20’s 10:10 ET origin departure on December 6. Expanding every service date through December 6, 2027 shows all later departures match. The raw route ID `36923` and stable route ID `amtrak:route:Crescent` persist. All nine patterns retain their paths, stops and timing offsets. The pipeline reindexes the old patterns 4, 5 and 6 as 6, 4 and 5 respectively, so shared trip links using those pattern indexes can change. The four path IDs and 35 stop IDs match.

## Release

Use the verified archives in `data/raw` for `pnpm data`, rebuild `web/dist` with `pnpm build`, and redeploy the Worker with `pnpm deploy` after coordinator approval. Verify archive hashes before packaging because the public Amtrak archive can roll forward. The MARTA pin is unchanged, so this PR has no December 12 midnight ET shipping deadline. MARTA’s scheduled coverage still ends at that boundary, with its final Friday trips continuing after midnight. If a newer MARTA archive appears before then and ships in a separate pin update, ship it before December 12 at 00:00 America/New_York. No deployment or timed performance run was performed.
