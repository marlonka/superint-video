# archive-lighttable: art direction

An archive opened on a light table and filmed from straight above. The table is a sheet of white opal acrylic lit from below, and everything transparent laid on it is seen by that light: glass plate negatives with chipped corners and black paper binding, lantern slides behind their masks, sheet film, strips of 35 mm and roll film, a contact sheet, colour slides in card mounts that have faded towards magenta. Beside them, in the dim warm light of the room, lie catalogue cards, paper labels, glassine sleeves and a grease pencil. A loupe glides from one detail to the next and magnifies it the way a real lens does, a red china marker rings what matters, ticks frames off and draws arrows, and the words are printed in toner on a sheet of acetate laid over the table. Every photograph is taken in one invented harbour city in the year it shows, so the same street can be laid out at four dates side by side. Use it for company and brand histories, archives and museums, anniversaries, then-and-now stories and anything told from its evidence.

Its neighbours: `halftone-dossier` is a case file on a desk under a lamp, and the whole desk is reproduced in newspaper dots; its evidence is opaque paper (forms, clippings, stamps, red string). Here the light comes from below and through the originals, every tone is photographic silver and grain, never a dot, and the evidence is the photographs themselves. `vintage-collage` glues engravings cut from old books onto yellowed paper and lets them move like a cut-out film, curious and a little whimsical; here nothing is cut out or glued, the pictures are photographs on glass and film lying loose on the light, and the tone is calm and documentary. `briefing-board` pins engineering options to a gridded wall, scores them and marks a verdict; here the surface is a table lit from below, and what is compared is one place across time, not options. `visual-investigation` reconstructs one event from synchronised footage, maps and sightlines with clean annotation boxes; here there is no clock, no map and no digital mark: every mark is wax from a pencil in a hand, and the subject is history and memory, not an incident. Take `archive-lighttable` for history told from its photographs, `halftone-dossier` for a case, `vintage-collage` for curiosities of the age of steam, `briefing-board` for a decision, `visual-investigation` for a reconstruction.

This file is the look contract: palette, medium, materials, people and places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph taken from above of a real light table in an archive. The table is a cool, even white, a little brighter in the middle, with faint bands where the tubes run under it; it is never grey and never a flat digital white. Everything transparent glows with the table's light: its clear parts are as bright as the table, its dense parts dark, and its picture has grain, dust and the odd scratch. Everything opaque (cards, labels, tape, slide mounts, sleeves, the pencil, the loupe's body) is matt, a shade darker than the table and lit from the room, with a soft shadow beside it. Every word stands on something: printed on acetate, typed on a label or a card, or written in grease pencil. The loupe magnifies what lies under it, bends the light at its rim and shows a hair of colour fringe at the edge of the lens. The top and bottom of the frame fall a little out of focus, as with a camera leaning over a desk, and the words always stay sharp. A frame fails if anything opaque glows, if anything lies on the table without a shadow or without its light coming through, if a photograph looks like a digital render (no grain, no density, no age), if a real photograph, a real place or a real person's face appears, if type floats without a carrier, if a mark looks like an interface (a vector bracket, a crosshair, a callout box), if the loupe inverts or tints what it shows, or if the table shows only words.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--table` | `#f3f5f6` | The opal acrylic lit from below: the ground of every frame |
| `--room` | `#2b2622` | The desk and the dim room beyond the table's rim; the dark when the tubes go out |
| `--ink` | `#161616` | Toner on acetate, typewriter ribbon on labels and cards |
| `--grease` | `#cf2b27` | The red grease pencil: rings, ticks, arrows, handwritten years and values, the marked word |
| `--wax` | `#f1c232` | The yellow grease pencil, for a second mark or a pencil lying on the table |
| `--card` | `#ece4cf` | Index cards and paper labels in the room's light |
| `--tape` | `#c8a56a` | Paper tape: the kicker's strip, tape over plate edges |
| `--font` | Geist | Words printed on acetate: titles, sentences, captions, names, figures |
| `--mono` | Courier Prime | Typed labels, kickers, catalogue numbers, edge print |
| `--hand` | Caveat | Handwriting in grease pencil: years, values, step numbers |

`INK` in `kit/table.js` adds `label` `#f1ede2` (white paper labels), `mount` `#e4e1d9` (slide mounts), `binding` `#1b1816` (the black paper round glass plates and the masks of lantern slides), `pencil` `#4b4a48` (graphite) and `chalk` `#f4f1ea` (a white china marker on dark film). The photographs bring their own tones: neutral silver for glass plates and sheet film, a warm brown for lantern slides and old prints, and for colour slides the dyes of their year, faded towards magenta and cyan the older they are. Nothing else is coloured. All three faces are already in the runtime; the preset ships no font.

## The medium, and how the kit makes it

