# One Peachtree Pointe · 2026-12-08

Owner and integration contact: stale-skins worker. [PR #612](https://github.com/samsolomon/sim-atlanta/pull/612)

Model head `d3819cb66` rebases the skin onto `7fdfe9931`, next to Two Peachtree Pointe in the current terrain landmark registration. The original head is saved at `backup/one-peachtree-pointe-cf40231b2`. Low keeps the cream block and blue drum. High adds the cornice, pilasters, punched windows, cream drum bands and open crown. The drum wall closes the 4 m above the block roof on both tiers. The 2019 lidar puts the block at 28.2 m, drum at 32.2 m and the crown at about 34.1 m above grade. The crown profile, window proportions and office occupancy are estimates.

The north-facing photo from south of the site shows the cream bands and open ring against Two Peachtree Pointe. The east-side Street View shows the repeated rectangular glass bays set into precast. The address is 1545 Peachtree Street. The original PR lacked a night reference and the listing's night image was inaccessible in Orca. Office and lobby lighting remain illustrative. [SKYDB, both buildings](https://www.skydb.net/file/772809535/) · [East-side Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79743,-84.38785&heading=275&pitch=20&fov=90) · [Midtown Alliance address](https://www.midtownatl.com/view/one-peachtree-pointe) · [Night listing](https://www.loopnet.com/Listing/1545-Peachtree-St-Atlanta-GA/6047269/)

The head bake completed with the checkout's restaged corridor, Sweet Auburn and square-board packs. Local tests passed across 434 web files, including two new side-ray checks. The complete build produced 253 share entries. The affected landmark batch held at five day and five night draws. Runtime draw and program counts, Low geometry delta and matched stills remain pending. The capture ticket was withdrawn at the one-hour cutoff with five jobs still ahead of it.

Deployment requires **data:bake + rebuild**, then deploy `web/dist`. The coordinator owns integration and merge.

Next action is to capture default City with `cam=315,-4840,0,62,320` at 11:30 and 23:30 and record matched Low and High-night numbers. [Historical day comparison](../log/ui/one-peachtree-pointe/before-after.jpg) · [Historical night still](../log/ui/one-peachtree-pointe/night.jpg)
