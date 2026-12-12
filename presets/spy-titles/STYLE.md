# spy-titles: art direction

The opening titles of a caper that was never filmed. Cut paper in vermilion, petrol teal, mustard, cream and black, laid on a coloured ground and shot a frame at a time under a rostrum camera: a slot opens on a pair of watching eyes, a courier with an attaché case walks along the top of a band, blinds tilt open on a lookout, a safe's dial clicks round, footprints cross a city map, a word is decoded on a cipher disk. Condensed capitals for titles, pasted a letter at a time, credit lines in wide-spaced capitals, sentences set plainly. For explainers with a secret, a puzzle or a chase in them: security and privacy, codes and cryptography, the history of espionage, detective stories, anything that ends in a reveal.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Link the lookout to the chase

Give the eyes a destination. In `roofs`, the moving wedge reaches down from the lookout. Cut to `eyes(S, x, y, width, { look, open })` on the beat when the runner crosses that wedge. Hold the pupils for two exposures, then snap `look` towards the new position. The reflected slits move with the pupils and disappear on a blink. Keep the runner on solid coping until the leap.

## The frame test

Pause any frame. It must pass for a frame from the opening titles of a 1960s caper, shot on a rostrum: a few big shapes cut from coloured paper with scissors, lying a hair above a flat coloured ground and throwing a small soft shadow down and to the right, black silhouettes acting among them, and condensed type, cut and pasted or set in spaced credit lines. Every frame has one idea you can name in three words: eyes in a slot, blinds on a lookout, a dial turning. The film's grain moves, the paper does not. A frame fails if it looks like a vector illustration (perfect edges, gradients, glows, outlines), like grunge (distressed type, scratches, dust), like a slide (a title and points on a colour), like a copy of a real title sequence, or if its smallest type cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#efe3c8` | Cream cartridge paper: the eyes, title letters, the map, the dial's face, the padlock, the moon. Type on dark grounds. |
| `--ink` | `#171412` | Black paper: silhouettes, the slot and the bands, frames, the table under the map. Type on light grounds. |
| `--red` | `#d4412a` | Vermilion: the ground of the opening and closing cards and of one side of a comparison; markers, cipher tiles; the marked word on paper and mustard. |
| `--teal` | `#1f6a66` | Petrol teal: the ground for sentences and the other side of a comparison, the far skyline of the place, the river on the map; mixed with paper, the map's blocks and parks. |
| `--mustard` | `#e2a530` | The ground of a number, lit rooms and windows, the caption card, the marked word and the credit on red, teal, black and night. |
| `--night` | `#16243a` | The night sky of the place; mixed with teal, its middle roofs and its clouds. |

Every scene has one ground and changes it from the scene before: red, teal, mustard, paper, night, black. On it lie black and cream and at most one more colour. Tints exist only as mixes of two tokens through `mix()`; there is no white and no colour outside the set.

## The medium, and how the kit makes it

- **The table.** One Canvas2D per scene (`sheet()`). Its unit `u` is 1 vmin and the margin is 6 u; `S.F` tells the format (`wide`, `tall`, or neither for 1:1). `S.begin(ground, time)` lays the ground and sets the weave. Each format gets its own composition.
- **Cut paper.** Every shape goes down through `cut()`: first its shadow, soft, down and to the right, from one lamp at the top left (`lift` from 0, pasted flat, to 3, held above the table), then the flat paper, then the paper's fibre clipped to it in the piece's own transform, so the fibre travels and turns with the piece. Cream paper gets dark fibres, multiplied; black and coloured papers get pale ones, screened.
- **Scissors.** `rect`, `box`, `disc` and `shape` cut their outline with `scissorPath()` or `scissorCircle()`: the edge wavers by a tenth of a vmin at snips 5 vmin apart, seeded by the piece's `key`, so a piece keeps its edge from frame to frame and a growing band keeps its old snips. Silhouettes, the slot's eyes and the type are cut clean, with a blade.
- **Film.** `film()` lays the grain in soft light over everything: one tile of noise at a new seeded offset twelve times a second, with a faint flicker of the lamp. The gate weave moves sheet and type together by about a pixel, twelve times a second.
- **On twos.** Whatever is animated by hand under the camera changes twelve times a second (`onTwos(time)`): walks, eyes, blinds, the dial, the trail, the tiles. Slides, drops and wipes, which the camera operator would pull on a peg bar, run smooth.
- **A second table.** `layer(S)` returns a table of the same size for what never changes, such as the map: draw it once in `once()` and lay its canvas into each frame with `drawImage`.
- **Type** is HTML over the sheet. It throws the paper's shadow (`--lift`) and weaves with the sheet. Titles go through `cutLetters()` and `pasteLetters()`: every letter its own scrap, turned a degree or two and set a hair off the line, pasted one per exposure and a little large on its first. Sentences go through `setLines()` and `slideLines()`, one mask per line; credits through `credit()`, a wipe.