- **The table.** `new Table(canvas, { width, height, seed })` in `kit/table.js` holds one scene's frame. `T.begin(time, { cam, light, edge, blur })` lays the lit acrylic (dimmed with `light` under 1: the tubes going out), sets the camera over it (`cam` { x, y, z }: the table point at the frame's centre as an offset from the middle, and the zoom) and, with `edge`, shows the table's aluminium rim and the dark desk beyond on one side. Everything is drawn on `T.g` in table coordinates; `T.S(x, y)` turns a table point into a frame pixel. `T.F` tells the format (`wide`, `tall`, `square`), `T.u` is 1 vmin in pixels and `T.safe` the box words must stay inside.
- **Two lights.** What is transparent is multiplied onto the table, so the table's light comes through it and a dark base never covers a picture: the black base of a strip or a contact sheet is cut away where its frames and perforations are, and a slide mount holds film only in its window. What is opaque is drawn over the table with the lamp's shadow beside it. Keep to this when you add a material: decide first whether the light comes through it.
- **Filming.** `T.loupe({ x, y, r, mag })` puts the loupe down. `T.print({ dof, focus, keep, bloom, vig, black, white })` films the table in one WebGL pass: the loupe's lens magnifies with a little barrel and a colour fringe, its acrylic skirt bends the light at the rim, and its black ring catches the lamp; the top and bottom go out of focus outside the band `focus`, widened so the boxes in `keep` (pass every type's `box`) stay sharp; the table's light spreads over dark edges (`bloom`); the lens darkens the corners (`vig`); `black` and `white` fade. The camera's own movement smears the picture along it.
- **Materials.** `plate` (a glass negative or positive with chipped corners, binding tape, a label and a note), `sheet` (sheet film with its notch code), `lantern` (a lantern slide: cover glass, black mask with a `rect`, `round` or `arch` window, a label and a number), `strip` (35 mm or 120 film, negative or positive, with perforations, frame numbers and an invented edge code; `cut` cuts it to a length with scissors), `contact` (a contact sheet with its rows of frames, edge print and a stamp), `slide` (a colour slide in a card mount, landscape or portrait, with a note), `paper` (a card, a label or a sheet, with a `draw` callback for what is typed on it), `tape`, `acetate`, `sleeve` (a glassine sleeve with its seams, a label and a mouth that holds a plate half inside) and `pencil` (red, yellow or graphite).
- **Photographs.** `photo(name, { kind, era, w, h, damage, seed, view })` in `kit/photo.js` takes a picture of the invented city from one of the views in `SHOTS` (`river`, `bridges`, `avenue`, `crossing`, `towers`, `skyline`, `roofs`, `quay`) in the year `era`, then develops it as a `negative`, a `positive` (glass or film), a `print` or a `colour` slide, with grain, dust, scratches and fading measured by its age and by `damage`. `develop(canvas, {...})` treats any canvas the same way. The city (`kit/city.js`, `kit/m.js`) changes with the year: a fishing village with sails in 1890, a harbour with steamers and trams in the twenties, rebuilt blocks in the sixties, towers in the nineties.
- **Grease pencil.** `grease(T, pts, { w, color, progress })` draws a waxy line that breaks up where the wax skips, `curve` smooths a few points into it, `mark.ring`, `mark.tick`, `mark.cross`, `mark.arrow`, `mark.under` and `mark.corners` are the marks an archivist makes, and `hand(T, text, x, y, {...})` writes in grease pencil. Everything takes `time`, `at` and `dur`, so a mark draws itself on at the speed of a hand.
- **Type.** `kit/type.js`: `setType` fits a sentence and `printType` prints it in toner and marks its `*accent*` (a ring for a short accent, which gets a little extra room on each side, a line beneath for a long one); `label` and `printLabel` type a line in Courier Prime, letter by letter; `setHand` and `printHand` write in grease pencil; `setNumber` and `printNumber` hold a counting figure in fixed slots; `ghost` lays the transparent HTML stand-in (`.ghost`, `data-prop`) for Studio; `typeBox` and `tableBox` give the actors' boxes through the camera.
- **Leaving.** `leave(time, out, W, H)` returns the camera's way off the layout for `out`: { dx, dy } to add to `cam` and `blur` for `begin`.

## Materials and light

- Lay things the way an archivist does: a few pieces, slightly turned, overlapping at their edges, never in a grid and never all square to the frame. Turns stay small (under 0.1 rad) except for the odd slide tossed aside.
- One picture leads in every frame and is big enough to read (in the wide frame a third to a half of the width). Smaller pieces round it are company: a strip at the edge, two slides, a card, a pencil.
- Glass plates are thick: their corners are chipped, black paper binds their edges, a strip of tape or a label sits on them. Lantern slides are framed by a black mask. Strips show their perforations and edge print and end square or cut askew. Colour slides sit in card mounts with a note in pencil.
- Acetate is nearly invisible: a hair of tint, a thin edge, a clipped corner, dust and a few fine scratches. Size it to its words with a margin; it is a sheet laid on the table, not a panel.
- Leave the table bare somewhere: light around the pieces is part of the look.

