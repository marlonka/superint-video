# Example render timings

| Item | Number |
| --- | --- |
| Full film as measured on "Code Mode": 3:57, 7 108 frames, 64 samples, x264, `--workers 2` | about 18 min (1 075 s), on average .15 s per frame |
| `snapshot` of a handful of frames at 32 to 64 samples | 10 to 30 s |
| A spread with a story | a long session of code (300 to 1 500 lines); plan the book before writing spreads |
| The title page's pop-up in the example | one spread's worth of work; leave it out when the opening does not need it |

Develop at 32 samples, judge looks and render at 64. Keep the machine awake during the render (`tools/render_awake.py`) and change nothing in `scenes/`, `video.json` or `audio/` while it runs.
