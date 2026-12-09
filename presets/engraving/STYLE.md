# engraving: art direction

A film printed from engraved copper, like the plates bound into an old book of natural history. Every picture is made of lines that a burin pushed into the metal: each one starts as a hair, swells where the tool went deeper and lifts out to a point, so the width of a line is its tone. Lines follow the form they describe (round a shell, along the barbs of a feather, down a slope), a second set crosses them in the half-shadow and a third in the deepest dark, and where a form turns soft toward the light the lines break into dots. The ink is a warm black on cream wove paper, inside the sunken rectangle the plate pressed into the damp sheet, with a faint film of plate tone; some passages carry a thin wash laid in by a colourist's brush, and one word in each heading is printed in a second, red-brown ink. The plates show specimens drawn from their own geometry: a chambered shell cut through, a single feather, a mushroom, a laurel wreath, a mountain lake, a rosette from a rose engine. Every scene is engraved while we watch, line by line in a sensible order, then coloured, and at the exit a sheet of tissue comes down over the plate. For natural science, history, collections, craft and any calm, exact explainer that should feel like a reference book worth keeping.

This file is the look contract: palette, medium, shapes, people and places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a print pulled from an engraved plate: every tone in the picture is built from separate black lines and dots on bare paper, and you can follow single lines with the eye. Lines change width along their length and end in points; none of them is a ruled stroke of one width. The light comes from the upper left, so the lit side of every form is open paper or a few hairlines and the side turned away is dense, its lines crossed into small lozenges. Washes are pale and transparent, they sit over the lines without hiding them, and they stop a little short of or a little past the contour, as a brush does. The platemark is visible as a quiet sunken rectangle, the paper has fibre and a spot or two of foxing, and the plate tone is a whisper, never a grey veil. Type is cut into the same plate: a high-contrast serif in warm black, the marked word in italic and red-brown, legible across the room at 1080p. A frame fails if any area is a flat fill or a soft gradient, if lines are all one width, if a shadow is a solid black mass with no paper showing, if lines cross in a regular screen that looks like a halftone or a moiré, if a wash is opaque or gaudy, if the paper is white or grey, if there is a drop shadow, a glow, a gradient behind the type or a sans serif anywhere, or if the picture is a recognisable plate from a real book.

## Beside its neighbours

