# Example render timings

| Item | Number |
| --- | --- |
| One film frame at 64 samples, measured on nine frames of "Videos aus Code", 1 browser, without capture | .13–.33 s, on average .21 s, 3.3× faster than 256 |
| Full film as measured on "Videos aus Code": 6:25, 11 550 frames, 64 samples, x264, `--workers 2` on an RTX 5070 Ti | 33 min (1973 s), on average 0.17 s per frame |
| One film frame at 256 samples, simple room, 2 browsers | .3–.5 s |
| One film frame at 256 samples, heaviest shots (64+ lights, picture in picture) | 1–2 s |
| Full film as measured on "Videos aus Code": 6:18.5, 11 355 frames, 256 samples, x264, `--workers 2` on an RTX 5070 Ti | 1 h 50 min (6586 s), on average 0.58 s per frame, 348 MB. More browsers only cost memory, 3.3 GB each |
| `check` over a film at 32 samples | about 4 min for a 6-minute film |
| `snapshot` of two frames at 128–256 samples | about 8 s |
| Rooms | a room with action takes a long session of code (200–500 lines); plan chapter rooms before writing them |

Develop at 32 samples, judge looks and render at 64. Time is almost proportional to the sample count. What 64 gives up is small: a few glints on polished metal and very fast motion differ from 256. Keep the machine awake during a long render (see `film-recipe.md`), and never change `scenes/`, `video.json` or `audio/` while it runs: there is no resume.
