# security-xray: art direction

The monitor beside the belt at a baggage check. A bag rides into a tunnel, a fan of X-rays crosses the belt, and a line of detectors under it measures, a few hundred times a second, how much of the beam came through; the picture is put together line by line as the bag moves past that line. Nothing in it is lit and nothing in it is a surface. Every thing is seen through every other thing, and what decides its colour is not how it looks but what it is made of: the scanner measures with two energies at once, and the ratio between them sorts each spot into organic matter (orange: paper, cloth, plastic, food, water), mixed or light material (green: glass, aluminium, circuit boards) and metal (blue: steel, brass, copper, zinc), while how much of it lies in the beam sets how deep the colour is, from a pale wash to nearly black. Where two things overlap they darken each other, so a cable lies visibly over a laptop and a coin over a shirt; where nothing comes through at all the picture is black. The screen is light, because empty belt lets the whole beam through, and its edges show the instrument: the dark of the tunnel beyond the detector line, the belt's grain, a faint fixed noise that rides with the picture, and the operator's own marks in thin ink. The film moves the way the check does: the belt runs and stops, the operator switches the display (grey, colour, only organic, only metal, negative, the bag from outside), a loupe enlarges one thing, a line sweeps across and numbers what it passes, brackets name a find; for depth a computed tomograph turns the bag on the dark. For anything where what is inside, and what it is made of, is the story: how a scanner works, what travels in a bag or a parcel, what everyday devices are built from, packing and travel, recycling and materials, the inside of objects people use every day.

Beside its neighbours: `thermal-camera` also colours a picture by a reading, but its reading is temperature, its picture is the outside of things glowing with their own heat, and its colour runs along one scale; here the colour names a material, the picture is the inside of things seen by what they let through, and three classes stand side by side. `hologram-hud` adds light on the dark and builds its objects from glowing edges; here everything takes light away on a light screen, and an edge is only where a thing ends inside another one. `blueprint` draws a machine from outside in white lines; here nothing is drawn, every outline is the sum of what the beam crossed. The 3D block on the dark is the one place this preset glows, and only because a tomograph's display shows its slices that way.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from the operator's monitor: the bag seen straight through from below (or from the side in a second view), without perspective; every part of it transparent and darker wherever things overlap; organic in orange, mixed in green, metal in blue, each from pale to deep by thickness and black where the beam is stopped; the empty belt nearly white with its faint grain, rails and a fixed noise; the instruments in thin dark ink with a light keyline, and magenta only on what the operator singles out. A frame fails if anything looks lit (a highlight, a shadow, a shaded side), if a thing hides what lies under it, if a colour appears that no material would give, if the picture looks drawn rather than measured (outlines of equal weight, flat fills), if magenta sits on something that is not marked, or if any of it resembles the screen of a real scanner or its maker's marks.

## Palette

The materials, as the display paints them (`RAMPS` in `kit/xray.js`; pale where little is in the beam, dark where much is):

| Class | Stops (little to much) | Made of |
| --- | --- | --- |
| Organic | `#f6f3ee` `#f8dfc0` `#f3ad62` `#df7a24` `#9c4612` `#4a1d07` `#120805` | Paper, cardboard, cloth, foam, leather, rubber, wood, plastic, food, water |
| Mixed | `#f3f5f0` `#dcefcc` `#9ed27e` `#4ea64a` `#23702f` `#0f3617` `#060d08` | Glass, aluminium, circuit boards, battery cells, magnets |
| Metal | `#f1f4f8` `#d3e2fa` `#86aef0` `#3a6bd8` `#1c3d9c` `#0c1a4d` `#05070f` | Steel, brass, copper, zinc |
| Opaque | `#0b0d10` | Where nothing came through |

