# silkscreen-poster: art direction

A bold screen-printed poster pulled onto cream stock in up to six opaque flat inks, light to dark, with subtle mesh texture, slight screen misregistration slivers, squeegee pulls and strong graphic diagonals. Reserve a single bright accent ink (`--ink-accent`) for the focal subject and one smaller echo, with condensed display capitals above and a crisp information band below.

**Adapting to any topic:** This preset defines the *multi-screen opaque-ink poster medium* (`press()`, six colour separations in `INK_SETS`, squeegee `pulls()`, crisp stencil cutouts, League Gothic / League Spartan typography) — not only mountain travel posters. Draw **any topic's subjects** (systems, machines, science, products, architecture, culture, data visualizations, journeys or ideas) as clean layered colour separations using `S.g` and the six ink planes, rather than forcing mountains or cabins into unrelated stories.

Use the visual choices in `brief.md` where specified. Follow the workflow skill for pacing and cuts.

## The frame test

Build distant shapes with `mountains()` or `hills()`, using the same light direction as the nearest `house()` or `pine()`. The mountain faces exchange narrow shards of ink along the ridge. Keep the far contour simple. Use a crisp area of unprinted paper against the accent, especially where a moving subject crosses the horizon.

Move along the diagonal through the frame. Fit the heading with the actual words and inspect the printed shadow at the narrowest counter. For a visible pull, align the direction of the blade and the wet bead. For a hold, keep the ink registration fixed.

## Palette

| Token | Value | Screen | Role |
| --- | --- | --- | --- |
| `--paper` | `#f2e9d6` | none | Cream stock: the border, clouds, snow, sunlit walls, the path, type on the band. Never pure white. |
| `--ink-sky` | `#a8cdd6` | 1 | The light sky; the shade side of snow; reflections. |
| `--ink-haze` | `#f2d39b` | 2 | Warm haze: the sky's lower bands, sun rays, the lit faces of mountains and hills, sunlit roofs. |
| `--ink-far` | `#7f9db3` | 3 | Far ranges and water; shade faces in the distance. |
| `--ink-mid` | `#3e7a6c` | 4 | Hills, forests and meadows: the middle distance. |
| `--ink-accent` | `#df5236` | 5 | The one bright ink: the sun's core, a train, the route, a key number's shadow, the highlighted bar, one red roof or coat. |
| `--ink-near` | `#1d3437` | 6 | The darkest and nearest: framing pines, the band, windows, most type. |

The screens print in this order, light to dark, and each ink covers what is under it. Every depth plane gets its own ink, lighter as it recedes: sky, haze, far, mid, near. Two neighbouring planes never share an ink, and nothing that stands against the sky is printed in the sky's ink.

Other sets are in `INK_SETS` in `kit/silk.js`: `bergsee` (the default, the tokens above), `coast`, `dusk`, `winter`, `desert`, `night`. A film uses one set; change the seven tokens in `kit/theme.css` and nothing else. The re-ink block prints the same screens in a second set.

## The medium, and how the kit makes it

A scene draws separations, not a picture. `press()` gives it a context, `S.g`, whose fill styles are ink names (`'sky'` … `'near'`, or `'paper'`). Drawn back to front, every shape knocks out the screens under it, the way a separator cuts stencils; a WebGL2 shader then prints the six screens onto paper every frame:

- **Ink.** Each screen prints flat and opaque, with a slight mottle, long faint streaks along the pull, edges roughened by the mesh, pinholes that come in rare clumps, and paper fibre where nothing printed.
- **Registration.** Every screen but the darkest sits up to about 2 px off (seeded per scene) and wanders a hair between prints, so paper slivers and dark overlaps show at the edges. `kicks` jolt the screens out of register on an accent (7 px) and they settle within half a second.
- **The print run.** `pulls(time, {at, each, gap})` prints the screens one after another, each revealed behind a ragged squeegee front with a wet bead and a sheen that dries off. Until its pull, every shape of a later screen waits as a paper silhouette: the frame is a print in progress, not a fade-in.
- **The flood.** The exit is one last pull of paper-white ink that clears the sheet: `flood(time, out)`.
- **The re-ink.** `print({reink, reinkInks, bead})` sweeps the same screens into a second ink set behind a diagonal squeegee with a visible blade and a split-fountain bead. Day and night, summer and winter, then and now: the drawing stays, the inks change.
- **Type is ink too.** Text is HTML over the sheet in an ink colour. `.printed` lays it unevenly with rare pinholes (`inkLay()`); `S.typeOn(el, screen)` moves it with its screen's registration and reveals it with that screen's pull; `S.clipBox(el, k)` pulls one label on its own.

