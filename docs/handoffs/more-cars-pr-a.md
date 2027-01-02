# More cars, PR A: the highways at the hour's real density

Refs #1638. Camera builds only, `?laneflow=1`, High. Visitors' builds hold none of it.

## How it works

- `web/src/city/lane-flow.ts`: each lane is a pattern in time. Car i is where a driver gets to in (its start + the clock) seconds, so the cars are a pure function of the clock: a reload or a shifted clock gives the same ones. Slow traffic bunches up by itself. Travel time is linear in the two directions' slowness, so one small table per lane serves every hour of `traffic-hours.ts`.
- Inbound turns to outbound over 1 km each side of the nearest point to Five Points. As many cars must leave it as reach it, so each lane holds the mean of the two densities and the slow side is fuller: at 08:00 about 35 in and 25 out.
- A car is in or out for the hour from the moment it enters its lane. None comes or goes on the road, except where lanes join: the later lane dissolves over 9 m. A lane under 60 m is a link: its cars dissolve at both ends.
- `web/src/city/freeway-flow.ts`: the layer. All highway lanes of the board are dealt once, in steps. A board that loads only changes which stretches show (`mount`), and the cars stay.
- Within 250 m a car has its full body, beyond that one of two plain shapes: the same car, place and paint.
- On ramps with a modelled tread, near cars sit on all their wheels, as in the other layers.
- It draws with the layer's existing material, so it adds no shader program.

## Limits

- It replaces every car of the Connector layer, so I-20, I-75 and I-85 south of the strip are in it too. Streets keep today's cars.
- Cars don't change lanes, and no brake lights show in slow traffic.
- Low keeps today's cars (PR D).
- Ready comes about 0.13 s later on the Mac with the switch on. PR D has to measure that on the A16.
