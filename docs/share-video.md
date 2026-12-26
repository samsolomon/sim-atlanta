# Share preview video (study, #1281 step 1)

`scripts/share-video.mjs` films short silent loops of a MARTA train and traffic. Nothing in the
build or the site runs it, and it adds no page tags. It needs the staged map data, Chrome and
ffmpeg.

```sh
node scripts/share-video.mjs --out <folder>                   # every angle
node scripts/share-video.mjs --out <folder> --angle viaduct   # one, about 40 s
```

Each angle gives `<angle>.mp4` (1200 × 630, 30 fps, 6 s, H.264, no sound) and `<angle>.png`, its
first frame.

| Angle | Camera (`cam=`) | First frame | Size | What it shows |
| --- | --- | --- | ---: | --- |
| `viaduct` | `730,530,28,68,260` | 11:24:39.5 | 2.48 MB | Side on and close: train and cars at their largest |
| `curve` | `745,540,-72,69,340` | 11:24:49 | 2.45 MB | The train comes round the bend towards the camera; cars are smaller |
| `downtown` | `740,480,8,70,420` | 11:24:41 | 2.43 MB | Wider, with the downtown edge behind; cars are smallest |

All three look at the East Line viaduct over the Downtown Connector, east of Georgia State.

- **Date.** The day comes from the staged feed through `feed-clock.mjs`, as for the share pictures:
  its first ordinary Monday without Christmas decor (2027-01-04 for the current feed). The time was
  chosen by hand for that feed: of the train passes from 10:00 to 14:00, this one had the most cars
  near the viaduct. After a new feed, look at the clips again, because the train may have moved.
- **Repeatable.** The clock is pinned, random numbers are seeded, and each animation frame runs only
  when the script asks, with a timestamp it chooses. Two runs on one machine gave identical files.
- **The loop.** The clip starts mid-pass, plays on, dissolves (1.0–1.6 s) to a few seconds earlier,
  and plays up to its start. So the last frame runs straight into the first, and the first frame is
  a clean still. A train takes about 30 s to pass, so a 6 s clip at real speed needs a dissolve
  somewhere. During it the train fades from one place to another.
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

1. a camera on open track, such as the viaduct above, at roughly 260–420 m rather than 700 m from
   steeply overhead;
2. its own time, when a train is in that frame (the dusk view already sets its own);
3. a check that train cars are in the frame. `feedClock` only checks that MARTA trains run somewhere.
