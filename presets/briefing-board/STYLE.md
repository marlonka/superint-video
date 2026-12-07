# briefing-board: art direction

An engineering wall in office light, where a team weighs its options and decides. A white enamel board with a fine grid, in an anodised aluminium frame with a tray of markers under it; the light of a tall window falls across it from the left in a slanted warm band, a cooler ceiling light fills the rest and fades towards the floor. On it, squared up in rows, the options as a design office keeps them: dimensioned drawings in first-angle projection, photographs of the prototypes, of the test rig and of the wall they go on, all made in code, load and vibration plots, cards with the key figures, test reports, step cards, a schedule, sticky notes and quick sketches in marker on the enamel itself. Round magnets, push-pin magnets and strips of masking tape hold every sheet, and everything casts a soft shadow away from the window. The marker decides: blue for points and notes, red for what matters, black for sketches. Geist for print, JetBrains Mono for figures, Caveat for the hand. For design reviews and comparisons, decisions between options, engineering explainers, test results, requirements and trade-offs, and project briefings.

This file is the look contract: palette, medium, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a real wall in a real office: a board you could touch, lit unevenly by a window and a ceiling light, with paper that lies on it and casts shadows, prints with a sheen that moves as the camera moves, magnets that stand off the enamel, tape you can see through. The wall is kept in order: every sheet squared to the grid with a slight turn, nothing piled on anything else, one thing per place. What the block is about is the largest thing in the frame and the marker has touched it; the rest of the wall stays readable but quiet around it. A drawing is a proper drawing (views in projection, dimensions taken from the part, a title block), a plot is a proper plot (axes, units, a scale), and the photographs show the same parts the drawings show. A frame fails if the light is flat, if a sheet floats without a shadow or a holder, if a magnet hides the print it holds, if the marker crosses out or rings the wrong thing, if two notes read as one, if a real photograph, product, brand, company or test lab appears anywhere, or if the wall turns into a heap.

## Beside its neighbours

`whiteboard` draws a lesson on a glossy board stroke by stroke; here the board is a wall of printed matter and prints, and the marker only marks, scores and decides on what is pinned there. `chalkboard` is chalk on slate, written and rubbed out; nothing here is rubbed out, the wall keeps its history. `archive-lighttable` lays old photographs on glowing glass, seen from above; here new prints hang on a wall in room light as evidence for a choice. `halftone-dossier` prints a case file in dots on a desk with red string from pin to pin; here the print is clean office paper and full-tone photographs, and the story is a decision between options, not a case. `editorial-data` sets a chart as a graphics desk would; here the chart is a printout on the wall that the room argues over in marker. This project's `teardown` takes a device apart in 3D on a bench; here the parts are on paper and in photographs, side by side, and the question is which one to take.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#e3e5e2` | The lit board seen as a whole: the colour every block starts from and ends on |
| `--wall` | `#d7d2c9` | The office wall round the board |
| `--board` | `#f2f4f2` | The enamel, under a grid of blue-grey lines every 25 mm and stronger ones every 100 mm |
| `--paper` | `#fcfbf8` | Printer paper; cards are pure white, sticky notes `#f5e17a` |
| `--ink` | `#1e2227` | Print |
| `--soft` | `#5c636b` | Small print (`#6a7178` on the sheets) |
| `--a`, `--b`, `--c` | `#2f6fd6`, `#e07b1c`, `#2c9a6a` | The three options, wherever they are printed: their tags, bars, curves and card bands |
| `--marker` | `#d3261e` | The red marker: the requirement, the totals, rings, ticks, crosses, the verdict |
| `--marker-blue` | `#1f4fb8` | The blue marker: points, notes, the signature |
| `--marker-black` | `#24262a` | The black marker: sketches and the odd note |

