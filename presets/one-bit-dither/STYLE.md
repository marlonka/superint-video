# one-bit-dither: art direction

An explainer printed in two inks with nothing between them. Every picture is a small world built and lit in code (a coast with a lighthouse, a town round a tower, hills with a lattice mast, one object on a plinth under a spot), rendered in grey and then set in dots on a coarse grid: an ordered cross-hatch of dots for what people made, a calm random grain for sky, water and leaves, outlines where the depth breaks. Prints that arrive as received pictures are error-diffused instead, in the open grain of Atkinson or the fine grain of Floyd–Steinberg. Type is set on the same grid and cut sharp. The signature is a picture coming down the wire: a slug types, a start rule is drawn, the picture arrives line by line under a scan head, its first lines pushed sideways until the line is in step, and a counter counts the lines in. For signals and media, the history of technology, night and distance, and how pictures and data travel.

Its neighbours: `ascii-crt` builds pictures from characters glowing on curved glass; here there is no glass, no glow and no character art, only square dots on paper. `halftone-dossier` reproduces photographs as newspaper halftone (round dots growing on a slanted screen) in black, red and ochre on a desk of case files; here the dots are all one size, the screen is square and upright, and there is no third ink. `pixel-rpg` blows up a small coloured game picture with sprites and dialogue windows; here there is no palette, no sprite and no game interface. `pen-plotter`, `engraving` and `scratchboard` make pictures out of lines (pen strokes, burin cuts, scratches through black); here tone is made of dots, and lines appear only as outlines. `oscilloscope` writes with one glowing beam; `silent-film` is a flickering photographic print with grain and scratches; `risograph` overprints translucent coloured inks. One-bit-dither is the only one whose every frame is exactly two flat colours on a visible square grid.

This file is the look contract: palette, medium, shapes, places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame and enlarge it. Every pixel of the grid is either paper or ink, and the grid is coarse enough to see (three frame pixels a dot at 1080p). Greys exist only as the density of dots; a dark area reads as ink with a few paper dots, a light one as paper with a few ink dots. Built surfaces show the regular cross-hatch of the 8 × 8 ordered pattern, sky, water and leaves show an even random grain, and a picture received over the wire shows the wormy grain of error diffusion. Edges of letters are hard and stepped. A frame fails if any pixel is a third colour or a blend, if a line or a letter is smooth or anti-aliased, if a gradient shows bands of grey instead of dots, if the dots of a still picture shimmer from frame to frame, or if a picture looks like a photo run through a filter (a real place, a face, a product) rather than a world drawn for the film.

## Palette

Tokens in `kit/theme.css`; `inks()` (`kit/bits.js`) reads them when the grid is laid on the frame, so a theme change recolours every pixel.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#efeadf` | Every light pixel: a warm, slightly grey paper |
| `--ink` | `#17213a` | Every dark pixel: a blue-black, like the ink of a received print |
| `--font` | Jost | Headlines, statements, figures, names (700; 500 for small lines) |
| `--mono` | Courier Prime | Typed lines: slugs, counters, notes, sources (700; 400 for sources) |

- **Two inks, always.** No accent colour, no tint, no grey. Emphasis is reversal: a marked word is set in paper on an ink bar (or ink on paper over a dark picture), a bar that matters is solid ink among bars in a half-tone screen.
- **Change both inks or neither.** Any pair works as long as they are far apart in lightness (paper above 85 % lightness, ink below 20 %): a cold white on black-brown for an old photo print, black on white for a newspaper. Keep the pair for the whole film.
- **Night and day are the picture's, not the palette's.** A night picture is mostly ink with paper stars and lit windows; a day picture mostly paper with a light grain of ink in the sky.

## The medium, and how the kit makes it

The grid (`Bits` in `kit/bits.js`) is the frame divided by three: 640 × 360 dots at 16:9, 360 × 640 at 9:16, 360 × 360 at 1:1. `u` is one vmin in dots (3.6 dots). Every scene clears it, sets it and lays it on the frame canvas with hard square pixels; nothing between frames is kept.

