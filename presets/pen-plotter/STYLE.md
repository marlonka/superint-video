# pen-plotter: art direction

A film drawn by a machine while the viewer watches. A flatbed pen plotter of our own build stands under one big studio lamp: a powder-coated bed, two aluminium rails with steel rods along its near and far edge, a gantry beam riding left and right on them, and on the beam a black carriage that holds one pen in two clamp rings and lifts it a few millimetres between lines. A cream sheet is taped to the bed at its four corners, with a pale blue frame and millimetre ticks already printed on it. To the left of the sheet a low station holds the other pens upright, each with a coloured band and cap. Everything on screen is put on that sheet by the pen, line by line, in the order a plotter would do it. Titles are written in bold letters made of nested outlines, like contour lines round each letter. Sentences are written in a single-stroke technical alphabet. Countries come from Natural Earth outlines, hatched in blue, with a graticule, a scale bar and a north arrow. An invented mountain is surveyed in sepia contour lines and cut in a profile. Bar charts are drawn as outlines and filled with hatching. The figure that matters is drawn in red. Each block opens close at the nib, the camera riding along as it draws, then pulls back until the whole sheet can be read while the carriage drives off to park. For maps, terrain, measurements, surveys, data drawn line by line and generative drawings: anything that gains from being made in front of you.

This file is the look contract: palette, medium, light, lettering and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a real plotter at work on a real sheet. Every mark is a pen line of one width: outlines, hatching, dashes and dots, never a solid fill, a gradient or a soft edge. Ink is darker where lines cross, a little thinner where the paper's tooth breaks it, and every line has its round start where the pen came down. A sheet carries at most three pen colours besides the printed frame, and red is kept for the one thing that matters. The pen in the clamp is the pen whose colour is being drawn; the others stand in the station. The camera sees the machine as an object in a room: it has a soft shadow, steel that mirrors the lamp, and a near edge that goes out of focus. A frame fails if there is text from a font on screen, a filled shape, a glow, a screen-like flatness without paper, a desktop plotter someone would recognise (an arm reaching over the sheet from one side, a logo, a product's colours), a map provider's look, or a real company in the data.

## Beside its neighbours

`blueprint` is an engineering drawing kept white on Prussian blue and handled for years; here the drawing is being made now, in ink on cream paper, and the machine making it is in the picture. `engraving` cuts lines that swell and taper with the burin; a plotter's line keeps one width from start to end, and tone comes only from spacing. `whiteboard` and `tablet-sketch` are drawn by a hand that is never seen; here every line has a mechanical order, straight travels with the pen lifted and pen swaps at the station. `flow-field` prints solved streamlines as a finished atlas plate; here the drawing grows on screen, one pen at a time. `satellite-briefing` shares the graticule, the scale bar and the north arrow but marks up pictures from orbit; `map-explainer` films the earth as a lit model. Take `pen-plotter` when the drawing itself is the story: a survey, a measurement, a map being made.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f4f1ea` | The sheet; the film's background and the colour every exit fades to |
| `--bed` | `#3a3d42` | The machine's powder-coated bed round the sheet |
| `--ink` | `#1d2025` | The black pens: fine 0.3 mm (`#25282e`), black 0.6 mm, bold 1.5 mm (`#1f2227`) |
| `--accent` | `#df442b` | The red pen, 0.75 mm: the marked word, the figure that matters, the place, the summit |
| `--blue` | `#2552a6` | The blue pen, 0.5 mm: water, graticules, country hatching, a second series |
| `--sepia` | `#8e5a2f` | The sepia pen, 0.35 mm: terrain, contour lines, the ground under a profile |
| `--print` | `#8ba7c3` | The frame, the millimetre ticks and the crop marks printed on the sheet before the machine starts |
| `--font` | JetBrains Mono | Only the transparent edit targets; nothing on screen is set in a font |

The machine is grey brushed aluminium (rails, beam), black anodised aluminium (end blocks, carriage, clamp, station), steel (rods, screws, nibs) and black rubber; the tape is `#d9cca6`. The pens have a dark grey body with a band and cap in their ink's colour, so the colour in the clamp tells which pen is drawing.

