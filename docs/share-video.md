# Share clip (#1281)

An 8 s silent loop of a MARTA train and traffic, shown by messaging apps in place of the main link's
picture. The picture stays as the fallback. Neighbourhood and view links (`/s/…`) keep only their own
pictures. Links to a camera, train or map spot with no page of their own use the main page's address,
so they carry the clip as they already carry its picture. The page itself never loads the clip.

## In a release

The clip is not in git, like the share pictures. `pnpm build` runs `scripts/share-previews.mjs`, which
reads `SHARE_CLIP`:

```sh
SHARE_CLIP=<path of the kept curve.mp4> pnpm build   # ship the approved file, byte for byte
SHARE_CLIP=render pnpm build                         # film a new one (needs ffmpeg)
pnpm build                                           # no clip, and no video tags
```

- A path must hold the approved file. Its SHA-256 is `APPROVED_SHA256` in `scripts/share-clip.mjs`;
  any other bytes, or a missing file, stop the build.
- The clip goes to `previews/share-<hash>.mp4`, so another clip gets another address. Browsers may keep
  it for a year (`_headers`).
- The Worker serves `/previews/share-*.mp4` (`worker/src/clip.ts`), because static files do not answer
  the byte ranges Apple's players ask for. Each request for a clip is one Worker request; page visits
  add none.
- **Deploy the Worker once before the first release with a clip:** the route in `worker/wrangler.toml`
  and the handler. After that a new clip needs only `web/dist`: the mp4, `_headers` and the pages.
- The handler learns the clip's length from the `X-Clip-Bytes` line in `_headers`. The build writes it
  and stops if it is not the file's length. If an upload lacks that line, nothing looks broken, but
  every range request reads the whole file again.
- After each deploy, check that a range answers 206 and shows the length, then read the Worker's CPU
  time in Cloudflare's dashboard. The free plan allows 10 ms per request.

  ```sh
  curl -s -o /dev/null -D - -r 0-1 https://atlanta.solomon.io/previews/share-<hash>.mp4 | grep -iE '^HTTP|x-clip-bytes'
  ```

  Script time per request on a local Worker (a Mac, so only a guide):

  | Range | Reading the whole file | Now |
  | --- | ---: | ---: |
  | `0-1`, the player's first request | 1.5 ms | 1.2 ms |
  | `1000000-1000999` | 1.4 to 1.5 ms | 1.2 to 1.3 ms |
  | `532187-2702358`, partway in to the end | 2.3 to 2.4 ms | 2.0 to 2.2 ms |
  | `0-2702358`, the whole file | 2.0 to 2.2 ms | 2.2 to 2.5 ms |

- Film again only when the season or the feed date moves the share pictures. Show the before and after,
  and once it is approved keep the file, update `APPROVED_SHA256`, and ship it by path.

## Filming

`scripts/share-video.mjs` needs the staged map data, Chrome and ffmpeg. `curve` is the approved clip.

```sh
node scripts/share-video.mjs --out <folder> --angle curve   # about 45 s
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
- **Traffic.** City's own density, unchanged. It is a little busier here in the late morning than in
  the late afternoon: about 1.8 cars in plain view at 11:00 against 1.5 at 16:00 in `curve`, and 2.1
  against 1.7 in `downtown` (hourly averages, sampled every 7 s). City draws cars from hourly counts
  at one fixed speed, and the counter passes fewer vehicles in the afternoon.
- **Truth tiers.** The train is `scheduled` and the traffic `illustrative`. Don't caption a clip as live.
- **No buses.** City draws buses only from live data in the real present, so a pinned clock has none.

## Why the Five Points share picture had no train

It now looks at the cut west of Five Points at 14:05:20 (`at` in `share-cameras.json`), and the build
stops if fewer than three train cars are in it. The earlier picture, from overhead, was taken at 14:00:00, when no MARTA train is in the open inside its frame. The four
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