## Shapes, line and light

- Shapes are cut with scissors from flat paper: bands, rectangles, discs, rings, triangles, a silhouette in one piece. Nothing has an outline or a stroke; the thinnest thing is a strip of paper a third of a vmin wide (a cord, an aerial).
- One lamp at the top left. Every piece throws its shadow down and to the right, longer the higher it lies. Pieces lie on each other: a silhouette on a band, slats over a lit room, a card on a map. There is no other shading: no gradients, glows or highlights.
- Big flat areas. The ground fills the frame and one shape (the band, the window, the dial, the map, the disk) holds a third of it or more; most frames have a shape running off the edge. Type keeps to the ground or to a band or card of its own, never over a busy picture.

## People, places and things

- **People** are black silhouettes in profile with long-legged 1960s proportions (`person()`): the courier, with a bob, an A-line coat belted at the waist, boots and an attaché case, and the lookout, with short hair, a turtleneck under a jacket and binoculars. Heads are cut in one smooth sweep (`smooth()`) with brow, nose and chin; bodies and limbs are cut straight. They walk, run, leap and watch, at any size from a walker on a band to a lookout seen from the waist up behind the blinds. A foot on the ground stays flat and does not slide (`phaseFor()` turns distance into stride), a foot in the air follows its shin. No faces but the eyes in the slot.
- **Places** are built in planes that darken towards the camera, so a black figure always has a lighter plane behind it. `roofs()` is the old town at night: a paper moon with short strips of cloud sliding past it, a far skyline in teal with a few lit windows, middle roofs in deep blue with chimneys, a water tank and aerials, windows going on and off on the beat and smoke rings, and two black near roofs with a gap that the courier leaps in front of the moon while the lookout watches from a roof of the middle plane. The planes move at 0.15, 0.5 and 1 of a slow pan, and come up and sink away one after another (`drop`).
- **Things** are few, and they work: the eyes look and blink (`eyes()`, with a wink), the blinds tilt slat by slat (`blinds()`), the dial clicks a hundredth of a turn at a time (`dial()`), the padlock's wheels roll like a counter and its shackle springs up and swivels open (`padlock()`), the cipher disk's inner wheel turns by the key (`cipherDisk()`), shoe prints walk a route (`footprintPath()`).

## Type

- Big Shoulders (bundled, OFL, variable in weight and optical size) is the one typeface: a condensed sans with the bones of a sign painter's capitals. Display 860 in capitals (`.display`, line height 0.88), headline 760 (`.headline`), lead 620 (`.lead`), text 560 (`.text`), credit 700 in capitals spaced 0.22 em (`.credit`), figures 880 with tabular numerals (`.figure`).
- Titles are capitals, cut and pasted. Sentences keep their capitals and lower case, since German nouns need them. Credits (kickers, names, sources, notes) are one line of spaced capitals and are never wrapped: keep them short.
- Flush left. Headlines balance their lines; `setLines()` brings a lone last word down with the one before it when that adds no line.
- Sizes: titles 10–19 u, the number up to 30 u, statements 7.4–10 u, captions 6.4–8.5 u, leads 4.4–6 u, credits 2.7 u. Three sizes per frame at most, plus the credits.
- `*word*` sets one word per sentence in mustard on red, teal, black and night, and in red on paper and mustard.

## Motion

