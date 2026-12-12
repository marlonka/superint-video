# swiss-motion: art direction

A film told as a run of posters in the International Typographic Style, each one setting itself while you watch. A modular grid shows up as pale blue construction lines; on the beat, fields of black or red wipe across the sheet, lines of a tight grotesque rise out of their own baselines, a number turns over like a mechanical counter, and the construction lines leave before the poster is done. Black and one red on warm white paper, flush left and ragged right, pictures made of flat planes. For explainers about systems, cities, timetables, rules, figures and design itself: anything that gains from an order you can see.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Match a red line to the tram body and the next tick to a passing door. In `kit/motifs.js`, pass `tram()` the overhead `wire` coordinate, `hgt`, `len`, `fill` and `door` from 0 to 1. Register the pantograph to its wire and the wheels to the same rail through a direction change. Leave the occupied windows visible while the doors open.

## The frame test

Pause any frame. It must pass for a finished poster, or for one a moment before it is finished: every left edge, cap height and baseline on a line of the grid, type flush left and ragged right, one red thing that matters and the rest black, grey and paper. Type is the picture: in most frames the biggest thing is a word, a number or a sentence, and it runs to the margin or off the sheet. Empty paper is shaped by an edge beside it, never left over in the middle. A frame that looks like a slide fails (a centred title, bullet points, a card on a ground, an icon); so does a poster shown as a mockup inside the frame, and so does a frame whose small type you cannot read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f2f0ea` | The sheet: warm white offset paper, never pure white. Type reversed out of black is paper too. |
| `--ink` | `#141414` | Black: almost all type, rules, fields, the city's near planes and its people. |
| `--red` | `#e2261c` | The one colour: one field, shape, word, bar or vehicle per frame. Never two reds that compete. |
| `--grey` | `#8d8a83` | What comes second: sources, finished steps, scale figures, the sign-off. |
| `--guide` | `#5b9fd6` | Non-repro blue: the construction lines, and only while a poster is being set. Never in a finished frame. |

Greys in pictures are mixes of paper and black (`tone(S, t)`), the way a printer screens a black: the far hills at 9 %, the street at 50 %, the near pavement at 12 %. The red never mixes. A film may trade the red for one other strong colour (an orange, a deep blue) by changing `--red` in `kit/theme.css`; it never adds a second.

## The medium, and how the kit makes it

- **The grid.** `grid()` (also `S.G`) divides the format into modules: 12 columns × 6 rows in 16:9, 6 × 10 in 9:16, 8 × 8 in 1:1, with 6 vmin margins and one 2 vmin gutter. `x(i)` and `xr(i)` are a column's left and right edges, `y(j)` and `yb(j)` a row's top and bottom, `sw(n)` and `sh(n)` the span of n modules. Every element is placed with them; nothing is centred by eye. Each format gets its own composition on its own grid, not a squeezed copy of 16:9.
- **Construction lines.** `guides()` draws the grid in non-repro blue: a faint tint over each column, its edges and the row lines. They draw in column by column at the start of a poster and fade out once it is set. The signature block brings them back for every change of composition.
- **The sheet.** One Canvas2D per scene (`sheet()`) holds fields, rules, shapes, bars and pictures. `field()` wipes a field in from one edge; `rule()` draws a rule out from its start and `ruleOut()` takes it away toward its end.
- **Type in lines.** Text is HTML over the sheet. `setLines()` fits it to its measure, breaks it into lines and puts each line in a mask; `showLines()` raises each line out of its own baseline and drops it back at the exit. `capTopIn()`, `baselineIn()` and `lastBaselineAt()` use the font's measured metrics to put a cap height or a baseline exactly on a grid line.
- **Overprint.** `.ink` type multiplies onto the sheet, so black type over the red field reads as printed over it; `.rev` reverses type out of black in paper.
- **The counter.** `counter()` sets a number as strips of figures behind slots, like a mechanical counter: the last place turns with the value, each higher place turns over as the one below passes nine, leading places roll up from blank. Separators follow the language.
- **Paper.** `grain()` draws fibres, specks and a faint cloud once into a canvas that lies over the whole frame in multiply. It is still: the paper does not move, only what is printed on it.

## Shapes, line and light

- The vocabulary is rectangle, square, circle and rule. `shape()` turns a square into a circle through its corner radius. Shapes are flat and solid with sharp edges; lines are rules, never outlines.
- No light and almost no perspective: no shadows, gradients or glows. Depth comes from overlap, size and value (far planes pale, near planes black) and from a zebra's stripes closing up as they go away.
- A heavy rule (0.5 vmin) heads each poster under the top margin, with the kicker hanging from it. Hairlines (0.1–0.22 vmin) rule tables and scales.
- Fields run from a grid line to the edge of the sheet and bleed off it. Type stands on a field's edge or hangs from it.
- Horizontal and vertical only. One word may stand upright (turned 90°) on a poster, no more.

