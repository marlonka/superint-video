# spreadsheet: art direction

A film that never leaves a spreadsheet. The frame is always a sheet of our own, edge to edge: a formula bar at the top, column letters and row numbers that follow the camera, tabs and a status line at the bottom, and between them an endless grid of cells over which the camera glides and zooms, from one cell big enough to read its figure to a whole block of a thousand. Everything the film says is written into cells: a title is typed into a merged block, a number is a formula that outlines its range in colour and counts up when it is entered, a list is a table whose statuses turn to done, a chart is bars of cells growing out of the grid and then sorting themselves, a place is a cell on a map made of cells, and in the style's own move one cell stands for one thing and a thousand of them are entered, then sorted into bands. Conditional formats wash whole regions in a teal-to-vermilion scale, so the sheet is never a grey table. Use it for data literacy, finance, budgets, surveys, analytics, statistics, anything counted, and for films that should teach how to think in rows and columns.

Its neighbours: `editorial-data` sets a finished chart the way a newspaper's graphics desk would, in a serif with notes on poles; here nothing is finished, the viewer watches the sheet being filled and the figures being worked out, in the grid itself. `swiss-motion` composes posters on a typographic grid; here the grid is a working spreadsheet with addresses, formulas and selections. `data-sculpture` builds figures as objects in a studio; here everything stays flat and on screen. `ascii-crt` draws with characters on a terminal; here cells carry colour, words and numbers. `screencast` records an app with a cursor and a guide; here there is no window, no cursor and no character: the active cell is the hand, and the sheet fills the frame. Take `spreadsheet` when the numbers, and how they are reached, are the story.

This file is the look contract: palette, medium, the sheet, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from a spreadsheet nobody has seen before, used by someone who knows exactly what they are doing. The chrome is there (formula bar, letters, numbers, tabs) and agrees with the picture: the address names the active cell, the formula bar holds what is being typed, the active column letters and row numbers are vermilion. Cells fill the frame to every edge; the sheet's own edge (left of column A, above row 1) is never seen unless the camera stands at A1 on purpose. One thing is active: a cell being typed into, a range outlined by a formula, a selection with its fill handle, a block being sorted. Colour comes from formats with a meaning (a scale, a rule, a category, a status), never from decoration. The words that matter are large enough to read on a phone (24 px or more at 1080p for anything the narration names). A frame fails if it looks like a real spreadsheet program (a ribbon of tabs and icons, a green or blue program colour, an "fx" label, a known logo or file name), if a word floats outside a cell, a block, a note or the chrome, if a figure contradicts its formula, if a real company or brand appears in the data, or if a flash lights most of the frame.

## Palette

Warm paper cells, inky words and figures, one vermilion for everything active, and two families of formats: a diverging scale for values and six categories for kinds. Tokens in `kit/theme.css` (the full set is `C` in `kit/sheet.js`):

| Token | Hex | Use |
| --- | --- | --- |
| `--paper` | `#fdfcf9` | the cells, merged blocks; the film's background |
| `--grid` | `#e6e2d9` | the grid lines (one device pixel) |
| `--head` | `#f3f1ec` | column letters, row numbers, tabs, header rows, totals rows |
| `--head-line` | `#dcd8cd` | the chrome's hairlines |
| `--ink` | `#1b1f24` | words and figures, the border of a merged block |
| `--ink-2` | `#5c6169` | quieter words: subtitles, the label under a result, header cells, the workbook's name |
| `--ink-3` | `#9aa0a6` | letters and numbers in the headers, ids, quiet figures |
| `--accent` | `#f0441b` | vermilion: the active cell and its headers, the caret, label cells, accent words, the one bar or count that matters |
| `--accent-soft` | `#ffe4da` | under accent words, active headers, the "=" tile, cells a rule picked |
| `--teal` | `#127c7a` | the first category; formula references to figures |
| `--ochre` | `#d99a1e` | the third category |
| `--plum` | `#7a4fa0` | function names in formulas; the fourth category |
| `--sky` | `#2f7fd0` | the fifth category |
| `--moss` | `#3f9b4f` | done: statuses, ticks, a full progress bar |
| `--scale-cool` / `--scale-mid` / `--scale-warm` | `#0f5f66` / `#f4f1e8` / `#b9372f` | the ends and the middle of the diverging scale |