## People, places and things

- The photographs show one invented city: a river with its quays, three bridges, an avenue, a crossing with trams, the roofs of the old town, a skyline that grows. It has no name in the pictures, no landmark of a real city, no real photograph and no shop sign with a real name.
- People are small figures in the street, crowds on a quay, a few on a bridge. No portraits, no faces close enough to recognise, no real persons.
- No logo, brand, product, flag, emblem or uniform; no film-stock or camera maker in the edge print (the codes are invented: `ARCHIV`, a frame number, a notch).
- Topics become archive work. A number is a contact sheet checked frame by frame until one frame is ringed. Steps are the same view in four years on four carriers. A chart is strips of film cut to length and pushed out from under an index card. A place is a lantern slide with the loupe walking across it. The signature block lays an old plate and a new sheet film side by side and joins the same points with grease-pencil lines. The outro puts the plates back into their sleeves and switches the table off.

## Type

- Geist SemiBold (600) for everything printed on acetate, in toner black, leading 1.02, tracking −0.018 em, left-aligned and ragged, balanced over its lines. Courier Prime Bold for kickers, labels, catalogue numbers and the edge print, typed on tape or paper, tracking 0. Caveat Bold for handwriting in red grease pencil: years over a photograph, values at the ends of the strips, step numbers.
- Sizes in vmin: titles 11.5–13, closing lines and place names 9–11, sentences 7.2–8.6, captions 5.6–8.6, figures 19–25 with their labels 4.4–5.4, chart values up to 4.6, step numbers 6.5, kickers 2.1–2.4, labels on cards and plates 1.75–2.4, never under 1.75.
- The marked `*word*` is ringed in red grease pencil when it is short and underlined when it is long or breaks over a line; the mark draws itself on after the words are read.
- Words never lie over a photograph or under the loupe. They sit on acetate beside the pictures, inside `T.safe`, and inside the sharp band of the camera.

## Motion

- The camera hangs over the table: it breathes by a few pixels and sinks towards the table very slowly (a zoom of 2–4 % over eight seconds). Only the outro rises a little, away from the table.
- The loupe glides from one detail to the next, slow at both ends, and rests on what the block is about; it is moved by a hand, so it drifts a hair while it travels.
- Grease marks draw themselves on at the speed of a hand: a ring in 0.3–0.6 s, a tick in an eighth of a second, an arrow in 0.4 s, a year or a value in about 0.35 s. Labels are typed at about 28 letters a second, most of them already there at 0 s.
- Printed words are on the acetate from the first frame; only their mark comes later. Every block is complete in its first frame: pieces are already on the table, strips already half out, the count already started.
- The count runs from an eighth to the full figure in 2.6 s while 36 frames are ticked off. Steps come on the beat (0.9 s by default): the number is written, ringed, the loupe moves on and an arrow points to the next. Chart strips are pushed out one after another within about 1.8 s and their values written as they arrive.
- Leaving: with `out`, the camera slides off sideways over the bare table, slow at first and then fast, smeared by its speed, and the layout is gone 0.8 s after `out`. The outro's `out` switches the table off: the tubes dip, come back for a moment and go out, and the room fades to black within about 1.6 s. With `out` 0 everything holds to the cut.
- Every scene is a pure function of time and seed: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a glass plate of the river, a lantern slide of the bridges with the loupe walking along the bridge, a strip, colour slides and a card on the table; the title printed on acetate with its kicker on tape, its word ringed | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence beside one photograph: a glass diapositive of the crossing, half inside its glassine sleeve, the loupe coming to rest on the people in the street, ringed | `kicker`, `text`, `out` |
| `blocks/number.html` | A figure counted while a contact sheet is checked: 36 frames ticked off, one ringed, the loupe drifting to it; the figure and its line on acetate | `value`, `decimals`, `prefix`, `suffix`, `label`, `out` |
| `blocks/steps.html` | Up to four steps as the same view (from the water tower) in four years on four carriers: lantern slide, glass plate, roll film, colour slide. A year in a step sets its picture; numbers in grease pencil, ringed on the beat, arrows between | `kicker`, `caption`, `step1`–`step4`, `beat`, `out` |
| `blocks/chart.html` | Up to six values as strips of negatives cut to length, pushed out from under an index card that names the rows; values written at the cut ends, the chosen one ringed and the loupe on it | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place: a big lantern slide of it, the loupe walking across, the spot ringed and an arrow from the name; a card with the catalogue number, slides beside it | `kicker`, `name`, `detail`, `out` |
| `blocks/compare.html` | Signature: then and now. An old glass plate and a new sheet film of the same street side by side (across in the wide frame, one above the other in the tall), matching points ringed on both and joined by grease lines while the loupe goes from one to the other; the years written over the pictures | `kicker`, `caption`, `left`, `right`, `out` |
| `blocks/outro.html` | The answer to the title: three plates back in their sleeves, a strip and the loupe at rest, the closing line on acetate and the thanks typed beneath; on `out` the table is switched off | `kicker`, `line`, `sign`, `out` |