## People, places and things

- **People** are pictograms (`person()`): a round head apart from the body, a rounded torso, thick limbs with round ends, walking, standing, carrying a bag, with a child. Black, at the scale of the place they stand in. They are drawn from the kit's planes, never a transport authority's or an event's pictogram set.
- **Places** are drawn the way posters drew cities: flat planes of grey and black in depth layers, with things moving through them. `crossing()` is a tram stop on a city square: far hills, a block with a window grid, a slab with ribbon windows on pillars, a tower with fins, a hall with a sawtooth roof, the catenary, a zebra crossing, a red tram gliding along the far track, a car that comes in and stops short of the zebra, people crossing and walking, and close by the stop sign with its timetable, people waiting, a lamp and bollards. The buildings rise out of the ground line on the beat; in tall frames the slab and the tower are built higher so the sky is not bare.
- **Things** are built from rectangles and circles: the tram (`tram()`), the car (`car()`), the stop pole with its sign, the lamp, bollards. The stop sign's letter is set in the poster's own typeface.

## Type

- Inter Tight (bundled, OFL, variable 100–900) is the only typeface. Display 760 (`.display`), headline 700 (`.headline`), lead 600 (`.lead`), text 480 (`.text`), kicker 700 (`.kicker`), figures 760 with tabular numerals (`.figure`).
- Flush left, ragged right; never centred, never justified, never all capitals except a short label. Big type is set tight (line height 0.9, tracking down to −0.06 em on figures); text opens up (1.28).
- No widows: when a text's last line would hold one word, `setLines()` brings the word before it down too, where the measure and the fitted number of lines allow.
- Sizes: titles up to 21–22.5 vmin, one word in the signature block up to 42 vmin, a number 38–46 vmin, statement headlines 8.6–12 vmin, leads and steps 4.2–6 vmin, text and kickers 2.7 vmin (3.4–4.4 vmin for the notes in 9:16). Three sizes on one poster at most, plus the kicker.
- `*word*` sets a word in red: one per sentence at most. On the red field a red word reverses to paper.
- Kickers hang from the top rule; sources and sign-offs stand on the bottom margin in grey.

## Motion