`vintage-collage` also uses old engravings, but as found pictures cut out with scissors and glued on a page among scraps of newsprint, moving on paper fasteners in a whimsical way; here nothing is cut out or glued, there is one sheet and one plate, and the picture is engraved in front of us, line by line. `gilded-illumination` is a painted manuscript on vellum: tempera colours, gold leaf that glints, blackletter written by a scribe; here there is no paint and no gold, only lines in black ink and a little wash, set in a printer's roman. `woodcut` cuts white out of a black block with a knife and prints bold, rough masses; here the lines are fine, black on white, and a tone is made by their width and their crossing. `scratchboard` scratches white out of black. Take `engraving` for specimens, anatomy, instruments, collections, maps of places and the history of science; `vintage-collage` for curiosities told with humour; `gilded-illumination` for medieval and sacred stories.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f3ecdb` | Heavy wove paper, warm cream: the film's background and the sheet |
| `--ink` | `#1d1611` | The copperplate ink, a warm black: every line, dot and letter |
| `--sanguine` | `#8b2b1c` | The second ink, red-brown: the marked word, the inner band of the rosette, a marked column |
| `--madder` | `#d77a68` | Wash: madder rose (a ribbon, a marked column, the dawn) |
| `--gamboge` | `#e8bf5a` | Wash: gamboge yellow (a cap, a glow of evening light) |
| `--verdigris` | `#7fae97` | Wash: verdigris green (water, foliage in shade) |
| `--prussian` | `#7d9cc0` | Wash: thinned Prussian blue (sky, far mountains, berries) |
| `--sepia` | `#a88462` | Wash: sepia (bark, earth, a feather's vane) |
| `--accent` | `var(--sanguine)` | The marked word |
| `--font` | Superint Engraver | Every word |

`INK` and `PIGMENT` in `kit/engraving.js` hold the same colours for the canvas; `PIGMENT` adds rose, vermilion, ochre, sap green, sky and pearl. A wash colour is given as the colour a full wash leaves on white paper and laid with `multiply`, so it never covers a line. Use one or two washes in a plate and leave most of the paper bare; black ink and paper carry the picture.

## The medium, and how the kit makes it

- **The burin.** `kit/burin.js` builds lines as geometry, once per layout. A line is a list of points with a half-width at each point (`mkLine`), drawn as a filled ribbon, so it swells and tapers exactly where its tone says. `runsOf(points, widths)` cuts a path into the runs where the width is above zero and tapers their ends; `widthAt(tone)` turns a tone (0 bare paper, 1 the deepest dark) into a width. Shapes become `Region`s (a raster with a distance field: inside, distance to the edge, gradient). Tone fields in `TONE` light a form from the upper left: `sphere`, `ellipsoid`, `cyl`, `form` (any region blown up like a cushion), `hollow` (a region sunk like a bowl), `lin`, `radial` and combinators. The line makers are `rule` (parallel lines, straight or bent), `flow` (lines along a direction field), `contour` (lines parallel to a shape's edge), `cross` (the second and third passes over the darks), `stipple` (dots, larger and closer where the tone is darker), `outline` (a contour in a few runs, heavier on the side turned from the light) and `stroke` (one tapered line); `clipLines` cuts lines where something stands in front.
- **The plate.** `Plate` keeps the lines in cutting order: `add(name, lines, {ink})` puts them in a group (ink 0 black, 1 red-brown), `cut(name, t0, t1, {order, conc})` gives every line its moment inside the window, in the order given (as added, by x or y, outward from a point, or a function of the line, such as its `k`), and `draw(g, t)` fills the lines cut by t; a line being cut grows from its start, its end as sharp as the tool. Finished lines are cached as paths, so a plate with thousands of lines stays fast.
- **The press.** `intaglio(canvas, {width, height, u})` in `kit/intaglio.js` gives two 2D canvases (`P.ink` for lines, red for black ink and green for the second ink, `P.wash` for the washes) and one WebGL2 pass, `P.render(look)`, that prints them: the paper (fibres, a faint cloud, foxing), the platemark (a sunken rectangle whose bevel catches the light on two sides), the plate tone (the film of ink the wiping left, streaked and heavier near the edges and round the darkest passages), the ink (a fine line prints lighter, a broad one full black with a few specks where the paper's tooth stood up), the washes (darker at the edge where the pigment dried, granulating in the tooth), the tissue guard and the reading glass. The paper is anchored to the sheet, so it moves with the camera.
- **Motifs.** `kit/motifs.js` builds the specimens as groups of lines with their wash shapes: `nautilus` (a chambered shell in section, its lines tagged by growth), `feather` (shaft, barbs and down), `mushroom` (cap in meridians, gills, the cap's shadow crossed on the stem, the stem in dots), `laurel` (two sprays and a ribbon), `landscape` (sky, range, woods, lake, bank and pines in a ruled frame), `rosette` (a guilloché ring), `medallion` (a bevelled oval with a ground of level lines) and `prism` (a stone column with lit and shaded faces); `between` lays lines between two curves.
- **Type.** `setType()` fits a text to a box in rows, `heading()` sets a kicker in spaced capitals with a tapered rule and the headline under it, `engrave(P, T, t)` cuts the letters one after another, each from its left in about a tenth of a second, `cutHeading()` does it for a heading, `ghost()` places the transparent HTML stand-ins for Studio and `typeActor()` gives the actor box. `typeMask()` and `avoid()` keep lines off the type.
- **The print.** Every frame: `print(P, plate, time, {cam, F, out, look, extra})` clears the canvases, draws the plate's lines cut by `time`, calls `extra(P, t)` for type and washes, and prints. `frame(W, H)` gives the format, `u` (1 vmin) and the platemark; `camera(z, focus)` a slow push.

## Shapes, line and light

- Plan every picture as forms lit from the upper left. For each form decide where the light is, where the core of the shadow is and where the reflected light lifts the far rim; then give it a tone field and let the lines follow the form: round a shell, along a feather's barbs, down a mushroom's cap, across a column's front.
- One set of lines describes a form; a second set, at 30–60 degrees to the first, is added only in the half-shadow; a third only in the deepest dark. Never cross the whole picture, and never cross at 90 degrees in a regular screen.
- A line's width is its tone: widths range from a hair (about 0.3 px) to about 1.8 px at 1080p, and the spacing stays even within a form (3–4 px). Lines taper at both ends; where a tone falls below the threshold the line ends in a point or goes on in dots.
- Dots belong where a form is soft or turns toward the light: a stem, a cheek, the edge of a cloud, the last of a shadow. They grow larger and closer where it is darker and never form a regular grid.
- Outlines are cut in a few runs, heavier on the shadow side and thinning where one run takes over from the next. Lit edges may stay open.
- The deepest dark still shows paper between its lines. A shadow cast on the ground is a few horizontal lines, never a dark ellipse.
- Washes come after the lines, are pale (alpha 0.3–0.6) and few, and may miss the contour by a hair. Water, sky and the main specimen may be washed; text never is.

## People, places and things

- Specimens are shown the way a plate shows them: whole, alone on the paper, large, from the side or in section, with room round them. Draw them from their geometry (a spiral, a vane of barbs, a cap on a stem, a wreath on an oval) so the lines can follow the form; invent the specimen, never copy a known plate.
- Places are landscape plates in a ruled frame with a title under them: a sky ruled from the top, a range cut face by face with its snowfields left white, woods, a lake whose lines lie horizontal and mirror the peaks, a near bank. Light comes from the upper left here too.
- Things of a topic become engraved objects: a figure stands in a guilloché rosette; values are stone columns on a ruled ground line; steps are numbered oval medallions joined by a hairline; how the burin makes a tone is shown under a reading glass in the signature block.
- People, if needed, are drawn as a plate would draw them: a small figure in the landscape for scale, or a hand holding an instrument, modelled in lines like everything else. No portrait of a real person, no cartoon, no stick figure.

## Type

- Superint Engraver (bundled, OFL; Playfair Display by Claus Eggers Sørensen, subset and renamed because its licence reserves that name for the unmodified font): Bold (700) for headlines, figures, captions and labels; Italic (400) for the marked word, units, details and the thanks line. Its thick and thin strokes are the burin's own. It follows the film's font when the user picks another one in Studio.
- Every word is engraved into the plate and printed by the press, in warm black; the marked word (`*word*`) is set in the italic and printed in the red-brown ink. Kickers are spaced capitals over a tapered rule.
- Its figures are old-style (3, 4, 5, 7 and 9 descend). They suit the plate; give a number room below.
- Sizes in vmin: titles 8.6–11, the closing line 6.8–9, statements 6.4–8, headings of chart, steps and signature 4.6–6.4, place names 5–6.8, figures 15–23, step texts and labels 2.4–4.4, kickers 2.2–2.5, nothing under 2.
- Keep the platemark clear: type stays inside it by at least 4 vmin, and no line of a picture runs under a letter.

## Motion

- The plate is engraved while we watch. A group of lines has a window in which every line is cut in order, growing from its start; outlines come first, then the lines that model the form, then the crossing, then the dots. Order follows sense: a shell's chambers from the smallest at the pole out to the living chamber, a feather's barbs from the quill to the tip, a wreath from the knot up both sprays, a landscape from the sky down to the bank, a column from its foot up.
- Type is cut letter by letter, about 22–34 letters a second, the kicker first, the headline from about 0.4 s.
- The colourist follows: washes spread from the brush's first touch with a wet front, after the lines they sit over, in 0.6–1.2 s.
- The camera pushes in by 1–2 % over a scene about the frame's centre, so the platemark stays in view. No pans, shakes or cuts inside a scene. The reading glass of the signature block is lifted from place to place in an arc.
- With `out`, a sheet of tissue comes down from the top over the plate in the 0.9 s before it, with a soft torn edge, and everything under it goes pale.
- Paper grain and ink specks are fixed to the sheet; nothing flickers. Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening plate: a chambered shell cut through its middle, engraved chamber by chamber in the order it grew, the chambers crossed in their darks and washed in pale nacre; the title engraved beside it | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence beside a single flight feather laid across the plate: the shaft, then the barbs one after another, barred and swelling toward the shaft, the down at its foot, a rufous wash | `kicker`, `text`, `out` |
| `blocks/number.html` | A figure inside a guilloché rosette as a rose engine cuts it: rules and beads, the outer rope in black, the inner lobes in red-brown; the unit in italic, a line of meaning beside it | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Three or four steps as numbered oval medallions with bevelled frames and grounds of level lines, joined by a hairline with a lozenge; the step texts engraved under them | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Values as stone columns on a ruled ground line: fronts in upright lines, shaded sides crossed, the marked column crossed and washed red-brown; values over them, labels under them | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place as a landscape plate in a ruled frame: sky, a range with snowfields, woods, a lake that mirrors the peaks, a bank with pines, washed sky first; the name and a detail in italic under it | `kicker`, `name`, `detail`, `out` |
| `blocks/loupe.html` | Signature, "under the glass": a mushroom is engraved, then a reading glass in a brass rim is laid on the print and moved to three places, each showing a way to make a tone (lines that swell and taper, the cross hatch, the dots) three times larger and still sharp; each place gets its label as the glass arrives | `kicker`, `title`, `stage1`–`stage3`, `out` |
| `blocks/outro.html` | The end: a laurel wreath tied with a ribbon, engraved from the knot up both sprays, berries stippled in the axils, the ribbon and leaves washed; the closing line in the middle and the thanks in italic | `kicker`, `line`, `sign`, `out` |

Most blocks are fully engraved by 2.5–3.5 s and coloured by 4 s; the medallions of the steps follow 0.65 s apart and are done by 3–3.6 s; the signature's glass reaches its last place at 7.5 s and its label is cut by about 8.3 s. Give a block 6–7 s (the signature 9–10 s). Set `out` to the moment the tissue should cover the plate, the clip's end or a little before it; with `out` 0 the plate holds to the cut. Copy a block into `scenes/` and change it freely: build the specimen once in `once()`, give each group a window with `cut`, and draw the frame with `print`.

## Kit

| File | What it holds |
| --- | --- |
| `kit/burin.js` | Lines as geometry: `Region`, `TONE`, `FIELD`, `rule`, `flow`, `contour`, `cross`, `stipple`, `outline`, `stroke`, `clipLines`, `runsOf`, `widthAt`, `mkLine`, `mkDot`, `Plate` (`add`, `cut`, `at`, `draw`), curves (`spline`, `ellipsePts`, `resample`, `bbox`) and seeded noise (`rng`, `vn`) |
| `kit/intaglio.js` | `intaglio()`: the press, one WebGL2 pass for paper, platemark, plate tone, ink, washes, tissue guard and reading glass |
| `kit/engraving.js` | `INK`, `PIGMENT`, easings `E` and `ramp`, `frame`, `camera`, `toScreen`, type (`setType`, `moveType`, `heading`, `cutHeading`, `engrave`, `ghost`, `typeActor`, `typeMask`, `avoid`, `FACE`), `wash`, `wobble`, `print`, `memo`, `fmt` |
| `kit/motifs.js` | Specimens: `nautilus`, `feather`, `mushroom`, `laurel`, `landscape`, `rosette`, `medallion`, `prism`, and `between`, `curveOf`, `toN`, `tag` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup` and the shared motion helpers |
| `kit/theme.css` | Tokens, Superint Engraver, `.canvas`, `.ghost` stand-ins |
| `kit/fonts/` | Superint Engraver Bold and Italic (latin and latin-ext) and its OFL |

A new scene: `const layout = once(({ width: W, height: H }) => { const F = frame(W, H); const P = intaglio(canvas, { width: W, height: H, u: F.u }); const PL = new Plate(); /* add groups with the line makers or a motif */ PL.cut('group', 0.2, 1.8, { order: 'y' }); return { F, P, PL }; })`; every frame `print(P, PL, time, { cam, F, out: props.out, extra: (P, t) => { wash(…); cutHeading(P, Hd, t); } })` with the heading from a memoised `heading(…)`, then `ghost()` the stand-ins and return `{ actors }`.

## Don't

- No flat fills, soft gradients, airbrush or blur in the picture: every tone is lines or dots with paper between them.
- No lines of one width, no lines that end bluntly in the open, no regular crossing at right angles all over (it reads as a screen or a moiré).
- No solid black masses: the darkest passage still shows paper.
- No bright or opaque colour: washes are pale and few, and the second ink is for one word or one marked thing.
- No white or grey paper, no drop shadows, no glows, no boxes or gradients behind type, no sans serif, no outlined or bevelled lettering.
- No camera moves beyond a slow push, no shaking or bouncing, no flicker of the paper.
- No recreation of a known plate or a known engraver's subject: no famous rhinoceros, no plates from known herbals, bird books or atlases, no known anatomical figure, no banknote or stamp design. The specimens here are drawn from their geometry and invented. No real brand, logo, character or building.

## Pitfalls

- The platemark was first so deep and dark it framed the picture like a passe-partout. It is a quiet relief now: a bevel catching the light on two sides, a faint shadow on the others.
- A push about a corner of the frame slid the platemark out of the picture. The camera pushes 1–2 % about the frame's centre and the platemark sits 4.4 vmin in.
- Meridian lines spaced evenly by angle crowded at the sides of a dome into solid black. They are spaced evenly across the form as it is seen, and every other one stops short where they converge.
- The first shell grew a horn at its aperture and its chambers were shaded like bumps. It is built from its whorls now, and the chambers are shaded as hollows (`TONE.hollow`), dark under the rim toward the light.
- Lines that converge, at the tip of a leaf or the crown of a cap, run together into a black blob unless they stop. They end where the room between them falls below about half their spacing.
- Barbs that crossed each other made a moiré in the feather, and a wash over its whole outline turned it into a leaf. Barbs are laid side by side and lean away from the splits in the vane, and the wash runs from the shaft to the barbs' tips.
- Every ring of the rosette started at the same angle and the seams lined up into a row of dashes. Each wave starts at a different angle.
- Cast shadows beside the chart's columns floated off the ground line. Columns stand on the ruled line with no cast shadow.
- Mountains drawn as triangles with vertical shading looked like curtains. A range is cut face by face along its slopes, with arêtes, snowfields left white and the range behind hidden where the nearer one stands.
- Pines at the edge of a landscape stood outside the ruled frame in the tall format. Every group is clipped to the frame.
- Washes laid over a whole shape covered lines in front of it (berries showed through the leaves). A wash only goes where its thing is seen.
- A numeral and its unit collided because the face's figures descend. The unit sits under the figure with a gap of about a third of its size.
- The italic exists only in 400; a bold italic was synthesised and looked smeared. Italic runs are set at 400.
- The reading glass ran off the plate in the square format. Its places are clamped inside the platemark.

## Lineage

Inspired by the Engraving style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