Give a block 5–6 s, the steps block about `4 × beat + 2` s, and the outro at least 4 s with `out` 1.6 s or more before its end. Copy a block into `scenes/` and change it freely: choose the photograph and the carrier first (a glass plate for the oldest, a colour slide for the newest), then the detail the loupe goes to, then where the acetate with the words lies beside them.

## Kit

| File | What it holds |
| --- | --- |
| `kit/table.js` | `Table` (`begin`, `loupe`, `print`, `S`, `g`, `F`, `u`, `safe`), the materials (`plate`, `sheet`, `lantern`, `strip`, `contact`, `slide`, `paper`, `tape`, `acetate`, `sleeve`, `pencil`, `typed`, `paperGrain`), the grease pencil (`grease`, `curve`, `mark`, `hand`), `leave`, `INK`, `rng`, `wobble`, `cached`, `canvas` and the time helpers `ramp`, `E`, `clamp`, `lerp` |
| `kit/photo.js` | `photo`, `develop`, `SHOTS`: the invented city photographed in a year and developed as a negative, positive, print or colour slide |
| `kit/city.js`, `kit/m.js` | The invented city and its renderer, by year (from this project's `city-symphony` preset) |
| `kit/type.js` | `setType`, `printType`, `label`, `printLabel`, `setHand`, `printHand`, `setNumber`, `printNumber`, `ghost`, `typeBox`, `tableBox`, `runs`, `plain`, `DISPLAY`, `MONO`, `HAND` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `count` and the shared motion helpers |
| `kit/theme.css` | Tokens, the faces, the `.table` canvas, `.ghost` stand-ins |

A new scene: in a memoised setup, `new Table($('cv'), { width, height, seed })`, the layout per format and the photographs (`photo` is cached, so call it once there). Every frame: `T.begin(time, { cam })`, lay the pieces on `T.g` from the bottom up, set the loupe, write the marks, put the acetate down and print the words on it, then `T.print({ keep: [...type boxes] })`. Place the stand-ins with `ghost()` and return `{ actors }`.

## Don't

- No opaque thing that glows, no transparency drawn as a solid colour, no table without its light coming through what lies on it.
- No real photographs, no real places or landmarks, no recognisable faces, no real persons; no logo, brand, product, flag or emblem; no film-stock or camera maker in the edge print.
- No interface: no vector brackets, crosshairs, callout boxes, glowing outlines, magnifier circles that invert or tint. Marks are grease pencil, the loupe is glass.
- No words over a photograph or under the loupe, no words without a carrier, no words outside the sharp band.
- No photographs without grain, density and age, and no colour slide that looks new unless it is.
- No grid of pieces, no symmetry, no flat empty table with only text.
- No fast cuts or whips inside a block: the camera breathes and leaves once; the loupe glides.

## Pitfalls

- Frames on a strip came out black: the dark film base was multiplied over its own pictures. The base is now cut out where the frames and perforations are, so only the film lies over the light. The same mistake made slide windows black: a mount carries film only in its window.
- The first table was grey and dull. The acrylic is brighter, its falloff to the edges small and the vignette light: the table must read as a lamp.
- The first acetate looked like a panel in an app. It is now barely tinted, with a thin edge, a clipped corner, dust and scratches, and it is sized to its words.
- The camera's depth of field blurred the words at the top of the frame. The sharp band is widened over every box passed in `keep`; pass every type's `box`.
- An accent that broke over two lines got a ring on one line and an underline on the other. Accents that run on are one group and get one kind of mark.
- A ring round a short word ran into the words beside it and into the lines above and below. The ring is now a squarish oval that hugs the word, its wobble is the same size all round, and a ringed word gets a little extra room on each side.
- The loupe showed only sky, or came to rest on the value it was meant to show. Its path is set in the picture's own coordinates (fractions of the plate or slide), and in the chart it rests two and a half frames before the cut end, leaving the value free.
- The chart's first frame was nearly empty. The strips start more than half out and the loupe starts over them.
- Pencils and slides crept over the words in the square frame. Each format has its own layout, and the square place has no pencil.

## Lineage

Inspired by the Archive Lighttable style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it. `kit/city.js` and `kit/m.js` come from this project's own `city-symphony` preset.