## The medium, and how the kit makes it

- **The renderer.** `kit/engine.js` and `kit/shaders.js` are this preset's own WebGL2 renderer, grown from data-sculpture's: meshes with eased edges in one softbox's light, a shadow that is sharp where a thing touches the bed and opens up further away, room light taken away under things that stand close above, a 4x multisampled half-float frame, a focus blur, a little bloom and a warm grade. The paper is a material of its own: a faint cloud and a fine tooth that fade out where they would be smaller than a pixel.
- **The ink.** `kit/plot.js`. A stroke is one pen-down line in millimetres on the sheet. A `Job` is everything the machine does in a scene: phases, each with one pen, a start time, a duration and a list of strokes. Between phases with different pens the carriage drives to the station, sets its pen down and picks up the next; travels are straight with the pen lifted; drawing time follows the length of the line, and a phase can start slowly and speed up (`slow`). At the end the carriage parks beside the sheet (in 9:16 and 1:1 past its far right corner, where it covers nothing). `drawInk` paints every stroke finished by `t`, and the one under way up to the nib, into a canvas the size of the frame through the camera, so a 0.3 mm line stays sharp in the close shot and in the wide one; the paper shader lays it on with the tooth. `job.at(t)` and `drawInk` are pure functions of `t`.
- **The geometry.** Also in `plot.js`: contour lines of a field (marching squares), hatching of outlines at any angle and spacing (even-odd, so holes stay clear), softening and simplifying, dashes, circles, rectangles, arrows, clipping to a rectangle, and an order that keeps the travels short.
- **The lettering.** `kit/letters.js` is our own single-stroke alphabet (Latin with accents, æ, œ, ø, ł, ß, figures, punctuation, quotes, € and degrees); `layout` sets a text into balanced lines at a cap height in millimetres, `strokes` turns it into pen strokes, `outlined` draws display letters as nested outlines with the stroke in their middle.
- **The terrain.** `kit/terrain.js`: `land` invents a mountain landscape for a rectangle of the sheet from the seed (warped massifs with ridged detail, so no real place is drawn wrong), `contours` draws it the way a survey does, a line every `step` metres and every fifth one heavier, cut exactly at the rectangles where type must stay clear.
- **The machine and the camera.** `kit/plotter.js` builds the plotter for a frame shape (sheet 460 x 290 mm wide, 290 x 460 tall, 360 x 360 square; printed frame 14 mm in, drawing area 26 mm in), poses it from the job and renders. Cameras are `{at, dist, el, az, fov, shift}`: `fit` frames a rectangle of the sheet, `close` looks at a point, `mixCam` blends two with the distance on a log scale, `follow` gives the nib's smoothed position. `kit/stage.js` is what every block does round its drawing: it builds the job once per format and props, films it close then wide, sets the focus, fades out at `out`, places the edit targets over the written words and reports the block's main box as its actor.

## Light, paper and lens

One large softbox stands above and to the left of the camera, warm white, with a dim cool light from the room. The machine casts a soft shadow across the sheet that moves with the gantry; under the carriage it is darker and sharper. The paper is warm cream with a faint cloud, never pure white; the bed is a cool dark grey so the sheet stands out. The close shot looks at the nib from about 22 cm and 36 degrees up, focused on the tip, with the far paper falling out of focus; the reading shot looks down at 58 to 62 degrees with a slight blur only at the edges. A faint vignette, no bloom on the paper, no lens flares.

## What the machine draws