Holders keep their own colours: magnets red `#d63b2d`, blue `#2b62b8`, yellow `#f0c030`, black `#2b2d31`, white `#f1f1ee`, green `#2f9a5e`, orange `#ea7d1f`, each a lit dome with a highlight; push-pins have a steel foot; masking tape is `rgb(236, 225, 192)` at 80 %. The light map multiplies the whole frame: about `rgb(230, 233, 236)` high up, `rgb(184, 186, 191)` towards the floor, the window band `rgb(255, 249, 238)`.

## The medium, and how the kit makes it

The wall is a world in millimetres, filmed square on by a camera on a rostrum (`kit/board.js`): `x, y` the wall point in the middle of the frame, `z` pixels per millimetre, moved between keys that each name a wall rectangle to fill the frame with (`cameraAt`), with a slow drift. Each frame is four layers: a canvas with the wall, the board and everything on it (paper, prints, their shadows); `#world`, a DOM layer where 1 px is 1 mm of the wall, carrying the type Studio can edit on its sheet (each sheet's layer follows the sheet's pose); a canvas for the marker and the holders; and a canvas of light multiplied over all of it. A last layer in the ground colour covers the entrance and the exit.

Light is what makes it a place: a map of the room's light, built once per board, is drawn under the camera and multiplied over the frame, and a vignette darkens the corners a little. Shadows are blurred nine-slice sprites, never canvas shadow blur: every sheet casts a tight one where it touches and a softer, wider one where it lifts, its lower half curling a hair away from the light; a magnet's shadow falls a few millimetres away from the window, a push-pin's long and thin. The enamel and the photo prints carry a soft gloss that slides as the camera moves.

Print is drawn in each sheet's own millimetres (`kit/print.js`): the drawings of the consoles in three views at 1:5 with visible, hidden and centre lines, dimensions taken from the part, a title block and zone marks; force over deflection to the break; the response over frequency with the fan's band; the scoring table with its cells left empty; bar charts; cards, reports, step cards, a schedule, the elevation of the house at 1:25.

The photographs are taken in code (`kit/photos.js`) in the small WebGL2 studio of this project's teardown preset: each prototype lying on its side on a paper sweep under a softbox with a bolt and a washer for scale, the cast console on the blue-grey plate of a test rig under a hydraulic cylinder with a dial gauge, and the outdoor unit on two consoles on a rendered house wall in afternoon sun. The consoles are built from the same geometry as their drawings (`kit/study.js`). Each photograph is rendered once per page and printed with a warm grade, a lifted black, a vignette and a fine grain.

The marker (`kit/marker.js`) draws polylines in wall millimetres with a hand's wobble, at a hand's pace, multiplied so crossings darken; Caveat is revealed from the left at writing speed. Strokes are planned on a timeline (`plan`) and drawn up to the moment (`ink`), so every frame is a pure function of time.

## What is on the wall

The default study: three prototype wall consoles of our own design for the outdoor unit of a heat pump (a galvanised steel angle, a blasted aluminium casting, a printed lattice), tested for strength, stiffness and vibration, weighed, priced and scored. Every figure on the wall comes from one place (`kit/study.js`), so the table, the plots, the cards and the drawings agree. Round a block's own sheets the rest of the wall is filled from a fixed plan of 8 × 4 cells (`kit/backdrop.js`), each thing once: the options side by side along the top with their drawings, photographs and cards, then plots, the rig, the house, reports, step cards, a schedule, sticky notes, notes and two sketches in marker. Nothing on the wall is a real product, maker, company or test lab, and nothing carries a logo.

## Type

Titles printed on a sheet in Geist 800 at −0.035em and 0.98 line height; lines in Geist 600 at −0.02em; sub lines and small print in Geist 400 in `--soft`. Heads of sheets in JetBrains Mono 700 capitals tracked 0.08em, figures on the forms in JetBrains Mono with tabular figures. Everything the marker writes is Caveat 700: points about 16 mm high, totals 17, notes 30 to 42, the verdict 54, a block's key figure up to 150 with its unit at 60 % of it. Type in `#world` is sized in px meaning millimetres on the sheet. Numbers follow the page's locale: `9,2 kN`, `4,5 kN`.