- **The grey world** (`kit/grey.js`) is a small WebGL2 renderer that marches rays through scenes made of distance functions and lights them with one key light (the sun, the moon or a spot) with real shadows, a soft sky light and a little occlusion. It hands back, for every dot, the tone after an exposure and contrast curve, a threshold, an outline flag and the material.
- **Two kinds of ordered dots.** The threshold is a Bayer 8 × 8 pattern for made things (walls, roofs, the tower, the plinth, the road) and blue noise (a 64 × 64 void-and-cluster map made in code) for sky, water and leaves (`organic()` in each scene). Both are fixed to the frame, so a still picture keeps every dot.
- **Error diffusion for prints.** `Printer.shot()` (`kit/print.js`) can set a picture by Atkinson (three quarters of the error passed on: open, contrasty, the shadows close up to solid ink) or Floyd–Steinberg (serpentine, all of the error: fine grain, more grey). Use it for pictures that are received or printed; keep the ordered dots for the world itself.
- **Outlines** are drawn where the depth jumps or a crease or a change of material runs, on the nearer side: in ink, except where both sides are dark, where they are drawn in paper, like moonlight caught on an edge. They keep small things readable at this size.
- **Tone** is set per picture in its light (`tone`: exposure, gamma, low and high cut). Push darks down and lights up: a picture needs areas of almost solid ink and almost bare paper to read, with the dots in between.

## Shapes, line and light

- **One key light.** Day pictures have a low sun from behind the camera's shoulder for long shadows and lit fronts; night pictures have a moon in or near the frame and lamps that glow (the lantern, windows). The studio has one spot from high left and a dark backdrop.
- **Big shapes first.** A picture must read as three or four masses (sky, land, the subject, its shadow) before the dots. Frame the subject large: a thin mast or a small figure turns into a few stray dots.
- **Outlines are thin and on the nearer side.** One dot wide. Never add a drawn outline around a whole picture; a print gets a hairline frame once it has arrived.
- **No soft light.** No glow drawn on top, no vignette, no bloom. The beam of the lighthouse and the moon's halo are light in the grey world, set in dots like everything else.

## People, places and things

