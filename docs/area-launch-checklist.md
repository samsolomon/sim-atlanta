# Area launch checklist

A new area opens to visitors when it works like the rest of the map, not only when it looks
right (Sam, 2026-12-27). At the start of an expansion, copy this list into a GitHub issue
titled "<Area> launch checklist" and price it as one budget, before landmark work begins.
The first one is Buckhead, #1309.

This is the short launch list. [When a City expansion row counts as built](expansion-checklist.md)
holds the detailed technical checks behind it: sources, failure tests, and the traffic density
floors for each road class. Use both.

Each row needs a working test plus day and night evidence on Low and High. Leave a row out
only by a decision from Sam recorded in the issue. When an expansion turns up a new kind of
gap, add a row here.

Beside each row, or in one table in the same issue, list every branch that carries part of it:
branch, head, owner, draft PR, what is left, and must-have or can-wait. Tick a row only when its
work is in `main` and the evidence is linked. A pushed branch or a finished worker is not done.
Update the table when a branch is started, absorbed or merged, and set an opening date only from
its remaining hours.

## Before building

- [ ] One table of what every row costs on Low and High, against the room that is left
- [ ] MARTA stations, freight and Amtrak tracks, bus routes, highways and major streets listed
- [ ] Which neighbouring areas it joins, and which edges stay open

## Moving things

- [ ] Street traffic with the same density rules and time of day as the areas beside it
- [ ] Highways and ramps on the I-20 road kit, with traffic; major streets read as major
- [ ] Traffic signals and turns at junctions
- [ ] People on sidewalks, at station entrances and in busy places (illustrative)
- [ ] Buses on their routes
- [ ] MARTA trains run through every station, stop at the platforms, and split and join correctly
- [ ] Live trains appear in the right place with the same truth labels
- [ ] Freight and Amtrak on their real tracks

## Crossing into the area, both directions

- [ ] A train, car, bus and freight train cross without being cut, popping, doubling, stopping,
      or changing height, speed or livery
- [ ] Following a vehicle across the line keeps the camera and the card
- [ ] Traffic does not pile up, vanish or leave an empty road at the line
- [ ] Roads, sidewalks, rails, ballast, bridges, ground and trees continue
- [ ] Detail loads right up to the line, with no strip that stays blurred

## Outer edges

- [ ] Vehicles, trains and people enter and leave cleanly, with no half vehicles and no trains
      ending in the open

## The rest of the map's behaviour

- [ ] Season matches near and far
- [ ] Weather matches near and far: clear, overcast, rain, fog, storm, wet ground, sky and light
- [ ] Night windows and street lights
- [ ] Search, place names, station cards, share links and follow
- [ ] Sound, reduced motion and pause

## Cost

- [ ] Everything on together stays inside the Low and High limits on the Studio and the test phone