## Motion

Sheets go up the way hands put them up: each comes in from off its place, held off the board (its shadow far and soft), turning a little, and lands in about half a second, its shadow tightening; its holders snap on as it lands, a magnet coming in larger with a far shadow and settling in 0.2 s, tape laid on from one end. Once up, nothing on the wall moves again; only the camera does, in slow push-ins and backing off to take in what comes next, with a faint drift. The marker writes and draws at a hand's pace, one stroke after the other with a short lift between: points column by column, then the totals, then the ring, then the tick and the words. Every block fades in from the ground colour over 0.4 s; the exit fades the type over 0.35 s while the camera backs off a little and the frame dips to the ground colour in 0.75 s: the last frame of a block is bare ground.

## Blocks

| File | Shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The wall before the meeting: the options are up, the cover sheet with the question goes up last and is held by two magnets, and someone writes on it in blue what today is for while the camera moves in | `title`, `kicker`, `note`, `out` |
| `blocks/verdict.html` | Signature: the scoring table with the options' photographs beside it; the points go in column by column in blue, the weighted totals in red, the highest total is ringed, its photograph ticked and the decision written beside it with an arrow to the ring | `title`, `options`, `criteria`, `pointsA`, `pointsB`, `pointsC`, `winner`, `verdict`, `out` |
| `blocks/chart.html` | A printed bar chart of a test result with the rig's photograph beside it; the requirement is drawn across by hand and labelled, the bars that miss it are crossed out, the best value is ringed and ticked | `title`, `sub`, `labels`, `values`, `unit`, `decimals`, `limit`, `limitLabel`, `lower`, `out` |
| `blocks/number.html` | A test report pinned up; its key figure is written large in red beside it, ringed, with an arrow from the break on the report's curve and a note in blue | `value`, `unit`, `label`, `kicker`, `note`, `option`, `out` |
| `blocks/statement.html` | One sentence printed large on a sheet held by four magnets; the marked words are underlined twice in red | `text`, `kicker`, `out` |
| `blocks/steps.html` | A procedure as step cards under a taped title strip, pinned one after the other, each ticked in its box when done | `title`, `steps`, `out` |
| `blocks/place.html` | The elevation of the house wall at 1:25; the unit is ringed, an arrow runs to the photograph of it on the wall, and a note says where it is | `place`, `kicker`, `note`, `out` |
| `blocks/outro.html` | The decision sheet next to the scored table: ticked in red and signed in blue; then the camera backs away until the whole wall is in view while the room light falls towards evening | `title`, `text`, `sign`, `out` |

Every block works in 16:9, 9:16 and 1:1, returns its sheets and its type as actors and ends on the bare ground after `out`.

## Kit

