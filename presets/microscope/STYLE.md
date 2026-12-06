# microscope: art direction

The view down a light microscope. One round field of light sits in the dark of the eyepiece, and in it lies a specimen a fraction of a millimetre across: a drop of pond water, a strip of onion skin, blood on a counting chamber, a cell dividing, a drop drying into crystals. Everything in the field is computed. A specimen is built in code from shapes of real materials, and each material knows three things: how much red, green and blue light it swallows, how much it slows the light down, and how it glows when a stain makes it fluoresce. Every shape lies at its own depth, and the objective sharpens only one plane, so a filament that crosses over another is softer than the one below it, and a turn of the fine focus moves the sharpness through the specimen instead of blurring a flat picture. What the eye sees then depends on the light, and the same specimen can be lit six ways: brightfield (light through coloured matter on a warm white field), darkfield (only edges and grains glowing on black), phase contrast (clear cells dark with bright halos on grey), interference contrast (a relief, as if lit from one side), fluorescence (stains glowing blue, green and red on black) and polarised light, where crystals between crossed filters show interference colours with dark crosses. The circle is the frame: its edge is the field stop, soft and a little dark, with dust in the eyepiece that stays put while the stage moves; outside it is the eyepiece's black, where the words and the instruments live. For biology and medicine, water life, cells and blood, stains and how a microscope works, crystals and materials, and anything small that turns out to be a whole world.

Beside its neighbours: `watercolor` also makes its pictures from transparent colour over white light, but its white is paper, its colour is pigment laid by a brush, and its edges are where the water dried; here the white is a lamp seen through a circle, the colour belongs to living things with parts, and edges come from focus and refraction. `ink-wash` lets forms fade into bare paper as the brush runs dry; here forms fade because they lie above or below the focal plane. `security-xray` also looks through things, but its colour is a class of material on a flat monitor; here the colour is what a stain or a pigment really absorbs, depth is optical, and the picture is round. `hologram-hud` glows on the dark too, with edges of models; fluorescence here is stain inside cells, and the dark is the eyepiece.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph taken through the eyepiece: one round field (two for a comparison) in the black, its edge soft and slightly darkened, a few specks of dust in it; one magnification, with a scale bar that matches it; one plane in focus, with what lies above and below softer; one way of lighting, and only the colours it can give: a warm white ground with colour only where matter absorbs in brightfield, black in darkfield, fluorescence and polarised light, grey-green in phase contrast. The words and instruments stand in the dark around the field in warm light ink, the graticule and the pointer lie dark inside the field, and amber marks only what is singled out. A frame fails if the field's edge is hard, if everything is equally sharp, if a colour appears that the lighting cannot give (a white ground in fluorescence, a green ground in brightfield), if a living thing looks like a flat icon or an outline, if words lie over a light field, if a scale bar disagrees with the picture, or if anything resembles a real maker's microscope, camera software or a known micrograph.

## Palette

The lighting is the palette (`display()` and the look in `kit/scope.js`):

| Lighting | Ground | What shows | Used in |
| --- | --- | --- | --- |
| Brightfield `bright` | The lamp, warm white `#fbf5e8` | Colour where matter absorbs it: chlorophyll yellow-green, diatom plastids gold-brown, iodine amber, blood cells peach; clear things only as faint light and dark fringes when out of focus | title, statement, number, compare, outro |
| Darkfield `dark` | Black | Edges, glass and grains glowing white, plastids faintly gold | place |
| Phase contrast `phase` | Grey-green | Clear cells dark grey with bright halos, their folds, nuclei and bacteria | compare |
| Interference contrast `dic` | Grey-beige | A relief: one side of every edge light, the other dark | any new scene |
| Fluorescence `fluo` | Black | Three stains: blue `#3f6dff` (DNA), green `#38ff6a` (microtubules), red `#ff3a5c` (actin), with a soft glow | steps |
| Polarised `pol` | Black (liquid, glass) | Crystals in interference colours by retardation, 0 to 1700 nm (first-order grey and white, yellow, red, blue, second-order green and yellow), with dark crosses along the filters and seams where they meet | crystals |

The eyepiece and the instruments, tokens in `kit/theme.css`:

