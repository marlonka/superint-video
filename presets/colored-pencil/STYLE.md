# colored-pencil: art direction

An explainer drawn as the plates of a natural-history book, in coloured pencil on white paper with a tooth. Every picture is a careful drawing of real living things: a strip of meadow with the ground cut open under it, a leaf with every vein, a sunflower's seeds counted into their spirals, a bean opening in the soil. Each tone is built from strokes: a light coat of hatching that only catches the tops of the paper's grain, a second across it, a third pressed harder in the shadows until the pencil burnishes solid, the strokes turning with the form (along a leaf's veins, down a root, round a stone). Names are written beside the drawing on fine leaders in a small, careful hand, the Latin name where a plate would give it. For nature and biology, ecology and farming, the body, and every process that hides: what goes on under the soil, inside a seed, in a leaf in the sun.

It is not `crayon`, where soft wax in bright colours makes a child's picture book with bold, simple shapes; here the pencil is hard and sharp, the colours are mixed on the paper from many fine layers, and the drawing is as exact as a specimen. It is not `engraving`, which prints black lines cut in copper and makes its tone from the width and crossing of lines; here there is colour, and tone comes from pressure and from coats laid one over another on the tooth. It is not `chalkboard` (a lesson in chalk on a dark board, written for a class) nor `watercolor` (transparent washes laid with a brush, light from the paper through wet paint): here there is no wash at all, every area of colour shows its strokes. And it is not `urban-sketch`, a quick pen-and-wash page drawn on the spot in perspective; this is a slow plate drawn at a desk, the subject seen from the side and cut open.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a plate from a natural-history book drawn in coloured pencil: white paper with its grain showing through every light tone; every coloured area made of visible strokes, laid in two or three directions, light coats first and darker ones over them, burnished solid only in the deepest darks; forms modelled by one light from the upper left, the edges facing it left open; the subject drawn the way a scientific illustrator would show it (in section, from the side, at the scale that shows its parts) and true to its species; labels in the small hand on fine leaders that end in a ring on the thing they name. A frame fails if anything is a flat fill, a gradient or an airbrushed glow, if an outline is black and even like a cartoon, if colour fills its outline exactly without the paper showing, if the hatching runs one way everywhere regardless of the form, if a plant or animal is wrong for its name, if the colour is loud across the whole page, or if a word is set in a typeface instead of written.

## Palette

Tokens in `kit/theme.css` (for HTML); the pencils themselves are `PENCILS` in `kit/pencil.js`, each an absorbance per unit of pressure in red, green and blue. Pencils laid over each other mix by absorbance, the way layered pencil does on paper: ochre over leaf green gives an olive, umber over ultramarine a slate.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#f7f2e7` | White drawing paper, a little warm, with a fine tooth |
| `--ink` | `#3b2f2a` | The dark pencil every word is written with (`ink`) |
| `--graphite` | `#6d6a68` | Leaders, scales, dotted guide lines, small notes |
| `--vermilion` | `#d5482c` | The accent: an underlined word, the ring round what matters, a highlighted value |
| `--ochre`, `--umber` | `#c98f3c`, `#7a5232` | Soil, roots, wood, seeds, the hatching of a big figure |
| `--moss`, `--leaf` | `#6a8a3a`, `#3f7a43` | Leaves, grass, stalks, meadows |
| `--sky`, `--violet` | `#6ea3c9`, `#7b5c9a` | Sky, water, far hills, the cool side of a shadow |

- **Twenty-two pencils, many mixes.** `PENCILS` holds graphite, sepia, umber, sienna, ochre, lemon, orange, vermilion, crimson, rose, violet, ultramarine, sky, teal, leaf, sap, lime, moss, olive, pine, slate and ink; `mix()` blends them for one stroke. A colour is mostly made by layering two or three pencils, not by picking one.
- **One accent.** Vermilion marks the word that matters, the ring and the one value or plant to look at. A poppy or a ladybird is red because it is; keep the accent away from them.
- **Quiet ground.** Most of the page is paper. Colour sits on the subject and fades out at the edges of a cut or a vignette; nothing is coloured to the border.

## The medium, and how the kit makes it

- **Two layers, one paper pass** (`kit/pencil.js`): every stroke is drawn twice, additively on black: once as the colour it leaves (`col`, absorbance times pressure) and once as how hard it pressed (`prs`). One WebGL2 pass lays the plate on the paper: the tooth is a fine noise; a stroke's pigment sits on the peaks first and only reaches into the valleys where the summed pressure is high, so one light coat is a sparkle of colour on white and a pressed one goes solid. Light passes through the pigment (`paper × exp(−absorbance)`), so coats darken and mix as real ones do.
- **Strokes** (`line`, `draw`): a polyline with a pencil, a pressure (0.3 a whisper, 1 firm, 2 hard) and a width, easing on and off at its ends; `draw` draws it up to a length, so drawings grow stroke by stroke.
- **Shading** (`hatch`, `flow`, `outline`, `roundTone`, `strands`): `hatch` fills a polygon with parallel strokes at an angle, broken into runs, with a `tone` function for pressure and a `keep` test for reserves; `flow` lays strokes along a direction field (a leaf's veins, a root's length); `outline` draws a contour in short strokes, lighter on the lit side and open where the light hits; `roundTone` shades a round form from the light.
- **Reserves** (`mask`, `erase`): what must stay paper (a vein, a root's pale body in the soil, a highlight on a stone) is drawn into a mask first and the hatching keeps out of it. `erase` takes the pencil back off inside a shape after the fact, for a small thing that moves over a coloured ground.
- **Time** (`timeline`, `plate`): a drawing is a list of items (one coat, one outline, one leader), each a list of strokes; `timeline` gives groups of items their seconds and `plate` shares each item's time among its strokes by length. Pencil adds up the same in any order, so `plate` bakes what is finished and draws only the strokes in progress.
- **Subjects** (`kit/nature.js`): the ground in section (`ground`, `horizons`, `turf`, `stonesIn`, `stone`, `burrow`, `worm`, `grub`), roots (`rootSystem`, `reserveRoots`, `drawRoots`), plants and their parts, a landscape, the draughtsman's pencils.

## Shapes, line and light

- Light comes from the upper left (`LIGHT`). The first coat runs at about −60° (`angle: -1.05`), a second crosses it at about −25°, a third goes only into the shadow side. On a curved form the strokes follow it (`flow`), and a round thing is darker away from the light (`roundTone`).
- Outlines are sepia or a darker shade of the thing's own colour, in short strokes, thinner and broken on the lit side; never black, never one even line round everything.
- Edges are made by the hatching stopping, not by a line: a stone is its coats and a darker rim on the shadow side, a cloud is the paper the sky's strokes leave out.
- Detail goes where the eye goes: the subject has its veins, hairs, teeth and seeds; things behind it get fewer coats and lighter pressure; a cut through the ground fades out at its sides and its foot.

## People, places and things

- **Things are the cast.** Plants (`leafShape` in ovate, lance, runcinate and cordate shapes with `leaf` to colour them, `stalk`, `slimLeaves`, `grass`, `clover` and lucerne (`clover` with `alfalfa`), `cornflower`, `dandelionFlower`, `dandelionClock` with `seedAloft`, `poppyFlower`, `poppyBud`, `sunflower`), seeds (`bean`, `seedling` at any stage of germination), small animals (`worm`, `grub`, `ladybird`), the soil and its stones. Draw each species as it is and label it with its name; never a made-up plant under a real name.
- **Places** are drawn as a vignette (`landscape`): sky with clouds kept white, hills bluer and paler the farther they are, a wood, fields in perspective, a river, trees, a ring on the place. Or as a cut through the ground (`ground` with `horizons`).
- **People.** The kit draws none. When a film needs one, draw a figure the way a natural-history plate shows a person for scale: small, from the side, in a sepia outline with two light coats, no likeness. Never a portrait, never a real person.
- **The draughtsman's things** (outro): coloured pencils laid on the page (`pencil`, no maker's name on them), curls of shaving (`shaving`), the colours tried out in swatches.
- No brand, logo or label from a real book, seed packet or field guide.

## Type

Kalam (OFL, shipped in `kit/fonts/`, latin and latin-ext, weights 300 and 700): a careful, upright hand that reads like notes on a plate. Everything is written with it, in pencil, from left to right. Sizes in vmin (`u` in the kit, a hundredth of the short side):

| Role | Size (vmin) | Notes |
| --- | --- | --- |
| Title | 6.4 to 9, fitted | Weight 700, up to three lines, the kicker over it |
| Statement, place name | 5.4 to 9, fitted | Weight 700, up to five lines |
| Number | 19 to 25, fitted to its room | Lettered in outline, then hatched in ochre and sienna |
| Caption | 5.2 to 6.6 | Weight 700 |
| Label, step name | 2.6 to 3.3 | Weight 300 in sepia, on a leader or under a panel |
| Kicker, source, note | 2.5 to 2.9 | Weight 300 in sepia or graphite |

- A word between asterisks in a prop (`*Wiese*`) is written in vermilion with one quick stroke under it.
- Numbers in the film's locale (German by default: "1.500", "0,4 m"), real umlauts and ß.
- Words stand on paper, never across the drawing; a label that would leave the frame moves in (the title measures its Latin names, the chart turns a value to the other side of its root).
- Every text prop also stands in transparent HTML over its written words (`proxy()`), so Studio can find and retype it.

## Motion

- **Drawing order**: the way an illustrator works a plate: outline, then the structure that must stay light (veins, roots, a burrow), then coats from light to dark, the darkest last; in a cut, the turf and plants first, then roots, stones and creatures, then the soil hatched in round them layer by layer.
- **The title is finished at frame 0** (its plate is drawn before the clip starts); life goes on over it: seeds drift off the dandelion clock, the worm moves in its burrow.
- **Writing** runs left to right at about 0.04 s a letter; a big figure is outlined in about a second, then hatched in.
- **Life**: a ladybird walks up a leaf, roots grow down to their values, seeds are set one by one, birds cross the valley. The page itself never moves: no pan, no zoom, no turning camera.
- **Exits** (`out` on every block): the pencil fades back into the tooth (0.8 to 0.9 s), the strokes thinning to sparkles on the grain until the paper is clean. The outro fades by default.
- Every value comes from `time`; layouts are cached by frame size and the props that shape them, never by time.

## Blocks

Copy a block into `scenes/` under a meaningful name, then change its props or its code. Every block works at 16:9, 9:16 and 1:1, takes `out` (the second the drawing fades, 0 to hold to the cut) and reports its main things as actors.

| Block | Use for | Key props |
| --- | --- | --- |
| `scenes/title.html` | Title over a meadow plate: a strip of meadow with the ground cut open under it (horizons, a tap root and fine roots, stones, a worm in its burrow, a grub), a dandelion in flower and in seed, a poppy, a cornflower, clover; Latin names on leaders | `kicker`, `title`, `note` |
| `blocks/statement.html` | One sentence beside a leaf study: a linden leaf drawn outline and veins first, then coat on coat of green, a little autumn at its edge; a ladybird walks up the midrib | `kicker`, `text`, `source` |
| `blocks/number.html` | A figure lettered in outline and hatched in, the unit beside it, its meaning under it; a sunflower's seeds set one by one on the golden angle until the spirals show, then its rays | `value`, `decimals`, `unit`, `kicker`, `label`, `source` |
| `blocks/steps.html` | A germination plate: one cut through the ground per step, the same bean further on in each (swollen, its first root, the shoot's hook, a seedling in leaf), a ringed number and a name under each, arrows between | `caption`, `steps` (2 to 6, `;` or new lines), `stepSeconds` |
| `blocks/chart.html` | Values as root depths: plants in a row on a strip of meadow, the ground opened under them with a depth scale; each root grows to its value, a dotted line back to the scale, one name in vermilion. The plant over a root follows its label where the kit knows it (clover, lucerne, poppy, dandelion, cornflower, grasses and cereals, in German or English) | `caption`, `values`, `labels`, `unit`, `highlight`, `decimals` |
| `blocks/place.html` | A place as a landscape vignette: sky, hills, a wood, fields, a river and trees drawn from the back to the front, a ring on the place and a leader to its name, birds crossing | `kicker`, `name`, `detail` |
| `blocks/cutaway.html` | The signature, a block of ground cut open and drawn layer by layer: turf and flowers, then the roots, a worm's burrow and a grub's chamber, stones, then the horizons hatched in round them; the layers named with brackets at the side, three things labelled on leaders | `caption`, `layers` (2 to 4, from the top), `notes` (up to 3) |
| `blocks/outro.html` | The last line, the colours tried out in swatches, five pencils laid down with their shavings, the next plate announced, then the drawing fades | `line`, `sign`, `out` (default 5.4) |

## Kit

| File | What it holds |
| --- | --- |
| `kit/pencil.js` | The medium: `PENCILS`, `mix`, `PAPER`, `sheet()` (two layers and the paper pass: `begin`, `end` with `fade` and `lift`, `box`), strokes (`line`, `draw`, `erase`), shapes (`blob`, `spline`, `tube`, `inside`, `bounds`, `curl`), shading (`hatch`, `flow`, `strands`, `roundTone`, `outline`), time (`timeline`, `plate`, `prog`, `ease`), reserves (`mask`), the hand (`write`, `letter`, `leader`, `fit`, `wrap`, `measure`, `runs`, `plain`, `proxy`, `METRIC`), seeded `R`, `fbm1` |
| `kit/nature.js` | Subjects: the ground (`ground`, `SOILS`, `horizons`, `turf`, `stonesIn`, `pebble`, `stone`, `burrow`, `worm`, `grub`), roots (`rootSystem`, `reserveRoots`, `drawRoots`), plants (`grass`, `leafShape`, `leaf`, `stalk`, `slimLeaves`, `dandelionFlower`, `dandelionClock`, `seedAloft`, `poppyFlower`, `poppyBud`, `clover`, `cornflower`, `sunflower`, `bean`, `seedling`), `ladybird`, `landscape`, `pencil`, `shaving`, `LIGHT`, `n2` |
| `kit/kit.js` | `fontsReady` for Kalam, `bySize` (rebuilds the plate when the format or a shaping prop changes), `count` (numbers in the locale) |
| `kit/theme.css` | Tokens, the font, the sheet and the transparent word layer (`.words`) |

## Don't

- Flat fills, gradients, glows, drop shadows; colour that fills its outline exactly with no paper showing; one hatching direction for every form.
- A black, even outline round everything; a cartoon face on a plant or an animal.
- A species drawn wrong, an invented plant under a real name, a leader that points at nothing.
- A real book's plate copied, a maker's name on a pencil, a real person's face.
- Words in any face but the hand, words across the drawing, more than one accent in a frame.
- A camera that pans, zooms or turns; the plate stays still on the desk.

## Pitfalls

- **A float loop that runs past its end.** `for (t = 0; t <= 1; t += 0.05)` overshoots 1 by a hair, `(1 - t) ** 0.75` of a tiny negative number is NaN, and a stroke with one NaN point draws nothing: the sunflower lost all its rays. Loop over integers and divide.
- **One light coat reads as nothing.** A single coat at pressure 0.5 is a faint sparkle on the tooth. Tone comes from two or three coats and pressure 1 to 1.6 in the darks; the shader burnishes solid only above a summed pressure of about 1.7.
- **Ghosts in a reserve.** A root drawn over hatched soil shows the soil through it. Put its shape into the mask before the soil is hatched (`reserveRoots`) and hatch round it.
- **Red over green goes brown.** Layered pencils mix by absorbance, so a ladybird drawn over a green leaf comes out a dull brown. Take the leaf back off under it first (`erase(P, bug.under)`), as an illustrator leaves the paper white under a small red beetle.
- **A band under a word.** A hatched band under a marked word looked like a highlighter gone wrong; one quick stroke reads as an underline.
- **Spirals that do not show.** Tiny seed dots on the golden angle make a grey disc; each seed needs to be a small cell with a dark rim before the parastichies appear.
- **A heart that looks like a spade.** A leaf shape from a width envelope cannot make the lobes that reach back past the stalk; the cordate margin is a spline through control points, its teeth fine (under 1 % of the length).
- **Latin names off the page.** Names are long; measure them and move the label column in (the title does), or move a value to the other side of its root (the chart).
- **A name over the wrong plant.** The chart once drew a cornflower over "Luzerne" because its plants went by position; they now follow the label, and a plate never shows one species under another's name.
- **Panels in a square.** Four germination panels as two rows of two came out smaller than in one row: height runs out first. The square keeps one row with narrower panels.
- **Far hills as a band.** A low, even ridge in strong violet read as a stripe. Distance needs a ridge with peaks and saddles and coats that pale toward the valley.

## Lineage

Inspired by the Colored-Pencil Science Illustration style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