| File | What it gives |
| --- | --- |
| `kit/board.js` | The medium: `stage`, the camera (`look`, `cameraAt`, `screenBox`, `viewOf`), the board in its frame (`drawBoard`), the room's light (`lightMap`, `light`), items with their shadows and poses (`drawItem`, `poseOf`, `cssPose`), photo prints (`paintPhoto`), holders (`magnet`, `pin`, `tape`, `drawHolders`), `bare`, `SIZE`, `COL` |
| `kit/wall.js` | How a block films its wall: `item`, holders (`corners`, `topMagnet`, `topPin`, `topTape`), `frame` (one moment: camera, board, items going up, type, marker, holders, light, entrance and exit), `exits`, `onSheet`, `hang`, `sheetType`, `actorsOf` |
| `kit/backdrop.js` | The rest of the wall: `backdrop({ keep, seen, avoid })` from the plan of cells, `seenBy`, `BOARD` |
| `kit/print.js` | Print: `paintDrawing`, `paintLoad`, `paintSpectrum`, `paintTable` with `tableCells`, `bars`, `paintCard`, `paintCover`, `paintReport` with `reportBreak`, `paintStep`, `paintPlain`, `paintSchedule`, `paintSticky`, `elevation`, `wrap`, `say` |
| `kit/marker.js` | The hand: `ring`, `tick`, `cross`, `underline`, `strike`, `arrow`, `bracket`, `shapes`, `plan`, `ink`, `writeEl`, `handWidth`, `INK` |
| `kit/scoring.js` | `scoring`: the points, totals and ring of the scoring table, for the verdict and the outro |
| `kit/study.js` | The default study (`studyOf`, `OPTIONS`, `CRITERIA`, `SCORES`, `OPTION_COLORS`), load curves and responses, the consoles' geometry (`consoleOf`, `viewOf`) |
| `kit/photos.js` | `photo('angle' \| 'cast' \| 'lattice' \| 'rig' \| 'facade')`, `develop`, `FINISH` |
| `kit/studio.js`, `kit/engine.js`, `kit/shaders.js`, `kit/forms.js`, `kit/m.js` | The WebGL2 photo studio from this project's teardown preset: renderer, soft shadows, room light, materials, meshes, maths |
| `kit/kit.js`, `kit/theme.css` | Text helpers, formats, fonts; tokens and classes (`.p-kicker`, `.p-title`, `.p-line`, `.p-sub`, `.p-figure`, `.p-label`, `.hand`) |

## Don't

- Don't pile things up or overlap sheets: the wall is kept in order, and the order is part of the look.
- Don't use a real photograph, product, maker, company, brand or test lab, on a sheet, a card or in a photograph; the options are prototypes of our own design.
- Don't use red for anything but what matters; blue is for points, notes and the signature, black for sketches.
- Don't let the marker hide what it marks: rings go round, underlines go under, crosses go over a bar and not over its value.
- Don't move a sheet once it is up, and don't let anything slide across the board: only the camera moves.
- Don't flatten the light or drop a shadow: the window band, the falloff and the shadows are what make it a wall.
- Don't paint a block's own words on the canvas: what Studio should edit lives in `#world` on its sheet.

## Pitfalls

- `#world` is 1 px = 1 mm: a 13 px title is 13 mm high on the sheet. Hang a sheet's type with `hang` so it follows the sheet as it goes up; place type off any sheet (the verdict, a figure, a note) in wall millimetres.
- Corner magnets sit 14 mm in from the corners with a 12 mm radius: start type 34 mm in from a sheet's left edge or below 30 mm, or the magnet covers it.
- A ring round handwriting must hold its glyphs: measure the element and make the ellipse about 1.2 times the text's width; write a unit smaller than its figure so the ring stays narrow enough for a tall frame.
- A chart's requirement line must not run through a printed value: `bars()` moves a value into its bar when the limit is near; ring the value where `labelAt` says it is.
- The backdrop moves things within their cell to clear `keep` and leaves out what does not fit; keep handwriting well clear of a block's own writing so two notes never read as one, and pass `avoid` for what the block shows itself (its rig, its report, its photographs), or it is on the wall twice.
- Photographs are rendered once per page in one WebGL2 context and copied into canvases; pass `seen` so cells the camera never sees never take theirs.
- The backdrop's notes and sketches are planned at negative times so they are complete in the first frame; a block's own strokes start after its sheets have landed.
- The forms print a few words (`say`) in German or English after `<html lang>`; the default study and the backdrop are German like the film's default language. For a film in another language change them in `kit/study.js`, `kit/print.js` and `kit/backdrop.js`.
- The exit must reach the bare ground: check the frame after `out` + 0.75 s.

## Lineage

Inspired by the Engineering Briefing Board style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it. Its whiteboard of cut-out photographs is answered here with a wall in real light that is kept in order: drawings, plots and prints made in code from one set of parts, photographs taken in a studio in code, holders and paper with their shadows, and a marker that fills in the scores, rings the winner and signs the decision.