The diverging scale runs `#0f5f66`, `#2b8f8a`, `#8fcdbf`, `#f4f1e8`, `#f7c58f`, `#ee7d4f`, `#b9372f`; values are stretched by 2.3 around their middle so a field of values shows both ends. The sequential scale for shares runs from `#f2f6f1` to `#14696d`, softened a quarter towards paper. Categories go teal, vermilion, ochre, plum, sky, moss, each with a soft partner (`#d5efec`, `#ffe4da`, `#fbefd2`, `#ece3f5`, `#dcebfb`, `#e0f2df`) for the cells a bar has not reached yet. The map has its own two ramps: sea from `#0d5560` to `#bfe0d6`, land from sand `#f5f0e1` to ochre `#a9763c`. A note card is `#fffdf6`. No rainbow scale, no gradients inside a cell, no shadows except under a note.

## The medium, and how the kit makes it

One Canvas2D per scene at the output's resolution, drawn again from nothing for every frame. The sheet is laid out in sheet units (su): a column is 88 su wide and a row 34 su high, and at 1080p and a zoom of 1 one su is one pixel (the unit scales with the frame's shorter side). The camera is a list of keys `{ t, x, y, z, d }`: the sheet point in the centre of the viewport and the zoom; it rests on a key and moves to the next over `d` seconds with a smootherstep, the zoom in its logarithm. A key with `corner: true` moves the viewport's top-left corner on a straight line instead of its centre, so a pull-back from a heading in the corner never cuts the heading off. `focus(S, rect, { fill, zmax })` frames a rectangle and keeps the view off the sheet's negative side. Zooms run from about 0.35 (a whole map in one frame) to about 2 (one cell and its formula).

`shoot(S, time, { cam, G, out, from, fills, draw, ui })` makes a whole frame: paper, the scene's fills (colour scales, maps), the grid lines over them (they fade out when rows get shorter than 16 px), the scene's contents, the exit, and last the chrome in frame pixels. Columns are a model `G` with `x(c)` and `w(c)`, so a scene can fold columns away (`cols({ 3: 1 })` hides column D) or give a run of them the width of a row (`narrow(c0, n)`: square cells for a unit chart); the chrome's letters follow whatever `G` says.

Everything is a pure function of time: the camera, the typing, a count, a sort, the wave of a format.

## The sheet

The chrome (`chrome()` in `kit/sheet.js`), sizes in px at 1080p:

- The formula bar, 66 high on `#f8f7f3`: a white chip with the active cell's address in mono (18), an "=" tile (vermilion on its soft partner, 34 square, our own mark instead of a function label), then the cell's content as it is typed: words in Geist 600 (20), formulas in mono (20) with function names in plum and each reference in the colour of its outline; a vermilion caret. On the right, a round chip with a four-cell glyph in teal and the workbook's name ("Arbeitsmappe", "Workbook"; a tick once saved); in 9:16 the chip gives its room to the formula.
- Column letters (30 high) and row numbers (54 wide) on `#f3f1ec`, in Geist 500 (14) and mono (13), in ink-3; the columns and rows of the selection are vermilion on their soft partner with a 3-px vermilion edge. When columns get narrow, letters thin out; when rows get short, numbers do.
- Tabs and status (46 high): the tabs carry the scene's kicker and the sheet's other pages ("Daten", "Notizen", "Karte"), the active one white with a vermilion top line; on the right a statistic of the selection in mono 700 (a mean and a sum, a count, "1 Zelle ≙ 250 m"; not in 9:16) and the zoom in mono (14).

In the cells:

