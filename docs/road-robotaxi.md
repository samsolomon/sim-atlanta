# Electric minivan robotaxi study

Open `/?view=models&v=robotaxi` or `/models.html?v=robotaxi`. The body takes its proportions from the Zeekr MIX. Its compact nose, long wheelbase and broad passenger opening suit a minivan taxi. The plain paint, sensor pod and small side housings are a generic fit-out. The published Waymo Ojai guide is a reference for where roof and corner sensors sit on this class of vehicle. [Zeekr MIX release](https://www.zeekrlife.com/global/posts/imagining-beyond-the-zeekr-mix-arrives) · [Waymo Ojai exterior reference](https://storage.googleapis.com/waymo-prod-cdn/uploads/3c89133396f20d9c826ea231d56c2aa4-Waymo_Ojai_Emergency_Response_Guide_and_Law_Enforcement_Interaction_Protocol_March_2025.pdf#page=9)

## Dimensions

| Dimension | Reference | Model geometry |
| --- | ---: | ---: |
| Body length | 4.688 m | 4.688 m, about 4.701 m including raised lamp faces |
| Body width | 1.995 m | 1.995 m including flush sensor housings |
| Body roof height | 1.755 m | 1.755 m |
| Height with pod | Estimated | 1.902 m |
| Wheelbase | 3.008 m | 3.008 m |
| Ground clearance | 0.165 m loaded | 0.165 m at the floor |
| Tyre diameter | About 0.738 m for a 255/50 R19 | 0.738 m |

The model uses the production minivan's published length and wheelbase, width and height reported with the press photos, and the loaded clearance and tyre size in the export specifications. Overhang split, roof crown, glazing, lamp placement and sensor housings are estimated. At the top of each wheel opening, the mesh leaves 27 mm between the tyre and the arch. [Zeekr release](https://www.zeekrlife.com/global/posts/imagining-beyond-the-zeekr-mix-arrives) · [Press-photo dimensions](https://carnewschina.com/2024/07/23/official-pictures-of-the-zeekr-mix-electric-mpv-released-ahead-of-launch/) · [Clearance and tyre specification](https://www.chinacarstrading.com/vehicles/zeekr-mix/)

## Compare the angles

Coordinates are in metres with +z forward. Every still looks at `(0, 0.88, 0)` with a 32° vertical field of view. The cyan line in the side JPG traces the base minivan body. It is aligned by overall length and approximate tyre contact height. The Lab's added roof pod sits above that trace.

| Angle | Lab still | Photo reference | Camera |
| --- | --- | --- | --- |
| Front three-quarter, day | [Lab](log/robotaxi/front-day.jpg) | [Zeekr press front](https://carnewschina.com/wp-content/uploads/2024/07/8d97e711-b7d4-4245-95ec-095fa33c7a78.jpg) | `(6.7, 2.38, 7.1)` |
| Side with outline, day | [Lab](log/robotaxi/side-day.jpg) | [Zeekr press side](https://carnewschina.com/wp-content/uploads/2024/07/2ac218f4-c67f-444b-a38e-a8a0d8f6ff1e.jpg) | `(10.8, 1.2, 0)` |
| Rear three-quarter, day | [Lab](log/robotaxi/rear-day.jpg) | [S5A-0043 showcar rear, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:(CHN-Shanghai)_Showcar_Zeekr_Mix_No-plate_rear_2024-12-08.jpg) | `(-7.8, 3.15, -7.4)` |
| Front three-quarter, Lab night | [Lab](log/robotaxi/front-night.jpg) | [Driving Vision News dusk reference, page 2](https://www.drivingvisionnews.com/wp-content/uploads/2024/04/300424_newsletter_lighting-min.pdf#page=2) | `(5.8, 2.15, 8.8)` |
| Rear three-quarter, Lab night | [Lab](log/robotaxi/rear-night.jpg) | [JustAnotherCarDesigner, lit rear indoors](https://commons.wikimedia.org/wiki/File:Zeekr_Mix_002.jpg) | `(-8.9, 2.55, -5.8)` |

The dusk reference shows slim white front lamps recessed in a dark band. The show-floor photo shows a red rear bar at the base of the glass. The model uses separated white front lamps, a steady red rear strip, and dark sensor apertures with a pale roof pod cover that catches the Lab lighting. A matched outdoor night photo pair was unavailable. The lamp intensity and finish are estimated.

## Rendering

The pod, body and lamps form one 2,854-triangle indexed mesh using the existing vehicle material. The desktop Lab measured six total draw calls and six shader programs.
