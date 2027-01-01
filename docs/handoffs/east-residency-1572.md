# Low east detail after a manual crossing · #1572

Strip owner on `samsolomon/strip-residency-1572`. The draft PR head is the review candidate for after R88. Rebuild the production strip bundle to ship. No new data or limits.

On main 179fbfe7d at x 2450, z −3098.76, S4 held 474,051 triangles. S5 needed 470,000 on top of the ledger's 1,145,031. The 1.5 million triangle cap refused it while the partner stayed wanted. S4 had far coverage and no required use.

On the A16 at Low, orbit 490 m, tilt 45°, the delayed S4 → S5 and S3 → S2 responses produced detail after 2.62 s and 3.38 s, each with zero measured horizontal drift. [S5 after arrival](../log/east-residency/s5.jpg). Start at x 2450 and z −3650 or −4740 respectively. The test drags 220 CSS px from 24 m inside the source and flings from 41 m inside. Continue three flings south for S5.

Type check and production strip build passed. Tile, streaming and mosaic suites passed 607 tests with 13 skipped. Next is coordinator review and a scheduled performance window before merge.

R89 follow-up on a1407bae9. Desktop Low at x 2450 alternated z −3303 and −3297 ten times. All ten passes swapped detail on c8e18f039 under the one-row limit. A 40 m margin on returning to the displaced row preserves the first short crossing. The new regression also checks a return at 41 m. Recheck on A16 after R88 and schedule the performance window.