## Shapes, line and light

- Flat opaque shapes, no outlines. Lines exist only as things: rails, a mast, road markings, furrows, the rule above the band.
- Gradients are stepped bands (`sky()`, `bands()`): four to seven bands from one ink to the next, thinner toward the horizon. Never a smooth ramp.
- Light comes from one side in each scene, the side the sun is on (`light: 1` from the right, `-1` from the left). Mountains, hills, houses, trees and people get a lit face in the next lighter ink and a shade face in the next darker one. Snow is paper, with its shade side in sky.
- The sun is paper, with rays of haze or rings of haze and paper; at sunset it gets an accent core. Water reflects in stripes (`reflect()`), glints are paper bars.
- Depth is value plus scale: far things lighter and smaller; the nearest plane (pines, a jetty, the band) in the near ink, the darkest thing on the sheet.

## People, places and things

- **People** are small and busy: they walk on twos, wave from a jetty, point, sit on a bench, row (`person()`). Each has a lit side, clothes in the accent or the sky, sometimes a pack, a hat, a stick. A figure stands 5–9 vmin tall. They are original people, never a known character.
- **Places** are layered and fully dressed, like the place block's village: a sky in bands with the sun and clouds, a far range with snow and lit faces, a darker range or forest, a viaduct with a train, a lake with a steamer, a sailing boat and reflections, a village of varied houses and a church scaled down with distance, a near meadow with a path, flowers, people, a bench and a signpost, and pines framing it all. Something moves in every place: a train, a boat, smoke, birds, walkers.
- **Things** are bold and simple: trains, a coach, a steamer, a rowing boat, a viaduct, townhouses with step gables, gables and flat roofs, lamps, signposts, benches, fields in a perspective patchwork (`fields()`), a pass road.
- **Print furniture** belongs to the sheet: the paper border (2–3.6 vmin; the covers get the wider one) and a registration mark in one corner of it.

## Type and labels

- League Gothic (bundled, OFL) for titles, statements, numbers and place names: condensed capitals set tight. League Spartan (bundled, OFL) for kickers in tracked capitals (0.24 em), for labels in sentence case and for sources.
- Sizes: title up to 16 vmin, statements 8.6–14 vmin (the tall format sets them biggest), a number up to 30 vmin, captions 6–10 vmin, labels 3.2–4.8 vmin, kickers 2.6 vmin, sources 2.1 vmin. Everything readable at 1080p.
- Type is the near ink on a light sky and paper or haze on the band; the accent marks the `*word*`. Big lines get a printed shadow in the accent or haze, offset about 0.045 em down and right.
- The band at the foot is printed, not pasted: the near ink across the whole width of the picture with an accent rule on top, the place name or caption on it in paper, the detail in haze.
- Type sits on a calm area: open sky, the band, a board. Never over fields, rays, water or hatching.

## Motion

- Entrances are the print run: six pulls, light to dark, top to bottom (`dirs: [0.1, 1]`), 0.36–0.4 s each and 0.2–0.24 s apart, the whole sheet in about 1.6 s.
- Exits are the flood: a paper-white pull over 0.55 s. No fades of the whole frame, no slides of whole layouts.
- Accents belong to the press: a registration kick when a count lands or the last bar stands; the re-ink when a scene changes its time or state.
- The camera moves on ones and slowly (the place block drifts 0.7 % and pushes 0.4 % of the picture a second), with parallax by depth (`S.camera({depth})`).
- People, boats, birds and smoke act on twos (`twos(time)`, 12 drawings a second); the sun's rays turn slowly, clouds drift.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state carried between frames. The screens' wander and the ink texture step 12 times a second, seeded by that step.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the cover of a series, the title lettered into the sky over a lake, a range and a village, the band below | `kicker`, `title`, `mark`, `out` |
| `blocks/statement.html` | One key sentence lettered into an evening sky over farmland, a low sun in rings, a train crossing | `kicker`, `text`, `out` |
| `blocks/number.html` | One number counting up on the dark board while a coach climbs a pass road beside it | `value`, `decimals`, `prefix`, `suffix`, `unit`, `label`, `source`, `out` |
| `blocks/steps.html` | A route over a valley, four numbered stops reached one after another; the steps in the band | `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Up to eight values as printed slabs on a plain under the peaks, labels reversed out of the band | `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A place, fully dressed: a lake village under the mountains, a drifting camera | `name`, `detail`, `out` |
| `blocks/reink.html` | Signature: the same street printed again in a second ink set, by day and then by night | `caption`, `before`, `after`, `inks`, `at`, `out` |
| `blocks/outro.html` | The back cover: a lake at sunset, a boat coming home, the closing line in the sky, the sign-off in the band | `line`, `sign`, `mark`, `out` |