- The beat is 132 BPM (`BEAT` = 0.455 s), swinging. The main move of a scene lands on a beat; lines slide in a quarter or a third of a beat apart.
- Pieces shoot in with `E.outQuint` or drop into place with `E.back`, a small overshoot, the way a cut-out is slapped down; they leave with `E.inCubic`. A band shoots across, then opens; a window drops in; a dial swings in from the side; a map is laid in and pulled away.
- Hand animation is on twos: the walk, the eyes, the blinds, the dial's clicks, the trail of prints (the newest still lifted), the tiles turning over, the letters, each pasted a little large for an exposure.
- The camera moves only in the place: a pan of 1.2 % of the width a second.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. Edges, textures, grain and weave are seeded.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening card: a black slot shoots across the red ground, a pair of eyes opens in it and looks about, the slot opens into a band and the title is pasted in letter by letter while the courier walks along its top edge | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence beside a lit window on teal: the blinds tilt open slat by slat on the lookout, who raises his binoculars | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One number on mustard beside the black door of a safe: its dial turns right, left and right on the beat, the number counts with the turns and the handle drops | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | Four stops on a city map with a river and its bridges: a trail of footprints walks the streets from stop to stop, each stop a numbered red marker with its name beside it where there is room; the caption on a mustard card | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/compare.html` | Two amounts on a split screen, red and teal under a black band with the question: a small padlock springs open when its counter stops, a big one keeps rolling and holds | `kicker`, `caption`, `leftLabel`, `leftValue`, `leftUnit`, `rightLabel`, `rightValue`, `rightUnit`, `out` |
| `blocks/place.html` | A place, fully dressed: the roofs at night with moon, clouds, lit windows and smoke rings, the courier leaping a gap and the lookout watching, on a slow pan; the name in the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/cipher.html` | Signature: a word decoded on a cipher disk; the inner wheel turns by the key, the pointer swings letter by letter and red cipher tiles turn over to their plain letters | `kicker`, `word`, `key`, `note`, `out` |
| `blocks/outro.html` | The end card: the slot and its eyes again, the closing line pasted into the band, the courier walking away out of the picture, a wink | `kicker`, `line`, `sign`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. Values in `compare` keep the decimals they are typed with. Copy a block into `scenes/` and change it freely: its compositions are examples of the medium, not a template to repeat. A new composition starts with the one idea of the frame, the ground it lies on and where the type stands, before any code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/cut.js` | The table and the paper: `BEAT`, `E` (easings), `ramp`, `life`, `onTwos`, `lerp`, `clamp`, `tokens`, `mix`, `frame`, `sheet`, `layer`, `cut`, `scissorPath`, `scissorCircle`, `at2`, `rect`, `box`, `disc`, `shape`, `film`; type `metrics`, `baselineIn`, `capTopIn`, `lastBaselineAt`, `setLines`, `slideLines`, `at`, `credit`, `cutLetters`, `pasteLetters` |
| `kit/motifs.js` | `poly`, `smooth`, `dot`, `limb`, `stride`, `person`, `phaseFor`, `eyes`, `blinds`, `dial`, `padlock`, `footprintPath`, `footprint`, `roofs`, `cipherDisk` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `clamp01`, `between`, `ease`, `interpolate`, `splitWords`, `markup`, `fitText`, `count` |
| `kit/theme.css` | The papers as tokens, `--lift`, Big Shoulders, `.sheet`, `.type`, `.film`, `.ink`, `.display`, `.headline`, `.lead`, `.text`, `.credit`, `.figure`, the line masks `.ln`, `.li` and `.set`, the cut letters `.cl` |

A new scene: in `once()`, `const S = sheet(canvas, {width, height, seed, type: typeLayer})` and `film(filmCanvas, {width, height, seed})`; read `S.F` for the format and its unit. Every frame call `S.begin(ground, time)` and the film's `draw(time)`, then cut the pieces back to front, each through `cut()` or a piece function, with hand-animated parts driven by `onTwos(time)`. For each text set its size and measure, `setLines()` it (titles: `cutLetters()`), place it with `at()` so a cap height or a baseline falls on a band or an edge, then `slideLines()`, `pasteLetters()` or `credit()` it with its entrance time and `out`. Return the main pieces and texts as `{ actors: [...] }`. Give every scene its own seed and every piece its own key.

## Don't

- No gun barrels, iris openings, spirals, keyholes, burning fuses, playing cards or roulette; no figure in a hat and trench coat; no numbers that point at a famous agent. No recreation of a real title sequence, poster, character or logo.
- No distressed or grunge type, scratches, dust, burns or vignettes: the grain is the only noise, and it is fine.
- No outlines, gradients, glows, blur or 3D; no colour outside the tokens, no tint that is not a mix of two of them.
- No centred type, type on a curve or at an angle (a cut letter's turn of a degree or two aside); no sentences in capitals.
- No hand animation at the full frame rate (a walk or a blink at 30 frames a second looks digital) and no shaking camera.

## Pitfalls

- The courier ran unseen across the roofs: black on the black middle roofs. Planes now lighten with distance (black near, deep blue middle, teal far), the lookout stands where the far skyline is behind him, and the leap happens in front of the moon.
- A full figure behind the blinds read as a post in the window. The lookout is seen from the waist up, his head just under the top of the frame; at that size heads cut as polygons looked faceted, so heads are smooth curves now.
- `fitText()` takes its sizes in vmin; a size passed in pixels made the title fill the band many times over.
- Black credits on teal and on the black safe door could not be read. Credits are cream or mustard on dark grounds, and the number's credit stands over the number, on the mustard.
- Title letters taken off at their pasting pace were still on the red after the band had closed. All letters leave within a quarter of a second.
- A padlock stopped mid-roll showed halves of figures. The wheels work as a counter (a wheel moves only while every wheel after it goes from 9 to 0) and stop on whole steps.
- Long strips of cloud across the moon read as bars. Clouds are short, round-ended and only a shade off the sky.
- A barge drawn over the map sailed across its bridges. The bridges it is passing are laid again on top of it.
- The padlocks dropped out at the exit and fell across their numbers. A piece leaves by a way that crosses no type; the locks pop out where they stand.

## Lineage

Inspired by the 60s Spy Title Sequence style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