- The beat is 120 BPM (`BEAT` = 0.5 s). Entrances fall on eighths of it; the main move of a scene lands on a beat.
- Things arrive with the snap (`outExpo`): fast, then landing exactly. They leave with `inQuart`: slow, then gone. Fields wipe with `inOutExpo` over 0.45–0.65 s.
- Lines rise out of their baselines a quarter beat apart over 0.6 s; at the exit they drop back an eighth of a beat apart, the last line first.
- Things move along the grid's lines: across, then down, never on a diagonal or a curve. A shape that changes size or roundness does it while it travels.
- A big number counts on the counter over about 1.9 s (`outQuart`); bars grow off the baseline in turn, a quarter of a second apart, their values counting with them.
- The camera moves only in pictures: the place block pans slowly sideways (1.2 % of the width a second) and near planes travel more than far ones. Walkers stride, the tram glides and the car brakes on ones.
- Exits: lines drop into their baselines, rules retract, fields wipe back, the paper comes up over a picture. No fades of whole frames, no zooms, no spins, no bounce.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. The paper and the city are seeded.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening poster: a red field comes down to a grid line, the title stands on its edge with the first line on the red and the rest on the paper, kicker and note under the top rule (or the note at the foot) | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence as a typographic poster: the headline hangs from a row line, a huge red index figure runs off the foot, the source stands on the bottom margin | `kicker`, `text`, `source`, `index`, `out` |
| `blocks/number.html` | One number reversed out of black, turning like a mechanical counter, the unit in red, what it means beside or under it; in 9:16 the field ends under the number | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | A sequence as a timetable: four rows under hairlines, big numbers, each step arrives in turn, the current number red and a red square running down the margin with it, earlier steps grey | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Up to eight values as bars on the grid's columns, growing in turn off a black baseline, the values counting above them, one bar in red (the largest unless `highlight` names one) | `kicker`, `caption`, `values`, `labels`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A place, fully dressed: the tram stop on a city square in flat planes, buildings rising, tram, car and people moving, the camera panning; the name hangs from a rule in the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/grid.html` | Signature: one grid, three posters. A word, a red shape and a note are composed, then composed again twice on the beat with the grid showing; the second poster is reversed out of black and its word stands upright; the shape travels along the grid and turns from circle to square and back | `word1`–`word3`, `note1`–`note3`, `each`, `out` |
| `blocks/outro.html` | The closing poster: a black field comes up from the foot, the closing line hangs from its edge in paper, the sign-off in grey, a red square as the full stop | `kicker`, `line`, `sign`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. Copy a block into `scenes/` and change it freely: its compositions and its city are examples of the medium, not a template to repeat. A new composition starts on paper: decide which modules hold the word, the field, the shape and the note before writing code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/swiss.js` | The grid and the sheet: `BEAT`, `E` (easings), `ramp`, `life`, `tokens`, `grid`, `sheet`, `grain`, `guides`; drawing `rect`, `circle`, `sector`, `poly`, `line`, `rule`, `ruleOut`, `label`; type `metrics`, `baselineIn`, `capTopIn`, `lastBaselineAt`, `setLines`, `showLines`, `wipe`, `at`; `counter` |
| `kit/motifs.js` | `mix`, `tone`, `field`, `shape`, `person`, `tram`, `car`, `crossing` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `clamp01`, `between`, `ease`, `interpolate`, `splitWords`, `markup`, `fitText`, `count` |
| `kit/theme.css` | Paper and ink tokens, Inter Tight, `.sheet`, `.type`, `.grain`, `.ink`, `.rev`, `.display`, `.headline`, `.lead`, `.text`, `.kicker`, `.figure`, `.grey`, `.red`, the line masks `.ln` and `.li`, the counter's slots `.dg`, `.ds`, `.dsep` |

A new scene: in `once()`, `const S = sheet(canvas, {width, height, seed})`, `grain(grainCanvas, {width, height, seed})` and `const G = S.G`. Every frame `const g = S.begin()`; draw fields first, then `guides()`, then rules, shapes and pictures, back to front. For each text set its size and measure, `setLines()` it, place it with `at()` so a cap height or baseline falls on a grid line, then `showLines()` it with its entrance time and `out`. Give every scene its own seed.

## Don't

- No centred layouts, justified text, type on a curve, outlined or shadowed type, or more than one typeface.
- No gradients, shadows, glows, blurs or 3D. No second signal colour; no blue left in a finished frame.
- No icons, clip art, emoji or borrowed pictograms; no real transport liveries, signs, station clocks, brands or posters.
- No diagonal or curved paths, no bounce, no wobble, no whole-frame fades or zooms.
- No poster shown as an object inside the frame: the frame is the poster.
- No paper-coloured patches over the construction lines: they show as pale boxes.

## Pitfalls

- Setting `textContent` every frame destroyed the line masks. Set text only through `setLines()`, and set its size and measure before calling it: lines are cached by text and measure.
- The line masks' negative margins touched between lines and collapsed into one, which gave every line a sixth of an em of extra leading and put a title's last baseline lower than `lastBaselineAt()` meant. A set text is a grid now (`.set`), where margins do not collapse.
- The counter's figures were cut at the sides by negative tracking inside clipped slots, and a 1 em slot showed the neighbouring figures and the strip under the baseline. Slots are 0.84 em, clip only top and bottom (`clip-path: inset(0 -0.3em)`), track at 0 inside with a negative margin outside, and the number's line mask ends at the slot so a figure dropping out vanishes at its baseline.
- Construction lines that retracted row by row read as a staircase of pale boxes. They fade now.
- Paper knockouts behind value labels, and a paper-coloured word dropping out while the black field left, showed as pale boxes over the construction lines. Hairlines stop short of labels instead, and the old poster's type leaves before its field turns.
- Walkers on the far pavement drawn after the tram showed through its windows. Draw strictly back to front.
- A one-line title on the red edge left the lower half of 16:9 bare; a big number on a full black field left a black hole above it in 9:16. Titles are allowed to break into two lines across red and paper, the note moves to the foot, and the tall number's field ends under it.
- A band across the bollards made them read as a row of the letter i, and a black car disappeared behind the black people waiting at the kerb. Bollards are plain posts; the car is light.
- The car once drove through the people on the zebra. It brakes and stops short of it.
- Bars one column wide and a column apart looked thin and scattered in 1:1. Narrow formats share the measure out between the bars.
- Big soft clouds in the paper read as dirt on a nearly empty poster. The paper's formation is fine and faint now; keep it that way.

## Lineage

Inspired by the Swiss Motion Graphics style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
