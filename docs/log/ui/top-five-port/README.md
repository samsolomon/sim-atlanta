# Top five unmerged models, ported 2026-12-06

Ported from the old branches as fresh commits on current main (model code only; the branches were not merged or rebased).
Sources were re-opened in a fresh Orca browser tab on 2026-12-06. No third-party photo is committed; the stills in this
folder are City renders. Camera links use the Nov 20 2026 pinned clock.

| Building | Branch | Evidence viewed again (day / night) | Estimated by eye |
| --- | --- | --- | --- |
| American Hotel | `american-hotel` | [day](https://americanhotelatlanta.com/wp-content/uploads/2024/07/ATLSS_exterior_05.jpg): pale masonry base, tan upper wings, clock turret; [night](https://americanhotelatlanta.com/wp-content/uploads/2024/07/ATLSS_exterior_06.jpg): warm amber guest rooms, white canopy downlights, dark facade. Lidar roof levels in `docs/log/ui/american-hotel` | pier widths, canopy curve, clock face, canopy supports |
| 30 Allen Plaza | `30-allen-plaza-skin` | day: the developer's page (getgreenstone.com/portfolio/30-allen-plaza) returned a WordPress error today, so the daylight photo could not be re-checked; [dusk](https://www.investatlanta.com/assets/2017_tad_completion_assessment_bzwY9Y6.pdf#page=101): stepped glass block, bright west lantern, many lit upper floors | bay widths (7.3 m), arch rise, fascia depth, individual lit windows |
| W. D. Grant | `wd-grant-building` | [day](https://commons.wikimedia.org/wiki/File:The_Grant_Building,_Atlanta,_GA_(33597842048).jpg): pale limestone, wide sash, belt course, cornice. No reliable night exterior photo exists (building is gutted; see the branch README), so the 8% lit-pane share is illustrative | cornice projection (0.51 m), bay spacing, entry widths, plant outlines |
| Ellis Hotel | `ellis-six-bay-wip` | [dusk](https://www.ssoe.com/wp-content/uploads/ssoe-sw_ellis-hotel_1300x615.png): brick shaft, six paired-sash bays, cast-stone base, amber uplights on the piers, balcony; day: [Commons panorama](https://commons.wikimedia.org/wiki/File:Vertical_panorama_of_the_Ellis_Hotel_in_Downtown_Atlanta_taken_from_across_Peachtree_Street.jpg) (cited, page not re-rendered) | balcony projection, cornice profile, sash sizes. The lower cornice ledge now projects about 0.3 m (scale 1.03 instead of 1.065) so it touches the wall: the branch's value failed today's detached-part check |
| 260/270 Peachtree roof bays | `260-peachtree-roof-bays` | [Esri aerial](https://www.arcgis.com/home/webmap/viewer.html?center=-84.38869,33.76177&level=20&basemap=satellite) (cited) | twelve bays, stall width 2.75 m, depth 5.2 m; occupancy is illustrative |

Adaptation: the skins use `landmarkShell`, whose bodies pack into the landmark batches (byte colours and normals). The
roof-bay cars append into the garage's existing body mesh, so they add no draw. Ellis and Grant take the tier argument.

Budget: see the PR body. The skins overflowed the 16 glow ranges of downtown cell 0,-1 (its lit walls fell back to 18
draws at night), so `FACADE_GLOW_RUNS` is now 24.