- **Maps.** Country outlines from the kit's Natural Earth data (1:50m), projected with the cosine of the middle latitude, framed with degree ticks and labels, a dashed graticule in blue, the country hatched in blue, its neighbours in a thin black line, its name in spaced capitals, a scale bar in kilometres and a north arrow. In wide frames a locator beside the map shows the country among its neighbours with the main map's frame in red. Nothing else: no roads, no tiles, no pictures.
- **Terrain.** Invented, and said so in the note. Contour lines every `step` metres (50 by default), every fifth one heavier, the summit's name in a clear gap; a section line A-B through the summit in red dashes, and the section beside it with heights, its ground hatched in sepia.
- **Data.** Bars as outlines with diagonal hatching in the fine pen, the bar that matters cross-hatched in red with its value in red; dashed grid lines; values and labels in the plotter's letters. A figure is written large in outlined red letters over a scale with ticks and a hatched band up to the value. Steps are boxes with hatched offset shadows and arrows between them, numbered in outlined red.
- **Generative.** A harmonograph (one unbroken line of decaying pendulums) in blue for the ending; any line that a pen can follow is fair, as long as it is drawn, not filled.
- Figures in the data come from public statistics with a source, or are marked as example data. No real company, product or brand anywhere on the sheet or the machine.

## Lettering

All words are written by the plotter: there is no type on screen. Headings are the bold pen (1.5 mm) in the single-stroke alphabet, kickers a short rule and the black pen, notes and sources the fine or black pen at 4.5 to 5.5 mm cap height. The title and the large figures are outlined: three or four nested outlines round each letter in the black or red pen, which reads as weight from afar and as drawing up close. A word marked `*like this*` is written in red and underlined twice. Headings break into balanced lines and never leave one word alone. Sizes are in millimetres on the sheet, chosen per format: a heading is 12 to 14 mm, a statement 22 to 25 mm, labels 4.4 to 7 mm, and a long label shrinks to fit its slot rather than run into the next. Texts in a script the alphabet does not have (Greek, Cyrillic, CJK) show small boxes: keep this style to languages in Latin letters.

## Motion

The machine moves the way a plotter does: lifts, travels straight, sets down, draws at a steady pace along the line, lifts again; it never draws two lines at once. Each block runs in three phases with three pens, for example the drawing, then its labels, then the red accent, with a pen swap at the station between them, and ends by parking. The camera begins close at the nib and follows it smoothly, turning slowly round it, then between about 0.8 and 3.2 s pulls back to the reading shot and drifts very slowly after that. The outro pulls back further, to the whole machine. `pace` speeds a block up or slows it down (2 is twice as fast); `out` fades to the paper. No cuts inside a block, no camera shake, no speed-ups that make the pen jump.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a survey of an invented landscape already on the sheet in sepia; the plotter writes the title over it in outlined letters, the marked word in red | `title`, `kicker`, `caption`, `seed`, `out` |
| `blocks/statement.html` | One sentence in the bold pen, the marked words in red and underlined, a kicker and a note | `text`, `kicker`, `note`, `pace`, `out` |
| `blocks/number.html` | A figure in outlined red, its unit and what it measures, on a scale from zero with a hatched band to the value and a pointer | `value`, `decimals`, `unit`, `label`, `kicker`, `max`, `pace`, `out` |
| `blocks/chart.html` | Up to eight bars: outlines, hatching, dashed grid, values; one cross-hatched in red | `title`, `kicker`, `data`, `unit`, `highlight`, `note`, `pace`, `out` |
| `blocks/steps.html` | Up to five steps as boxes with hatched shadows and arrows, numbered in red; a row in 16:9, a column otherwise | `title`, `kicker`, `steps`, `pace`, `out` |
| `blocks/place.html` | A country as a surveyor's map: graticule, hatching, neighbours, degrees, scale bar, north arrow, a place ringed in red, a locator in 16:9 | `title`, `kicker`, `country`, `marker`, `at`, `note`, `pace`, `out` |
| `blocks/terrain.html` | Signature: an invented mountain surveyed in contour lines, the summit named, a section A-B and its profile | `title`, `kicker`, `peak`, `height`, `step`, `seed`, `note`, `pace`, `out` |
| `blocks/outro.html` | The end: a harmonograph in one blue line, the closing words in the bold pen with the marked word in red, a credit; the camera pulls back to the whole machine | `text`, `credit`, `seed`, `pace`, `out` |

Give a block 8 to 10 s at `pace` 1 (the drawing is done by about 7.5 s, the parking by 9), the title 6 s and the outro 12. Chart data is `label value; label value` with German or English numbers; steps are `Name: what happens | Name: …`; a place is a country's German or English name, the marker its place name and `at` its "lon lat". To make a scene of your own, copy a block into `scenes/` and change its build function: it returns the job, the texts with their boxes and strokes, the actor and, if it wants, its own pull-back times, reading rectangle or camera.