`out` is the second at which the flood clears the sheet (0 holds to the cut). Set it about 0.6 s before the clip ends. Copy a block into `scenes/` and change it freely: its picture is an example of the medium, not a template to repeat.

## Kit

| File | What it holds |
| --- | --- |
| `kit/silk.js` | The press: `press()` with `S.begin`, `S.camera`, `S.print`, `S.typeOn`, `S.clipBox`, `S.clipFor`, `S.frontPath`; `SCREENS`, `INK_SETS`, `themeInks`; motion `pulls`, `flood`, `kickAt`, `twos`; drawing `fill`, `rect`, `circle`, `ellipse`, `poly`, `blob`, `line`, `bands`, `rings`, `reach`, `rng`; type `inkLay` |
| `kit/motifs.js` | Builders that draw into a press: `sheetFrame`, `border`, `regMark`, `swatches`, `sky`, `sun`, `moon`, `stars`, `cloud`, `birds`, `mountains`, `hills`, `fields`, `forest`, `pine`, `tree`, `poplar`, `water`, `reflect`, `house`, `townhouse`, `church`, `viaduct`, `train`, `bus`, `road`, `boat`, `rowboat`, `steamer`, `jetty`, `puffs`, `lamp`, `bench`, `signpost`, `person`, `route`, `pin`, `slab`, `rim`, `pathOf` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `between`, `ease`, `interpolate`, `splitWords` (keeps punctuation on its word), `fitText`, `count`, `markup` |
| `kit/theme.css` | Paper and ink tokens, League Gothic and League Spartan, `.printed`, `.display`, `.statement`, `.kicker`, `.label`, `.small` |

A new scene: `inkLay()` once at load; in `once()`, `const S = press(canvas, {width, height, seed})`; every frame `const g = S.begin()`, draw back to front with ink names, `S.print({time, pulls: pulls(time), flood: flood(time, props.out)})`, then `S.typeOn()` for each text. Give every scene its own `seed`.

## Don't

- No colour that is not one of the six inks or the paper. No transparency, tints, CSS gradients, blurs or drop shadows.
- No outlines around shapes, no strokes on type.
- No smooth gradient skies; step them.
- No two neighbouring planes in one ink, no wall or roof in the sky's ink.
- No small type over fields, rays, water or hatching.
- No centred monument in an empty sky, no info panel floating over the art like a card on a screen.
- No perfect registration, and none so loose that shapes double: 1–2 px, kicks to about 7 px.
- No real people, logos, brands or railway liveries, no known characters; no copies of real posters.

## Pitfalls

- Masks clip to the element's box: the dots on Ä and Ü in League Spartan capitals were cut off. Kickers keep a line-height of 1.45, labels a little top padding.
- An SVG filter on the type (`filter: url(#mesh)`, meant to roughen its edge by a pixel) made the odd capture repeat the frame before, and it moved the edge by less than a pixel. Type has no CSS filter now; a filter belongs inside a canvas (`ctx.filter`), where the frame waits for it.
- A see-through ink-lay mask let the accent shadow show through cream digits. The type mask is nearly opaque, with rare pinholes only.
- A house printed in the sky's ink vanished against the sky and left its top window floating, by day and again by night. Walls are haze (lighter than the sky in both sets) or far and mid (darker).
- Fields as flat horizontal stripes read as flags. `fields()` draws a patchwork in perspective with furrows.
- Pinholes everywhere read as stars or dust, and drag streaks at full strength looked like brushed wood. Both are rare and faint now.
- `patch` is a reserved word in WebGL2 shaders.
- A WebGL frame was sometimes captured before the GPU had finished it (twice in about a hundred snapshots): the press reads one pixel back after drawing, so the frame is complete before the scene reports it.
- In 9:16, lamps and trees sized by the picture's height grew taller than the houses. Size street furniture in vmin.
- A re-ink bead of 2 px was invisible; `bead` is given in vmin.

## Lineage

Inspired by the Silkscreen Travel Poster style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/silk.js` adapt its MIT code.