The class colours at middle depth, for legends: organic `#e8872d`, mixed `#4ea64a`, metal `#3a6bd8`. The other displays: grey (how much came through, white to black), negative (the grey turned over), only organic or only metal (that class in colour, the rest in pale grey), outside (the bag's shell in petrol `#2f6f86`, shaded as a relief with a soft shadow on the belt), glow (the 3D scan: the classes lit on the dark).

The monitor and the instruments, tokens in `kit/theme.css`:

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f4f4f1` | The empty belt, where the whole beam comes through. |
| `--void` | `#161b1e` | The tunnel beyond the detector line, the dark of the 3D scan; the film's `background`. |
| `--ink` | `#101518` | Hairlines, readings, words. |
| `--soft`, `--dim`, `--faint` | ink at 76, 54 and 20 % | Small print, ticks and rules that step back. |
| `--mark` | `#e3156b` (the scene's `accent`) | The operator's marker: the sweep line, brackets, the loupe's leader, count tags, the kicker's block, the marked word. The one colour no material can have. |
| `--halo`, `--plate` | paper at 92 and 86 % | The keyline under every line and letter, the plates behind readings. |
| `--light` | `#e6ebeb` | Words and instruments on the dark. |

## The medium, and how the kit makes it

`stage(canvas, {width, height, seed})` in `kit/xray.js` is the scanner, one WebGL2 renderer.

- A bag is a list of solids in centimetres (boxes, rounded boxes, ellipsoids, cylinders, each turned and placed freely), each of one material from `MAT`, which gives it two numbers: how strongly it weakens the low and the high energy per centimetre. A hollow thing is a solid with a smaller one of the same material taken out; a soft thing has a grain that thins it in places.
- For every pixel a ray crosses the bag, and for every solid it meets the length of its path through that solid is computed exactly and added, times the material's two numbers, into a float target: the low sum, the high sum. Nothing is sorted, nothing hides anything, and the picture comes from the same solids whatever the camera.
- The display turns the two sums into the operator's picture: their ratio gives the class, their size how deep the colour goes; then the edge sharpening that scanners apply, a fixed noise that moves with the belt, faint streaks along the detector line, a vignette. `display()` blends modes by weight, so one display can turn into another.
- `look.sweep` divides the screen along a line into two displays, `a` behind it and `b` ahead, with a glow on the line. `look.beam` shows only what has crossed the detector line; beyond it lies the tunnel's dark. `look.loupe` renders the bag a second time through a narrower camera into a ring. `look.key` paints the material key (class across, amount down) into a rectangle. Items can be faded, singled out (`selected`, with `dim` for the rest), painted for the outside view, or moved.
- Cameras: `S.scanner({at, span, roll, side, clip})` is the scanner's own view, straight through without perspective, from below or from the side; `clip` keeps a view to its strip of the screen, so the two views of a dual-view scanner can share a frame. `S.fit(center, size, rect)` fits a stretch of belt into a box on screen. `S.orbit({at, az, el, dist})` is the 3D view around the bag. `S.project`, `S.toWorld`, `S.itemBox` and `S.sample` give the instruments what they read.

Luggage is built in `kit/bag.js` with `Build` (`item`, `box`, `rbox`, `ell`, `cyl`, `tube`, `chain`, `ring`, `shell`, `can`) from everyday things that each read through their structure: a laptop by its board, cells and hinge, a phone by its battery and camera, a bottle and a flask by their walls and water, keys by their cuts and ring, a cable by its coils, a charger by its transformer, headphones by their magnets, shoes by their shanks and eyelets, a wash bag, books and notebooks, an umbrella's ribs, a toy car, a teddy bear with a voice box, coins, a power bank, glasses, a watch, pencils, an apple, a lunch box, a bike lock, clothes. Three packed places: `suitcase()`, `backpack()`, `parcel({seed})` (a box with paper padding round a snow globe); `belt()` is the belt and its rails.

The instruments (`kit/hud.js`) are SVG and HTML over the canvas, crisp at any size.

## Shapes, light and depth

- No light. Depth is only thickness: the side of a bottle is darker than its middle because the beam crosses more glass there, a coil of cable darkens where it lies over itself. No highlight, no shadow, no shaded side, except in the outside view, which is the bag from outside on purpose.
- The scanner's view has no perspective: things keep their size wherever they lie, and the scale bar holds for the whole picture.
- Every object is built from what it is made of, inside and out, so it is recognised by its parts. A laptop is a pale shell with a green board, darker cells and a blue hinge; a shoe is an orange sole with a steel shank and eyelets; keys are blue with their cuts. Overlaps stay visible, and nothing is drawn as an outline.
- One bag at a time on the belt, sometimes the one before it still ahead. It lies a little crooked, as bags do.
- The picture is light; the dark appears only beyond the detector line, in the tunnel, and behind the 3D scan.
- Instruments are thin ink lines with a light keyline under them, so they read over pale and deep colour alike: corner angles with a line of small print in each corner (the lane, the picture's number, the two tube voltages, the belt's speed or the display in use), the detector line with a tick every 5 cm, a scale bar, the material key, brackets that close on a find, the loupe's ring with its leader and zoom, a sweep line, numbered tags, a profile along a line. They stay at the edges or point at something.

## People, places and things

Luggage and what people pack: suitcases, backpacks, parcels, and the everyday things in them (laptops, phones, cables, chargers, bottles, shoes, keys, books, toys, clothes, food). Never weapons or anything that could read as one, nothing forbidden that the scanner would be looking for, and no people: no body scanner, no hand in the picture, no operator. The places are the belt and the bag; a real place appears as a word, such as the sender of a parcel, never as a picture. A new bag starts from what its owner would pack, then where each thing lies and how it overlaps the others, then which of them the scene will single out.

## Type

Two faces that come with the tool: Jost for words, JetBrains Mono for readings.

- Readings and small print: JetBrains Mono 400 in `--soft`, tracked 0.05 em, with the language's decimal mark (`num()`, `grouped()`); units in the same face. Labels on the instruments in Jost 500 capitals, tracked 0.14 em.
- Kickers (`.kicker`): JetBrains Mono 700 capitals in white on a block of `--mark`.
- Sentences and captions (`.say`): Jost 500 in `--ink` with a light halo, the marked word in `--mark`. They come in word by word.
- Titles (`.title`) and place names (`.name`): Jost 700, set close; numbers to keep (`.big`): Jost 700 with tabular figures, the unit small in mono and `--mark`.
- On the dark (`<body class="dark">`) words and instruments turn `--light`.
- Sizes in vmin: titles and last lines 6.6 to 8.4, names 10 to 13, numbers 15 to 22, statements and captions 3.8 to 6, lists 2.5 to 3.8, kickers 1.7, labels 1.5, small print 1.15 to 1.35.

## Motion

- Run, stop, look, run on. A block opens with the bag already in the picture (the title's case is almost half through the detector line in the first frame), the belt slowing to a stop; the operator works on the still picture; at `out` the belt runs on and carries the bag out of the frame.
- A display changes as a sweep: a magenta line crosses the monitor and the new display grows behind it. Counting works the same way: each thing gets its numbered tag as the line passes it, and the number counts with the tags.
- The instruments arrive after what they point at: the loupe grows out of the thing it enlarges, brackets close once the sweep has reached their find, labels come after their brackets.
- The 3D scan turns slowly and steadily on its turntable (about a quarter turn in five seconds) while the things in it are singled out one after another.
- The outro starts the belt again: the bag leaves, and the last line rides out of the tunnel on the belt and stops; then the beam goes off.
- Everything is a function of the clip's time; nothing is random or carried from frame to frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title over the belt: a suitcase rides out of the tunnel at the detector line, a backpack ahead of it, the belt slows and stops; in 9:16 the scanner's two views, from above and from the side | `kicker`, `title`, `accent`, `out` |
| `blocks/statement.html` | One sentence beside a backpack; a loupe grows out of the keys and enlarges them beside the bag, with their name and material | `kicker`, `text`, `source`, `detail`, `accent`, `out` |
| `blocks/number.html` | One counted number: a line sweeps across the suitcase and numbers each thing it passes while the number counts up | `kicker`, `value`, `decimals`, `unit`, `label`, `note`, `accent`, `out` |
| `blocks/steps.html` | Up to four displays of one backpack (grey, colour, only organic, only metal), each sweeping in as the list steps on; the material key comes with the colour | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `accent`, `out` |
| `blocks/compare.html` | Outside and inside: the suitcase as it looks, a sweep turns it to its X-ray and stops halfway, both halves named | `kicker`, `caption`, `before`, `after`, `accent`, `out` |
| `blocks/place.html` | A place as a parcel's sender: a snow globe in its box, seen through, brackets naming what it is made of, the name beside it | `kicker`, `name`, `detail`, `coords`, `object`, `accent`, `out` |
| `blocks/inside.html` | Signature: the suitcase in a computed tomograph, turning on the dark in 3D; three things in it are singled out one after another with brackets and their material | `kicker`, `caption`, `item1`–`item3`, `itemSeconds`, `accent`, `out` |
| `blocks/outro.html` | The last line: the belt runs again, the bag leaves, the words ride out of the tunnel and stop; at `off` the beam goes out | `kicker`, `line`, `sign`, `off`, `accent`, `out` |

`*word*` marks the word in the marker colour. Every block has its own layout for 16:9, 9:16 and 1:1 (in 9:16 the belt mostly runs up the monitor, so a bag stands upright). Copy a block into `scenes/` and change it freely: a new composition starts from the bag and from what an operator would want to look at in it.

## Kit

| File | What it holds |
| --- | --- |
| `kit/xray.js` | The scanner: `stage()` with `bag`, `scanner`, `fit`, `orbit`, `render`, `project`, `toWorld`, `place`, `itemBox`, `sample`, `box`; `MAT`, `RAMPS`, `CLASS_HEX`, `rampCss`, `display` |
| `kit/bag.js` | Luggage in code: `Build`, the everyday things (`laptop`, `phone`, `bottle`, `flask`, `keys`, `cable`, `charger`, `headphones`, `shoe`, `washbag`, `book`, `notebook`, `umbrella`, `toycar`, `bear`, `coins`, `powerbank`, `glasses`, `watch`, `pencils`, `apple`, `lunchbox`, `ulock`, `shirt`, `jeans`, `jumper`, `socks`), the places `suitcase`, `backpack`, `parcel`, and `belt`; `rot3`, `rng` |
| `kit/hud.js` | The instruments: `hud()` with `frame`, `detector`, `scale`, `key`, `bracket`, `loupe`, `cut`, `profile`, `count`, `sweep`, `path`, `rule`, `scrim`, `note`, `say`, `line`; `num`, `grouped`, `WORD`, `lang` |
| `kit/m.js` | Small maths: `M` (matrices), `v3`, `clamp`, `mix`, `smooth`, easing, `lin` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `splitWords` and more |
| `kit/theme.css` | The tokens, the canvas `.scan`, the instruments `.hud`, the words `.say`, `.title`, `.kicker`, `.label`, `.code`, `.sub`, `.big`, `.name`, and `body.dark` |

A new scene: in `once()`, `const S = stage(canvas, {width, height, seed})`, `const I = hud(svg, words, S)`, the bag (`S.bag(suitcase())`, or a new `Build` with things from `bag.js`) and `S.bag(belt())`, and a layout per format from `S.F` with a box for the bag and a place for the words. Every frame: the bag's pose on the belt, a camera (`S.fit(center, size, rect, {roll})` or `S.orbit({...})`), `S.render(cam, {bags: [{bag: belt, items: {belt: {offset}}}, {bag, offset, rot, items}], look: {a, b, sweep, beam, loupe, key, mark: props.accent, fade}, time})`, then `I.begin()`, `I.frame({...})`, a scale bar from `cam.px`, brackets at `S.itemBox(cam, pose, name)`, `I.end()`, the words with `I.say()` and `I.line()`, and `{ actors: [...] }` through `S.box()`. Set `--mark` from the `accent` prop so the instruments follow.

## Don't

- No weapons, nothing that looks like one, nothing forbidden; no people, no body scans.
- No screen, logo, colour scheme, icon set or typeface of a real scanner or its maker; no photographs or real X-ray images.
- No light: no highlights, shadows or shaded sides in the scanner's view (the outside display is the only exception).
- No colours outside the classes and the marker; magenta never on a material.
- No outlines drawn round things: every edge comes from the solids.
- No reading, scale bar or count that the camera and the bag do not produce.
- No randomness at render time: every bag is built once, from a seed where it varies.

## Pitfalls

- Thin wires came out dotted and noisy: the rays started 4 m away and single precision lost the few millimetres of a wire. Each ray is now moved close to the solid before its path is measured.
- The material key had its amount upside down (dark at the top): it reads pale for little and dark for much, top to bottom, as in the picture.
- The belt's rubber and the seams between its plates tinted the whole picture orange and drew a stripe through the words: the belt is now a thin sheet with a light grain and no seams, the rails one light bar each.
- The title was only half typed in the first frame: its words start long before the clip, so the first frame shows the whole title.
- In 9:16 the backpack ahead of the case lay under the words: the tall title shows the scanner's two views instead, from above and from the side, each in its strip.
- A loupe over the bag hid what it enlarged: it stands beside the bag with a leader, and its name sits on the side away from the leader.
- A zero-length piece of cable produced NaN, which threw a count tag into the corner: tubes of no length are skipped.
- The material key came up while the picture was still grey, and its labels ran into each other: the key comes with the colour, with smaller labels in a wider box.
- The outside display was a flat block of colour: it is a relief from the bag's outer shell, with rounded edges, ribs, a handle, the lock, and a soft shadow on the belt.
- The snow globe summed to a black blob (glass ball, water, metal town and base all in one ray): it lies on its side, the town is hollow, the densities are lower, and its roofs are small diamonds instead of bars that looked tilted.
- In the 3D scan the suitcase's shell covered everything inside: in the glow display the shell is faint and the things inside carry the picture; in 9:16 the camera stands further back so the case fits.
- In the outro the last line stood over the leaving bag: the bag leaves faster, and the words ride out of the tunnel on the belt after it.
- The title's words touched the rail line: the belt lies lower under the title in 16:9 and 1:1.
- The detector's tick labels ran into the corner readings in 1:1: ticks and their numbers stay clear of the frame's corner rows.

## Lineage

Inspired by the Security X-ray style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