- The active cell or range: a 3-px vermilion border (in frame pixels, at any zoom) with a fill handle, a white-ringed square of 8 px at its lower right. It moves with the work; there is no cursor.
- A formula's references: a dashed 2.2-px border in their colour with a 9 % tint, the dashes marching slowly, as long as the formula is being typed or looked at.
- Label cells: three cells (or as many as the words need) in solid vermilion with white Geist 700 (17 su): the kicker above a block.
- Merged blocks for anything the viewer reads: paper over the grid with a 2.2-su ink border; the words set inside with a padding of 26 to 28 su.
- Tables: a header row on `#f3f1ec` in Geist 700 (15 su), figures right-aligned in mono, words left-aligned in Geist, ids in ink-3; a totals row under a 2-su ink line.
- Formats: colour scales behind values (figures in white at 78 % on dark cells, in ink at 50 % on light ones, only once rows are taller than 19 px), rules that tint chosen cells vermilion and set their figures bold, data bars (cells inset by 10 su), status cells that turn moss with a tick drawn in a circle.
- Notes: a small vermilion triangle in the cell's top right corner and, when it opens, a card on `#fffdf6` with a hairline, a 3-su vermilion bar on its left, the head "Notiz" in vermilion and the words in Geist 500 (22 su), with the only soft shadow in the style.
- The map: every cell coloured by the height of its ground (three octaves of noise, the noise 2.5 times finer down than across so landforms stay round in wide cells); the place is a vermilion cell with a white dot and a ring that keeps widening from it.

The sheet speaks German or English: `tr()` reads `<html lang>`, so functions are `SUMME`, `MITTELWERT`, `ZÄHLENWENN`, `SORTIEREN` with `;` between arguments in German and `SUM`, `AVERAGE`, `COUNTIF`, `SORT` with `,` in English, and figures are written with the language's separators (`parseNumber`, `formatNumber`). All data is invented or general; no real company, brand or product is in the sheet.

## Type