- **The four worlds.** `coast` (an island with a striped lighthouse and the keeper's house, the sea, rocks; the lantern turns its beam at night), `town` (gabled houses on a grid of streets round a tower with a belfry, trees at the edge; windows lit at night), `hills` (fields in strips, tree clumps, a lattice mast with a platform and a dish, a hut, a pale road), `studio` (a plinth under a spot with a sphere, a ring, a vase, a cube or three stacked stones). A prop word picks one (`Leuchtturm`, `Stadt`, `Sender`, `Vase` …).
- **Every place is invented.** No real lighthouse, town, mast or landmark, no real ship, product or logo, no real fax machine or transmitter. The look of a received picture is shown by the layout (slug, start rule, counter), not by drawing a machine's interface.
- **No people in the pictures.** At three pixels a dot a face is a smudge. Tell of people through their places: lit windows, a keeper's house, a road up the hill.
- **Data are examples.** Charts and figures say so in their source line (`Beispieldaten`), and never name a real company, person or event.

## Type

- **Set on the grid.** Letters are drawn at grid size and cut at half their cover, so every edge is a hard step. Never lay HTML text over the frame: the transparent HTML in each scene is only there for editing.
- **Jost 700** for headlines, statements, figures and names, tightly led (1.06–1.12). **Jost 500** for the small lines under step names and bar names. **Courier Prime 700** in capitals for slugs and counters, in sentence case for notes; **400** for sources.
- **Sizes in vmin.** Cover title 9.5–11, statement 7–8.6, figure up to 30, step and place names 4.4–5.6, typed lines 3–4, sources 3. Nothing under 3 vmin: smaller letters fall apart on the grid.
- **The marked word** (`*word*` in a prop) is reversed on a bar. One per block.
- **Type over a picture is cut out of it.** Every line stands on a plate in the other ink (`plate` in `text()`), so no dot of the picture touches a letter: paper letters on an ink plate over a night sky, ink letters on a paper plate over a day sky. Pick the open part of the picture for it (the cover views do).

## Motion

- **Still is the default.** A finished block holds without a dot moving. Everything that moves in a picture moves in steps: the sea and the beam change on eighths of a second and hold between, the camera of `place` swings on eighths too, the cover camera creeps slowly enough that the dots barely slide. Never animate the dots themselves.
- **Things arrive in the medium's own ways:** line by line from the top under a two-line scan head (`arrive`, `world` with `rows`), from coarse blocks to dots in six steps (`resolve`), dot by dot in pattern order (a share filling a square), lines of type scanned in from the top (`lineScan`), typed lines a character at a time.
- **Exits** run a scan head down the frame and leave paper behind it (`out` on every scene, `scanOut`), half a second.
- **Flashes.** Reversing most of the frame from ink to paper is a flash: at most one in a second, never a run of them. The kit's only reversal is the outro stamp's own box, for three frames.
- **Pace.** A block's entrance takes one to two seconds; let it hold at least two seconds after, longer for a print.

## Blocks

| Block | What it shows | Props |
| --- | --- | --- |
| `scenes/title.html` | Cover: a whole-frame picture, the title cut out of its open sky; frame 0 is the full picture | `kicker`, `title`, `note`, `picture`, `out` |
| `blocks/wire.html` | Signature: a print arriving line by line under a scan head with a line counter and a slug, caption typed after | `header`, `caption`, `counter`, `done`, `picture`, `light`, `print`, `scan`, `out` |
| `blocks/statement.html` | One sentence beside a print that comes up from blocks to dots | `text`, `note`, `picture`, `light`, `print`, `out` |
| `blocks/number.html` | A figure counting up; a share (`%`) as a square of dots filling in pattern order with a loupe on one cell, any other figure beside a print | `value`, `unit`, `label`, `note`, `decimals`, `picture`, `light`, `out` |
| `blocks/steps.html` | Up to five steps as small prints joined by a dashed wire, numbers reversed on their corners | `heading`, `items` (`Name: line`), `pictures`, `light`, `print`, `out` |
| `blocks/chart.html` | Horizontal bars in a half-tone screen, the one that matters solid, figures at the ends, a source line | `title`, `labels`, `values`, `unit`, `mark`, `source`, `out` |
| `blocks/place.html` | A whole-frame world, scanned in, then a slow held swing round its subject; a ring and a leader to a plate with its name | `label`, `note`, `picture`, `light`, `swing`, `out` |
| `blocks/outro.html` | The cover picture again, closing words cut out of it, a receipt stamp set at a slant | `title`, `line`, `stamp`, `picture`, `out` |

Every block takes `camX`, `camY`, `camZ` for checking close-ups with `review --camera`.

## Kit

| File | What it holds |
| --- | --- |
| `kit/theme.css` | The two inks and the two faces |
| `kit/kit.js` | Plans kept per props, lists and numbers from props, number formatting, fonts ready, check camera |
| `kit/bits.js` | The grid: marks (`rect`, `frame`, `line`, `pattern`), `world()` for a rendered picture, `dither()` (Bayer, blue noise, Atkinson, Floyd–Steinberg), `coarse()` and `blit()`, type (`fit`, `text` with marks, halos and plates), `present()`, `scanOut`, `scanHead`, `lineScan` |
| `kit/grey.js` | The grey world: the four scenes as distance functions, sky with stars and moon, light and shadow, the outline pass, the blue-noise map, `pictureFor()` and `objectFor()` for prop words |
| `kit/print.js` | Pictures framed and lit for a box (`look`, `LIGHTS`), cover views with room for a title (`COVERS`), `Printer` for prints in any dots, `resolve()` and `arrive()`, `project()` for markers |

## Don't

- Don't use a third colour, a tint, transparency or anti-aliasing anywhere in the frame.
- Don't run a photograph, a logo or a real place through a dither: the worlds are made for the film.
- Don't move dots on their own (no noise that changes every frame, no crawling patterns). Change the picture, then hold.
- Don't draw a computer, fax machine or transmitter interface, window chrome or a system font; the slug, start rule and counter are the whole interface.
- Don't set type smaller than 3 vmin or put letters straight on a dotted picture without a plate.
- Don't flash the frame. One reversal in a second at the most, and keep it small.
- Don't put people or faces in the grey world.

## Pitfalls

- **Grey mush.** A picture with no near-solid ink and no bare paper reads as a grey field. Lower the low cut and push the exposure in its `tone`, or move the light so the subject has a lit side and a shadow side.
- **Thin things vanish.** Anything under two dots wide (a mast, a wire, a railing) needs to be framed closer or drawn thicker in the scene.
- **The screen door.** With the dots fixed to the frame, a fast camera move makes the picture slide under a still pattern. Keep moves slow and held on eighths, or cut instead.
- **Period between words.** A star or a stray dot in the gap between two words reads as punctuation; plates prevent it, so keep `plate` on for type over pictures.
- **Error diffusion and motion.** Atkinson and Floyd–Steinberg change everywhere when one dot of the input changes. Use them only for still prints; a moving picture uses the ordered dots.
- **Number width.** Long figures are fitted to the room beside them; check four- and five-digit values in 1:1.

## Lineage

Inspired by the 1-bit Dither style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
