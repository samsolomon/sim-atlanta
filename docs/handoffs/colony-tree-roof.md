# Colony Square Christmas tree roof

## Strip placement (2026-12-21)

Draft PR #1204 uses `831.84,-3718.51` on the plaza-facing strip of the West Retail Roof. The strip ends at the perpendicular cut from the podium’s inner corner `831.84,-3712.33` to the plaza edge. The first fit at `823.02,-3727.88` cleared the roof but 400 Colony Square clipped the tree from Sam’s wide camera. The final fit excludes the portions of the strip behind the two tower volumes in the wide view. It removes the HVAC footprints, insets the roof by 0.5 m, and uses the remaining polygon’s largest inscribed circle. The center is 4.36 m from the nearest roof edge and 6.13 m from the closest HVAC footprint.

The 3.54 m foliage radius is the largest whole-centimeter radius that fits. The original 280 High and 72 Low spiral lights scale to 261 and 67. Including the widest light vertices, the skirt clears the roof by 0.548 m on High and 0.506 m on Low. The nearest HVAC footprint has at least 2.27 m of clearance. The deck is still 3.6 m above its model floor and the star reaches 15.9 m above the deck.

The 250 m card pick follows the new center automatically. The transport bake fingerprints the tree source, so release packaging needs `pnpm data:bake` and a rebuilt `web/dist`. The Studio lead owns the merge after the draft PR checks and visual review.

The matched views use `836,-3727,65,23,170` for the night and daylight close-ups and Sam's `844,-3733,65,12,1580` camera for the High and Low wide night views. [Close-up](../log/colony-tree-inward/01-close-night.jpg) · [Wide night](../log/colony-tree-inward/02-high-night.jpg) · [Low night](../log/colony-tree-inward/03-low-night.jpg) · [Daylight](../log/colony-tree-inward/04-high-day.jpg)

## Original roof placement

The Colony Square worker owns the branch `samsolomon/colony-tree` for #1057. Base `f17fa704b3`.

Children’s Healthcare of Atlanta identifies the West Retail Roof above Sunnies as the original installation site and gives the tree height as 52 ft. The Urbanize night photograph shows multicolour lights on the tree above the low storefront roofline. WSB-TV reports 52 ft again in 2026. The leasing deck has daylight views of the plaza architecture and a second holiday-night angle. Street View shows the approach between the two towers. A clear daytime photo of the installed tree and a measured roof anchor remain gaps. [Organizer](https://www.choa.org/about-us/newsroom/lighting-at-colony-square-2021) · [Night photograph](https://atlanta.urbanize.city/post/photos-wandering-reborn-colony-square-midtown-landmark) · [WSB-TV](https://cmg-cmg-tv-10010-prod.cdn.arcpublishing.com/news/local/colony-square-announces-annual-tree-lighting-celebration-partnership-with-wsb-tv/ZRQI4OVLNZD6LHALD2X6GWXMVU/) · [Leasing deck](https://leasing.jamestownlp.com/wp-content/uploads/2026/05/CSQ_LeasingDeck_20260407_TG_A.pdf#page=7) · [Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7872,-84.3835&heading=65)

The leasing plan places the Sunnies and King of Pops storefront row along the Peachtree side of the plaza. The AJC night photograph shows the tree standing on the plaza-facing lower roof step beside the lit storefront band. [Leasing plan](https://leasing.jamestownlp.com/wp-content/uploads/2024/05/CSQ_LeasePlan_2024-05-08.pdf) · [AJC night photograph](https://www.ajc.com/things-to-do/tree-lighting-ceremonies-create-memories/I4OVSTZ2PRFNNKYBKWWPXWWSCM/) · [Daylight Sunnies frontage](https://colonysquare.com/wp-content/uploads/2023/02/parking-garage-to-lush.pdf#page=3)

City seats the tree at the estimated scene position `828.4,-3721.9` on the podium part of `osm:way:1414724129`. The deck is 3.6 m above its model floor. The centre is 4.3 m from the closest roof edge, with a 3.8 m foliage radius. The card remains illustrative and uses the tree coordinates for its proximity check. Release R69 needs `pnpm data:bake` and a rebuilt `web/dist`.

Matched Stills on December 24, 2026 use `844,-3733,65,12,1580` at 22:00 and 13:00 ET. The closer night camera uses `836,-3727,65,23,170`. [High night](../log/colony-tree-roof/01-high-night.jpg) · [High day](../log/colony-tree-roof/02-high-day.jpg) · [High roof close-up](../log/colony-tree-roof/03-close-night.jpg) · [Low night](../log/colony-tree-roof/04-low-night.jpg)