| Token | Value | Role |
| --- | --- | --- |
| `--void` | `#060606` | The eyepiece's dark around the field; the film's `background`. |
| `--ink` | `#ece7dd` | Words, readings and instrument lines, a warm light. |
| `--soft`, `--dim`, `--faint` | ink at 76, 50 and 22 % | Small print, ticks and rings that step back. |
| `--mark` | `#ffb21f` (the scene's `accent`) | What is singled out: mark rings and their leaders, count dots, the active objective, the kicker, the marked word. Never inside the specimen's colours. |
| `--keyline` | void at 62 % | The dark edge under lines and small print, so they hold over a light field. |
| `--needle` | `#101010` | The eyepiece pointer and the graticule, which lie in the eyepiece and are dark. |
| `--paper`, `--pen` | `#f1ede2`, `#1f2d55` | The slide's paper label and the ink written on it. |

## The medium, and how the kit makes it

`stage(canvas, {width, height, seed})` in `kit/scope.js` is the microscope, one WebGL2 renderer in two passes.

- A specimen is a list of shapes in micrometres (ellipses, rods, rounded boxes), each of one material from `MAT` in `kit/slide.js`: absorbance in red, green and blue, phase, and glow in three channels. A shape has a fill and a wall (`rim`), a profile that thickens from its edge inward, a depth `z`, a texture (grainy, striae, pores, rings and rays, grains) and an outline that may waver.
- First pass: every shape is drawn as an instance into two float targets, absorbance with phase, and glow with the phase signed by which side of the focal plane it lies on. Each shape is blurred by its own distance from the focal plane (`focus`, `aperture`, `base` in µm), and its fine texture fades as it blurs. That is the depth of field: computed per shape, so a focus pull is real.
- Second pass, the optics: brightfield is the lamp times what came through, with the light and dark fringes of defocus; darkfield is the slope of the phase; phase contrast is the phase minus its own blur, which gives the halos; interference contrast is the phase's slope along one direction; fluorescence is the glow with its spread; polarised light computes crystals from seeds that grow outward at their own speed (fans of fibres whose thickness varies by sector, a growing front of lower colours, seams where two crystals meet, dark crosses along the filters). `display()` takes a name or weights, so one lighting can turn into another. Then the field stop (a circle or a camera's rectangle), the field iris (a polygon of blades), vignette, eyepiece dust, stray light past the stop, grain and dither.
- `S.view({at, fov, circle | rect, turn, focus, aperture, base, mode, iris, blades, irisTurn, look, slides})` is one field: `fov` µm across, `px` pixels per µm for scale bars, `turn` the stage's turn. Several views share a frame (two fields side by side), each with its own lighting and look. `S.project`, `S.toSlide`, `S.itemBox`, `S.inField` and `S.box` serve the instruments; `S.field()` gives the usual place of the field and the words per format.
- The look: `exposure`, `grain`, `lamp` (0 is off), `vignette`, `dust`, `glow`, `lampColour`, `surround`, `k` (strengths of defocus, phase contrast, interference, darkfield), `fluo` (three colours) and `pol` (`nuclei` from `crystals()`, the filters' `turn`, `time`, `ret` in nm, `band`, `grain`, `front`).

Specimens in `kit/slide.js`, built with `Slide` (`item`, `push`, `pop`, `ell`, `rod`, `box`, `strip`): pond life (`spirogyra` with spiral chloroplasts and pyrenoids, `pennate` and `centric` diatoms with striae, raphe and plastids, `volvox` with daughter colonies, `ciliate` with beating cilia and contractile vacuoles, `euglena` with eyespot and flagellum, `redCell`, `bits` of debris and jiggling bacteria) and whole slides: `pond({t})`, `onion()`, `blood()` (the counting chamber's grid and the cells in counting order), `mitosis({stage, t})` from interphase to two daughter cells, `cheek()`, `diatoms()`. A specimen that moves is rebuilt every frame from the clip's time and handed to the GPU with `slide.update()`.

The instruments (`kit/hud.js`) are SVG and HTML over the canvas, crisp at any size.

## Shapes, light and depth

- Light comes through the specimen from below. Only interference contrast looks lit from one side, and only because that is what it shows.
- Depth is focus. One plane is sharp; things above and below it soften, and their edges turn into faint light and dark fringes in brightfield. The focus may breathe slowly through a still specimen, and a block can open with the focus settling.
- Living things are built from the parts a biologist would name (walls, nuclei, chloroplasts, pyrenoids, cilia, flagella, striae, raphe, oil drops, spindle fibres), at their real sizes for the objective, so the scale bar holds and the thing is recognised by its structure, never by an outline.
- Magnification fits the subject: 4× for crystals, 10× for pond water, 20× for diatoms and cheek cells, 40× for onion skin and blood, 100× in oil for a dividing cell. The corner print names the objective and its aperture, and the field's width.
- Things move as they would: the stage drifts a few micrometres a second, the colony turns, the ciliate rows through, cilia beat in waves, bacteria jiggle, flagellates flex, crystals grow from their seeds, the dividing cell goes on through its stages.
- The field is the composition: one circle per scene, set off centre beside the words, two side by side (or one above the other) for a comparison. It never fills the frame edge to edge.
- Instruments stay at the edges or point: corner angles with a line of small print in each corner, a ring round the field (with the stage's degree scale when it turns), the eyepiece graticule and pointer (dark, inside the field), the scale bar, the objectives on their turret, the fine-focus gauge, amber mark rings with leaders to labels in the dark, count dots, a legend of stains, the interference chart, the polarisers' directions, and the slide's paper label.

## People, places and things

The small world and its parts: pond life (algae, diatoms, protists, bacteria), plant and human cells (onion skin, cheek cells, blood), dividing cells, crystals, grains of sand. No people, no faces, no hands at the stage, no lab around the microscope: the film never leaves the eyepiece. No disease staged to frighten; a pathogen only if the brief asks, shown as calmly as any other cell. Places appear as words (where the sample was taken) and on the slide's hand-written label, never as a picture. A new specimen starts from what a person would really put under the lens, then from the magnification and the lighting that show it best, then from the one thing in it the scene will point at.

## Type

Three faces that come with the tool: Geist for words, JetBrains Mono for readings, Caveat for the slide's label only.

- Readings and small print: JetBrains Mono 400 in `--soft` with a dark keyline, tracked 0.04 em, with the language's decimal mark (`num()`, `grouped()`), units in the same face; instrument labels in mono capitals.
- Kickers (`.kicker`): JetBrains Mono 700 capitals in `--mark`, tracked 0.14 em, after a small ring like an objective seen from below.
- Sentences and captions (`.say`): Geist 400 in `--ink`, the marked word in `--mark`. They arrive word by word, each coming into focus out of a slight blur.
- Titles (`.title`) and place names (`.name`): Geist 650, set close. Numbers (`.big`): Geist 250 with tabular figures, light as a reading, the unit small in mono and amber.
- Labels (`.label`): mono 700 capitals. The slide's label (`.tag`): a slip of paper, its header in mono, the words in Caveat 600 and blue-black ink, laid down a little crooked.
- Sizes in vmin: titles 6.4 to 9, names 7.6 to 12, numbers 13 to 19, last lines 5 to 7, statements and captions 4 to 5.8, lists 2.5 to 3.4, kickers 1.7, labels 1.6 to 1.9, small print 1.1 to 1.4.

## Motion

- A block opens with the specimen alive and nearly in focus: the title's focus settles from 2.5 µm in the first second and a half, the place's from 3 µm, and the stage is already drifting.
- Inside a field there is no cut and no zoom; the stage moves, the focus breathes, the lighting crossfades (compare turns brightfield into phase contrast over a second).
- Instruments arrive after what they point at: the pointer swings in from the edge of the field, a mark's ring closes round its target and then its label appears; count dots appear as the route reaches each square while the number climbs; in the steps the cell goes on to its next stage as the list steps on.
- The signature: the crystals grow from their seeds while the stage turns slowly under them and the degree ring turns with it; the dark crosses stay where the filters are.
- At `out` the lamp dims and the words leave. The outro closes the field iris, blade by blade, to a small polygon of light, and then the lamp goes out; the last words stay in the dark.
- Everything is a function of the clip's time; nothing is random or carried from frame to frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title beside a drop of pond water in brightfield: two spiral algae crossing, diatoms, a turning colony, a ciliate rowing through, the focus settling | `kicker`, `title`, `accent`, `out` |
| `blocks/statement.html` | One sentence beside onion skin stained with iodine; the graticule across the field, the pointer swings in to one nucleus, a ring closes round it with its name and size, the focus breathes | `kicker`, `text`, `source`, `detail`, `accent`, `out` |
| `blocks/number.html` | One counted number: blood on a counting chamber, the route snakes square by square, every red cell gets its dot as it is counted, the number climbs with the count | `kicker`, `value`, `decimals`, `unit`, `label`, `note`, `accent`, `out` |
| `blocks/steps.html` | Up to four steps as the stages of a cell dividing in fluorescence (DNA, microtubules, actin), each step moving the cell on; the legend of the stains | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `accent`, `out` |
| `blocks/compare.html` | Before and after as two fields of the same cheek cells: brightfield, where they are almost invisible, and brightfield turning into phase contrast | `kicker`, `caption`, `before`, `after`, `accent`, `out` |
| `blocks/place.html` | Where a sample came from: diatoms glowing in darkfield, the place's name and coordinates, the slide's hand-written label, a ring on one find | `kicker`, `name`, `detail`, `coords`, `tag`, `find`, `accent`, `out` |
| `blocks/crystals.html` | Signature: a drop drying into crystals between crossed polarisers, growing out of the black in interference colours while the stage turns; the colour chart and the filters' directions | `kicker`, `caption`, `note`, `accent`, `out` |
| `blocks/outro.html` | The last line beside the pond drop; at `off` the field iris closes and the lamp goes out | `kicker`, `line`, `sign`, `off`, `accent`, `out` |

`*word*` marks the word in the marker colour. Every block has its own layout for 16:9, 9:16 and 1:1 (in 9:16 the words stand above the field, and a comparison stacks its two fields). Copy a block into `scenes/` and change it freely: a new composition starts from the specimen, its magnification and its lighting.

## Kit

| File | What it holds |
| --- | --- |
| `kit/scope.js` | The microscope: `stage()` with `slide`, `view`, `render`, `project`, `toSlide`, `itemBox`, `inField`, `box`, `field`; `display`, `FLUO`, `crystals`, `STRIDE` |
| `kit/slide.js` | Specimens in code: `Slide`, `MAT`, `rng`, the organisms (`spirogyra`, `pennate`, `centric`, `volvox`, `ciliate`, `euglena`, `redCell`, `bits`) and the slides `pond`, `onion`, `blood`, `mitosis`, `cheek`, `diatoms` |
| `kit/hud.js` | The instruments: `hud()` with `frame`, `bezel`, `graticule`, `pointer`, `scale`, `turret`, `focus`, `mark`, `tick`, `path`, `legend`, `chart`, `note`, `say`, `line`; `num`, `grouped`, `WORD`, `interferenceCss`, `lang` |
| `kit/m.js` | Small maths: `clamp`, `mix`, `smooth`, easing, `lin` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `splitWords` and more |
| `kit/theme.css` | The tokens, the canvas `.view`, the instruments `.hud`, the words `.say`, `.title`, `.kicker`, `.code`, `.label`, `.sub`, `.big`, `.name`, and the slide label `.tag` |

A new scene: in `once()`, `const S = stage(canvas, {width, height, seed})`, `const I = hud(svg, words, S)`, the specimen (`S.slide(onion())`, or a `new Slide()` with organisms from `slide.js`; an empty `S.slide(new Slide().done())` when it moves and is rebuilt every frame) and a layout per format from `S.F` or `S.field()`. Every frame: `slide.update(pond({t: time}))` if it moves, a view (`S.view({at, fov, circle, focus, aperture, mode})`), `S.render(view, {slides, time, look: {lamp: 1 - leave}})`, then `I.begin()`, `I.frame({...})` with the slide, objective, lighting and field, `I.bezel()`, a scale bar from `view.px`, marks at `S.itemBox(view, slide, name)`, `I.end()`, the words with `I.say()` and `I.line()`, and `{ actors: [...] }` through `S.box()`. Set `--mark` from the `accent` prop so the instruments follow.

## Don't

- No maker's name, logo, interface or software look of a real microscope or camera; no photographs, no copied micrographs or textbook figures.
- No hard-edged circle and no picture that is sharp everywhere.
- No words over a light field. Words may stand inside a dark field (darkfield, fluorescence, polarised light) beside what they name.
- No colour the lighting cannot give, and no amber in the specimen.
- No scale bar, field width or reading that the view does not produce.
- No people, no gore, nothing staged to frighten.
- No randomness at render time: every specimen comes from a seed and the clip's time.

## Pitfalls

- In brightfield a clear thing exactly in focus vanished, because the fringes of defocus are zero at the focal plane: a small bias in the signed phase keeps a faint line at an edge in focus.
- `pow()` on a negative number made black blotches in the shader: squares go through `sq()`.
- A colony of green cells drawn as a full ball was mostly out of focus and read as a blurred chequerboard, with the cells at its rim standing out like hair: the ball is flattened in depth, as under a cover glass, with more and smaller cells.
- The ring round the onion nucleus was three times too big, because the strands of cytoplasm belonged to the nucleus's item: they are drawn outside it.
- The polarised crystals came out grey: their texture was a few micrometres across in a field of more than a millimetre, so the colour changed every few pixels and averaged out. Grain, bands and the growing front now scale with the field, thickness varies by sector, and the colours are lifted a little. With deep rings the crystals looked like targets: the rings are faint.
- The fluorescence neighbours were thick, blurred red rings: a thinner cortex, finer fibres that end inside the cell, a smaller aperture. While the dividing cell pinched, two outlines showed through each other: the cell is one closed line that draws in at the furrow.
- In a comparison the second field cut a straight edge into the first (its pass painted the eyepiece's dark over it): the second field is laid over the first by the brighter of the two.
- With the lamp off, the closed iris left a polygon darker than the eyepiece: the field never goes below the surround.
- Step texts fitted one by one came out in different sizes: all steps share the largest size at which each fits in two lines, and lines wrap without a lone last word.
- The note under the number ran into the field in 1:1, because mono small print does not wrap: `.code.wrap`.
- Unstained cheek cells in brightfield were not there at all: a slight defocus and a stronger defocus fringe in that view make them faint but present, which is the point of the comparison.

## Lineage

Inspired by the Microscope style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