- Geist for every word, JetBrains Mono for every figure, address and formula (both from the tool's own library). Geist 800 for titles, headings, closing lines and the place's name; 750 for a statement; 700 for labels and header cells; 600 for list rows and table labels; 500 for subtitles, notes and captions. Mono 700 for the result, counts and totals, 400 for figures in cells.
- Sizes in su, 16:9 / 9:16 / 1:1 (times the zoom for px at 1080p): the title 104 / 100 / 92 and its subtitle 34 / 34 / 30; a statement 86 / 74 / 68 and its note 25; a heading over a table or chart 60 to 70 (50 to 58 in 1:1); list rows 34 / 38 / 27; a chart's labels 30 / 34 / 25; the result 230 / 250 / 180 at most; a place's name 70 / 72 / 60; a unit chart's legend 28 / 32 / 42 (it is seen from further out in 1:1); the closing line 100 / 96 / 84. Figures in cells are 13 to 16 su: texture up close, never what the narration asks the viewer to read.
- `setText()` fits words into a block in a given number of lines, shrinking them if it must, and balances the lines; `put()` sets a cell's content (right for figures, left for words) and shrinks it to the cell's width; `figure()` sets a big number in mono with its comma and points at half a digit's width, so digits keep their place while they count.
- Accent: `*word*` is set in vermilion and, once its words are typed, a soft vermilion stroke sweeps under it from left to right.
- Words are typed: titles at about 15 letters a second, statements at 19, formulas at 13 (so the reference can be seen being built), labels and notes at 40 to 44, each letter between 0.55 and 1.45 of the mean pace and a space a little longer. Figures, tables and maps that the sheet already holds are there from the first frame and are only formatted, counted or sorted.
- Studio edits the words through transparent HTML stand-ins (`.proxy`) laid over the drawn letters; what is seen is always the canvas.

## Motion

- The active cell leads. A beat begins with the selection moving to a cell, a formula being typed or a range being outlined; then the sheet answers: a count, a format, a growth, a sort.
- Typing and entering: the caret stands after the last letter and blinks once the typing is done (1.1 s period). A formula is entered 0.35 s after its last letter: it leaves the cell, the result counts up over 1.5 s with a smootherstep while a soft teal band runs down the figures it adds, and the result swells by 4 % once it lands.
- Growth and order: bars grow cell by cell over 1.5 s (an ease out, 0.1 s apart), each cell filling from left to right over its soft partner; then the rows sort themselves in 0.9 s, label, figure and bar together, and the top row turns vermilion under the selection. Units are entered one at a time and then faster and faster (an exponential pace, a thousand in 2.6 s), the next empty cell always selected; the sort sends every unit along a straight line to its band, the units staggered by their place in the result over 1.5 s, while the counts beside them tick up.
- The camera follows the work: close on the cell being typed (zoom 1.3 to 1.9), then out to the whole table as soon as the work spreads, in moves of two to three and a half seconds (the steps get one slow pull-back as long as the list). It never shakes, rolls or snaps, and it holds still once everything is in view.
- Formats spread rather than flash: a rule runs down its column, a status fills from the left, the outro's colour scale spreads from the closing block across the sheet at 1500 su a second, each cell fading in over 0.22 s with a little jitter. Nothing lights most of the frame at once; only the caret blinks, and only the place's ring pulses.
- Exits (`out`): select all and clear, over 0.9 s: the selection grows from the active range to the whole sheet with a 7 % tint, the contents fade, the selection fades, the formula bar empties. The next scene starts on an empty sheet and fills it again.

## Blocks

| Block | What it does | Main props |
| --- | --- | --- |
| `scenes/title.html` | A field of values in the diverging scale fills the sheet to every edge, one cell clear round a merged block; the title is typed into the block and its accent marked, the subtitle is typed into the row below; the camera pushes in from a wide view (zoom about 0.55) to the block (about 1.1) while the field drifts | `kicker`, `title`, `subtitle`, `out` |
| `blocks/statement.html` | A merged block grows cell by cell as the statement is typed into it, in the middle of a table of values, shares (in the sequential scale) and changes; when the accent is marked a rule turns the rising rows vermilion; a note opens on the block's corner | `kicker`, `text`, `note`, `out` |
| `blocks/number.html` | The result cell takes a formula (`=MITTELWERT(…)` or `=SUMME(…)`), its range of figures is outlined; entered, the result counts up while the figures light one by one, the unit and the label follow, a totals row shows the same value; the status gives the mean and the sum. The figures are made so the value is exactly their mean or sum | `kicker`, `value`, `unit`, `label`, `average`, `out` |
| `blocks/steps.html` | A table of steps: each is typed on its beat, its status turns from open to done with a tick, a progress bar fills to 100 %; a schedule of cells beside it (16:9) or under it (9:16, 1:1) fills bar by bar with a vermilion line for now; at the end the progress cell shows its `ZÄHLENWENN` | `kicker`, `caption`, `step1`–`step5`, `beat`, `out` |
| `blocks/chart.html` | A table of labels and values whose bars grow cell by cell out of the grid (`=BALKEN(…)`), beside the values in 16:9 and under each label in 9:16 and 1:1; then `=SORTIEREN(…)` sorts the rows and the largest turns vermilion; a sum under them | `kicker`, `caption`, `labels`, `values`, `unit`, `decimals`, `out` |
| `blocks/place.html` | The sheet as a map of land and sea, seen from far out; the camera flies down to the place's cell, which turns vermilion and keeps sending rings; the place is typed into a block beside it (16:9) or under it, a note gives the caption; the status says how much ground a cell covers | `kicker`, `place`, `caption`, `scale`, `out` |
| `blocks/units.html` | The signature, one cell per thing: a block of square cells waits under its heading, the things are entered one by one in the order they come, faster and faster while the camera pulls back to all of them, then `=SORTIEREN(…)` sends each cell to its kind's band and a legend counts them with `ZÄHLENWENN`, the largest count selected | `kicker`, `caption`, `total`, `labels`, `values`, `out` |
| `blocks/outro.html` | The closing line is typed into a merged block among tables of figures, the note under it; at `down` the camera pulls back while a colour scale spreads from the block over the whole sheet, and the workbook is saved | `kicker`, `title`, `note`, `down`, `out` |

Every block lays itself out for 16:9, 9:16 and 1:1, returns actors for its words, and leaves through `out`. A chart takes up to seven rows, a unit chart up to six kinds and between 10 and 2000 things (the values are scaled to the total by largest remainder, so the bands always add up).

## Kit

| File | What it gives a scene |
| --- | --- |
| `kit/sheet.js` | the stage (`stage`, `frameOf`, `pick`), the grid (`CW`, `RH`, `cols`, `narrow`, `cell`, `block`, `colName`, `addr`, `range`, `heads`), the camera (`camAt`, `focus`, `keep`, `view`, `apply`, `boxOut`, `seen`, `span`), the frame (`shoot`, `paper`, `done`, `chrome`), cells (`put`, `tag`, `figure`, `selection`, `reference`, `note`, `heat`, `field`), colours (`C`, `CATS`, `DIVERGE`, `SEQ`, `scale`, `scaleRGB`, `rgb`, `light`), typing (`typed`, `typedEnd`, `caretOn`), words (`proxy`, `actorOf`, `word`), the exit (`exitOf`, `clearing`) and the sheet's words (`tr`) |
| `kit/type.js` | `setText`, `drawText` (accent, stroke, typing, carets), `line`, `words`, `plain`, `boundsOf`, `rr`, `font`, `FONT`, `MONO`, and figures in the film's language: `english`, `parseNumber`, `formatNumber` |
| `kit/m.js` | `clamp`, `mix`, `smooth`, `smoother`, `outCubic`, `spring`, hashes and `rng` |
| `kit/kit.js` | shared helpers and `fontsReady` (Geist 500 to 800, JetBrains Mono 400 and 700) |
| `kit/theme.css` | tokens, the canvas, the proxies |

A new scene: `const film = stage(canvas)`; in `render`, `const S = film(ctx)`, lay the sheet out in cells with `pick(S.F, Z)` per format, write the camera's keys with `focus()`, then call `shoot(S, time, { cam, out, from, fills(g, V, sp) { … }, draw(g, V, sp) { … }, ui: () => ({ address, text, chars, caret, refs, tabs, ...heads(sel), status }) })` and return `word()` actors for the drawn words.

## Don't

- Don't draw a real spreadsheet program: no ribbon, no toolbar of icons, no green or blue program colour, no "fx", no known logo, file type or window buttons. The "=" tile, the vermilion selection and the round workbook chip are ours.
- Don't put real companies, brands or products in the data, and don't present invented figures as somebody's statistics.
- Don't let a word float: every word is in a cell, a merged block, a note or the chrome.
- Don't let a figure lie: a result is its formula's result, a total is the sum above it, bands add up to the total.
- Don't use a rainbow scale or colour without a meaning; don't give the frame more than one vermilion focus at a time.
- Don't show the sheet's edge by accident: lay scenes out deep enough that the widest view still has cells at every edge.
- Don't fill cells with lorem ipsum. Text nobody reads is figures in grey mono; text the viewer reads is real and short.
- Don't flash: formats spread, the exit's tint stays at 7 %, only the caret blinks.

## Pitfalls

- The first, wide views showed the blank space left of column A and above row 1. The title, the place and the outro work out from their widest view how deep in the sheet they must sit; other scenes start at a zoom where `focus()` can keep the view on the sheet.
- A reference's tint was built by rewriting an `rgb()` string; given a hex colour it came out solid and hid the figures. Tints are drawn with `globalAlpha` now.
- In mono, a big number's comma took a whole digit's width ("4 , 7"). `figure()` gives separators half a digit.
- In a run of narrow columns three cells are only 102 su wide, and the unit chart's label shrank to nothing; label cells take as many columns as their words need.
- Pulling back from a heading in the frame's top-left corner cut the heading off half-way, because the centre and the zoom moved at different rates. Keys with `corner: true` move the corner instead.
- Rows that slid past each other while sorting painted their paper over each other's bars; rows have no background of their own.
- The unit chart's legend under a narrow block ran out of the frame, and small totals made a thin column in tall frames. The legend's columns follow the block's width, and tall and square frames give a block at least 25 or 30 columns.
- With 88 × 34 cells, noise sampled per cell gave landforms three times wider than tall. The map samples its noise 2.5 times finer down than across.
- A key given twice in `tr()`'s dictionary silently keeps only the second word, and the function name and the legend's header briefly shared one. The legend says `countOf`, the formula `count`: one key, one word.
- The outro's note was still being typed when the workbook said it was saved; saving waits for the last letter.
- The unit chart began on an empty grid and read as nothing for a second. Every place now waits as a small grey square, so the block's size is clear before the first unit is entered.
- The first close of the outro was a mosaic of random colours and read as noise. The colour scale now spreads from the closing block like a wave.
- In 1:1 the unit chart was a tall block with its legend under it; the whole of it only fitted at a zoom of 0.52, which left the legend at 12 px and a third of the frame empty. In 1:1 the block is now twice as wide as it is high, and the legend's words grow with the format.
- The statement's words sat at the top of their block with the rounding of rows left under them. They are now placed where they will be centred in the full block, and the block keeps room under them while it grows.
- The sort arrow sat on the last letter of the value's header. The header now leaves room for it on the right.

## Lineage

Inspired by the Spreadsheet Film style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
