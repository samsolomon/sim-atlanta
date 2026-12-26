# Share preview video (study, #1281 step 1)

`scripts/share-video.mjs` films short silent loops of a MARTA train and traffic. Nothing in the
build or the site runs it, and it adds no page tags. It needs the staged map data, Chrome and
ffmpeg.

```sh
node scripts/share-video.mjs --out <folder>                   # every angle
node scripts/share-video.mjs --out <folder> --angle viaduct   # one, about 40 s
```

Each angle gives `<angle>.mp4` (1200 × 630, 30 fps, 8 s, H.264, no sound) and `<angle>.png`, its
first frame.

| Angle | Camera (`cam=`) | First frame | Size | What it shows |
| --- | --- | --- | ---: | --- |
| `curve` | `679,540,-72,70,310` | 11:24:43.5 | 2.70 MB | The train rounds the bend towards the camera, beside the whole ATL sign |
| `downtown` | `712,498,14,70,285` | 11:24:39.7 | 2.70 MB | The train crosses the Connector side on, with city buildings behind |

Both look at the East Line viaduct over the Downtown Connector, east of Georgia State. In `downtown`
the ATL tower is out of frame, because from that side it stands in front of the track. Its sign
faces north-east, so it can't be read from there.

- **Date.** The day comes from the staged feed through `feed-clock.mjs`, as for the share pictures:
  its first ordinary Monday without Christmas decor (2027-01-04 for the current feed). The time was
  chosen by hand for that feed. After a new feed, look at the clips again, because the train may
  have moved.
- **Repeatable.** The clock is pinned, random numbers are seeded, and each animation frame runs only
  when the script asks, with a timestamp it chooses. Runs on one machine give identical files.
- **The loop.** The clip starts mid-pass, plays on, fades out and back in (0.3 s each way) a few
  seconds earlier, and plays up to its start. So the last frame runs straight into the first, and
  the first frame is a clean still. A train takes about 30 s to pass, so a clip this short can't hold
  its whole visit at real speed. The fade never mixes two moments, so no see-through second train.
- **The mark.** The Sim Atlanta mark and address are on every frame, the fade included. They are
  larger than on the share pictures, to read at about 280 px wide.
- **Traffic.** City's own density, unchanged. It is busiest here in the late morning, not the late
  afternoon: about 2.2 to 2.7 cars in plain view on average at 11:00, against 1.3 to 1.8 from 15:00 to
  18:00. The 11:24 pass has the most cars of any eastbound pass from 08:00 to 17:00 in `curve`, and
  is level with the best (10:42) in `downtown`.
- **Truth tiers.** The train is `scheduled` and the traffic `illustrative`. Don't caption a clip as live.
- **No buses.** City draws buses only from live data in the real present, so a pinned clock has none.

## Why the Five Points share picture has no train

`view-five-points` is taken at 14:00:00, when no MARTA train is in the open inside its frame. The four
nearest are underground or outside it. The timetable puts the same four trains at the same places on
the release 76 date (2026-12-14), so both pictures are empty for the same reason.

The camera is also a poor one for trains. Downtown MARTA is underground there except in short cuts.
From 14:00 to 15:00, sampled every 10 s, a train car was inside the frame in 40 of 360 samples. At
14:05:20 a Green Line train does show, as a thin strip in the cut at the upper left (about 0.17% of
the pixels, found by drawing the same moment with trains on and off).

A picture that promises trains needs:

1. a camera on open track, at roughly 260–420 m rather than 700 m from steeply overhead. By Five
   Points that is the cut to its west: `-68,-98,135,65,350` at 14:05:20 shows a whole Green Line train;
2. its own time, when a train is in that frame (the dusk view already sets its own);
3. a check that train cars are in the frame. `feedClock` only checks that MARTA trains run somewhere.