## Kit

| File | What it holds |
| --- | --- |
| `kit/stage.js` | `stage(canvas, build)`: the job built once per format and props, the close shot, the pull-back, focus, fade, edit targets and actor |
| `kit/plotter.js` | `makePlotter` (the machine, `render`, `fit`, `close`, `box`, `project`, `printed`, `readRect`, `geo`, `S`), `sheetFor`, `camOf`, `mixCam`, `follow`, `PAPER` |
| `kit/plot.js` | `PENS`, `RACK`, `stroke`, `Job`, `drawInk`, `isolines`, `soften`, `simplify`, `hatch`, `order`, `orderStrokes`, `clipTo`, `rect`, `circle`, `dashed`, `arrow` |
| `kit/letters.js` | The single-stroke alphabet: `glyph`, `measure`, `layout`, `strokes`, `textStrokes`, `glyphs`, `boxes`, `outlined`, `words`, `parse`, `TRACK` |
| `kit/terrain.js` | `land`, `contours`, `clipOut` |
| `kit/land.js`, `kit/atlas.js` | Country outlines (Natural Earth 1:50m by way of world-atlas, ISC; licence in the head of `atlas.js`) and their decoder: `countries`, `find`, `nameOf`, `mainBox` |
| `kit/engine.js`, `kit/shaders.js` | The renderer (`Engine`, `STRIDE`) and its materials: paper with ink, brushed and anodised aluminium, steel, plastic, rubber, powder coat, tape |
| `kit/forms.js`, `kit/m.js` | Meshes with eased edges and turned shapes (`Geo`, `box`, `lathe`); vectors, matrices, noise, colour |
| `kit/kit.js` | `bySize`, `between`, `ease`, `clamp01`, `ghost`, `actor`, `fmt` (German number format) |
| `kit/theme.css` | Tokens, the canvas, the transparent edit targets |

## Don't

- No solid fills, gradients, glows or drop shadows in the drawing: areas are hatched, tone is spacing.
- No text from a font on screen; every word is written by the machine in its own letters.
- No more than three pen colours on a sheet besides the printed frame; red only for what matters.
- No desktop plotter someone would recognise: no arm reaching over the sheet from one side, no product colours, no logo or name on the machine.
- No map tiles, satellite pictures, roads or the look of a web map; outlines only from the kit's Natural Earth data. No invented coastlines passed off as real: invented terrain says so.
- No real company or brand in the data; no flags.
- No cuts, whip pans or shake inside a block, and no pen that jumps: the machine's motion is the rhythm.

## Pitfalls

- The outlined letters first showed only their middle stroke: simplifying a closed ring measured the distance to a chord of zero length and threw the ring away. Closed rings now measure from their start point.
- The contour lines ran through the summit's name. They were cut only where a point fell inside the clear rectangle, so a long segment crossed it; they are now cut exactly at the edge of the clearing, which can have round ends, and the summit's height has its own line under the name.
- The thin space in "33 %" was drawn as a box. Every space (word, no-break, thin, narrow no-break, figure) is now a glyph without strokes, and lines break only at ordinary spaces.
- The first light made heavy black shadows under the gantry; the softbox is larger, the room light stronger and the key warmer.
- In 9:16 and 1:1 the parked carriage stood over the sheet's right edge and hid the unit of a figure. In those shapes it now parks past the far right corner.
- Headings left one word alone on a line, and balancing by the narrowest width made it worse; lines are now set by least squared slack at the same number of lines.
- The steps boxes had a fixed height and were half empty; they now fit what they hold and the group sits a little above the middle of the room.
- The terrain first came out as concentric rings; it is now warped massifs with ridged detail. The title's survey first stopped in hard rectangles round the words; each word now has a clearing with round ends, and the lines flow round it.
- Points behind the close camera made the ink's line-width estimate fail; it now falls back to a neutral width.

## Lineage

Inspired by the Pen Plotter style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
