# chalkboard: art direction

A lesson in chalk on a school blackboard, written and drawn while the viewer watches. The board is matt green-black paint with a tooth like fine sandpaper and the haze of every lesson before this one; the chalk catches only on the high points of that tooth, so a firm stroke comes out solid and a light one breaks into grains, streaked along its length. Everything is written in one upright school print, stroke by stroke in the order a hand writes it: white for the lesson, yellow for what matters, pink for what is wrong, blue for diagrams. A wrong idea is struck out, rubbed into a grey smudge with the felt eraser and the right one written over it; drawings that move are redrawn eight times a second with the wiped ghosts of their last positions behind them; at the end a wet sponge clears the board and leaves a dark band that dries from its edges, and between scenes the board panel slides up to a clean one. For lessons and myth-busting: science and maths, word origins, history, anything a good teacher would explain at the board.

Its neighbours: `whiteboard` is a glossy white board and dry-erase markers, a clean, even, translucent line, sticky notes and magnets, and a camera that travels along one long board from idea to idea; here the board is dark and matt, the line is dust that breaks up where the hand eases, nothing is stuck on the board, and the camera stays put while the board itself moves on. `sketchnote` fills a notebook page with pen, marker and containers until it is a poster worth keeping; here nothing is kept: the board is wiped, and what was wiped stays as a haze.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

Use `kind: 'write'` for turns that gather chalk on the inside and taper as the hand lifts. Reserve `ruler` for constructed edges and `side` for blocks of rubbed tone. Keep pressure tied to the path so replaying a stroke preserves the marks.

## Staging a sequence

For a winter section in `kit/motifs.js`, use `fir(x, y, h)` to establish the bank, then follow a single `fish(cx, cy, s, { dir, phase })` under the ice. Let the tail change phase while the eye stays on a stable trajectory. Preserve the thin fin outlines against the blue side-chalk fill. At the smallest output size, lighten the water before making the fish thicker.

## The frame test

Pause any frame. It must pass for a frame filmed at a real school blackboard: dark green-black paint that is not quite even, with clouds of old dust, the long sweeps of earlier wipes and the ghost of old writing too smeared to read; chalk lines made of dust, solid where the hand pressed and grainy where it eased, streaked along the stroke, with a little dust fallen beside them; one print hand in which no two letters are quite the same; and on and around the board only what a classroom has: the aluminium tray with its chalk, a felt eraser, a sponge, a wooden ruler. A frame fails if a line is smooth, even or glowing like vector art, if an area is filled flat instead of shaded with the side of the stick, if the board is as clean and flat as new paint, if a ghost of an old lesson can be read, if any text is set in a typeface, if a chalk drawing glides instead of being redrawn, or if the smallest writing cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--slate` | `#1e2924` | The board: matt green-black paint, the ground of every scene and the background in `video.json`. |
| `--wet` | `#19221e` | A band the sponge has just wetted, darker and cooler until it dries. |
| `--chalk` | `#ece9df` | White chalk, a little warm: the lesson itself, every word and drawing that has no reason for a colour. |
| `--yellow` | `#f0d36c` | What matters: key words, the title's double rule, the frame round a rule, the number, a graph's curve, the truth and its tick. |
| `--pink` | `#ef948f` | What is wrong, and what must be remembered: strike-outs, crosses, the false claim's verdict, "Merke:", the ring round a graph's reading, a smiley. |
| `--blue` | `#93c5e8` | Diagrams and asides: water and ice, the units on an axis, the small line over a claim or a place. |
| `--wall` | `#d6cfbf` | The classroom wall round the board, seen only at its edges. |
| `--frame` | `#a7acae` | The aluminium of the frame, the tray and the seam between two panels. |

Each colour keeps its role on every board, and white carries the rest. No colour fills an area or carries a long passage. The haze, the smear and the damp belong to the board: the shader makes them from the slate, the chalk and `--wet`, never from new colours.

## The medium, and how the kit makes it

- **The board.** One WebGL2 compositor per scene (`board()` in `kit/chalk.js`, reached through `boardFor()`, which builds it again when the format changes). A scene is a large board measured in board units, about a millimetre each, seen through a camera: `B.begin(time, {x, y, zoom, out})` points it at a board point, and at zoom 1 the frame shows 1600 × 900 units in 16:9, 900 × 1600 in 9:16 and 900 × 900 in 1:1, 1.2 px a unit at 1080p. The paint is computed for every frame at the camera's scale: a slow mottle, a tooth at four scales that is band-limited so it never shimmers, the light from the windows on the left and darker corners. The board never changes on its own and nothing in it flickers.
- **The haze of earlier lessons.** Each board bakes from its seed the dust clouds of a board in daily use, the long sweeps of old wipes, and the ghosts of old writing (sums, a date, homework) blurred and dragged sideways the way a felt eraser leaves them. It is never legible. Give every scene its own `seed` and the haze changes with it.
- **Chalk is pressure, not colour.** Every stroke lays down several lanes side by side, the worn tip of the stick, each with its own pressure along the stroke, into the channels of two canvases: white, yellow and pink in one, blue, haze and damp in the other. The shader puts the pressure onto the slate where it beats the tooth: light pressure breaks into grains, a firm stroke fills, and streaks run along the stroke because the lanes do. Specks of dust fall beside it. A stroke of kind `side` is the stick laid flat for shading: many thin lanes with ragged ends, never a flat fill.
- **Writing.** `seq()` keeps a teacher's order and pace. `q.text()` fits a text (`fit()` from `kit/hand.js`), sets it in the hand and writes it at `lps` letters a second, faster where that would take more than `most` seconds; `q.stroke()` draws a line at `speed` units a second, never in under 0.035 s; `draw()` and `drawIn()` from `kit/motifs.js` put a drawing's marks on the same sequence, `drawIn()` within a given time. Each stroke lands softly and lifts (`progress()`), and `B.draw(q.strokes, time)` shows every stroke as far as it has got.
- **Wiping.** `wipePath(box, {at, dur, passes, kind})` lays back-and-forth passes over a box that slow at the turns, and `B.wipe(time, W)` applies them. The felt eraser (`kind: 'felt'`) takes most of the chalk off and grinds the rest into a grey smudge along its path with a few grains left in it; the wet sponge (`'sponge'`) takes chalk and haze off and leaves a dark wet band that dries from its edges (`dryAfter`, `dryFor`). Draw what was on the board before the wipe, then the wipe, then what comes after it, so the new chalk lies over the smudge. `wipeAt(W, time)` says where the tool is, so the eraser or the sponge can be drawn following its own wipe.
- **Animation by hand.** A chalk figure that moves is redrawn whole eight times a second (`B.animate(time, poseAt, {rate: 8, trail})`), and its last few poses stay behind it as faint wiped ghosts, the way chalk animation is made at a real board. `eights(time)` gives the pose index for anything else that steps.
- **Things on and round the board** are painted, not chalk, into a canvas above it (`B.p`, in board units): the tray with sticks of all four chalks and the eraser and the sponge lying on it (`B.tray()`), and the tools at work: `B.eraser()` and `B.sponge()` (both with a `scale`) and `B.ruler()` for ruling axes. They come in from the edge of the frame, do their work and go.
- **Words a user may edit** are HTML with `data-prop`, laid over their chalk in transparent ink (`B.proxy(el, box, text)`): Studio finds and edits the words, the chalk is the picture. Hide a proxy once its chalk has been wiped.
- **The exit.** From `out` the board panel slides up in 0.8 s and a clean panel rises behind it, the aluminium seam crossing the frame (`B.begin(time, {out})`).

## Shapes, line and light

- Every line is a hand's line: a slight bow, a wobble, corners a little round, an end that overshoots where a loop closes. `handLine()`, `curve()`, `loop()` and `arcPts()` make them, the same on every frame. Axes and number lines are the only ruled lines, and the ruler lies on the board while they are drawn.
- Writing takes its chalk width from its size (3.4–9.5 units); lines are 3.8–5 units, frames and the curve that matters 5–5.6. Shading is `side` strokes in rows, the way a stick laid flat shades; nothing is filled.
- Board furniture comes from `kit/motifs.js`: a frame drawn in one go round a rule (`frameBox()`), underlines straight, double or wavy (`underline()`), a loop round a word or a point (`ring()`), arrows straight or bent (`arrow()`), `strike()`, `tick()` and `cross()`, a number line with its jumps (`numberLine()`, `jump()`), axes with ticks and crosses for values (`axes()`, `point()`).
- No light but the room's: a faint fall-off from the windows and darker corners, both the board's own. Chalk does not glow.
- Lay a board out the way a teacher uses one: the heading top left, what belongs together side by side, the drawing beside the words it explains, air round a rule in its frame. A board with room left on it is fine; one crammed to its edges is not.

## People, places and things

- **People** are drawn the way a teacher draws them (`person()`): a round head, a coat as a trapezoid, strokes for arms and legs, no face. A skater (`skater()`) leans into her stride with her arms out, her bobble hat and scarf in pink.
- **Places** are drawn in section or as a skyline: hills as one long line, houses with a door and windows (`house()`), a church with its spire and cross (`church()`), firs as zigzags (`fir()`), bare winter trees (`bareTree()`), a lake cut open with its ice hatched, its water shaded in blue rows and its temperatures written in.
- **Things** are the drawings of a school lesson: a glass of water with an ice cube floating in it, a thermometer at its level, a snowflake, a fish, a cube, a molecule, a flask, a magnifier, a clock, a book, a bulb, a sun and a cloud, scales and a globe (`icon(name, cx, cy, size)`, 27 of them; an unknown name draws a star).
- **What moves** is redrawn on eights with its ghosts: the skater gliding back and forth over the ice, two fish drifting at the bottom of the lake, snow falling. Everything else stays exactly as it was drawn.

## Type

- There is no font. The hand is `kit/hand.js`, an upright single-stroke school print: every letter is a list of pen strokes in writing order on a small grid (baseline 0, x-height 1, capitals and figures 1.42, descenders −0.5). Each letter is a little turned, scaled and lifted and each line drifts, the same on every frame because it follows from the text's position, and the chalk writes the strokes one after the other.
- Sizes are the x-height in board units, 1.2 px each at 1080p: titles 52–70, the number 96–150, a rule, a claim or a takeaway 44–62, notes, captions and step texts 21–40, kickers 20–40, figures and labels on a drawing 20–42. Nothing goes under 20, a 24 px x-height at 1080p. The line height is 2.35 times the size.
- `*word*` marks a key word. It is written in yellow (in the statement it stays white); in the statement and the outro it gets a yellow wave under it, in the rewrite's truth a straight yellow line.
- A number keeps its unit: "4 °C" and "9 %" never break, with a narrow space between figure and unit.
- `fit()` shrinks a text to its width and lines, down to about 60 % of its size, before it runs over. Each format has its own widths, sizes and line counts.
- The hand covers Latin script with its accents (built from the letter and the mark, so é, ñ, č and ů work as well as ä, ö, ü and ß), figures, punctuation and German quotes, € $ £ ¥, ² ³ ½, and the maths a board needs: × ÷ ± ≈ ≠ ≤ ≥ √ ∞ ← → ↑ ↓, π, Δ, Ω and µ. It has no other Greek, no Cyrillic and no ¼ ¾ ¶ © ® ™. A character it does not know is drawn as a small box, so it shows rather than vanishing: write such a word another way.

## Motion

- The hand writes faster than a real teacher so the board keeps pace with the voice: a title at 12 letters a second, sentences at 23–34, notes and captions at 38–50, scale figures up to 95. Every main text has a budget (`most`): a longer text is written faster and the block keeps its length.
- Lines go on at 900–6500 units a second; a frame round a rule takes about half a second, a drawing beside a text about 0.6 s (`drawIn()`).
- The order is a teacher's: heading, text, frame, key words, the note, then the drawing; within a drawing its outline, its inside, its shading, its labels.
- Figures move on eights and leave ghosts. Tools move smoothly, in with `E.outCubic` and out with `E.inCubic`, and wipe in passes that slow at each turn.
- The camera stays on the board. The title leans in by 3 to 3.5 % over its length and the place drifts by 10 units; nothing else moves the camera, and nothing shakes.
- Exits slide the panel up in 0.8 s (`E.inOutCubic`).
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. The tooth, the haze and the grain are fixed to the board.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The first board: subject and class and the date already in the corners, the question written large and ruled twice in yellow, a line under it, and beside it a glass of water with a floating ice cube drawn, shaded and labelled; the tray at the foot | `kicker`, `date`, `title`, `note`, `ice`, `water`, `out` |
| `blocks/statement.html` | A rule to remember: "Merke:" in pink, the sentence, a yellow frame round it, its key words waved under, the reason in smaller writing, a drawing beside it | `kicker`, `text`, `note`, `icon`, `out` |
| `blocks/number.html` | One number counted out on a number line: yellow jumps hop along it, each landing written above, then the number written large and ringed, its meaning under it | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Four steps as the voice reaches them: a drawing, its number in a circle, the step written, an arrow on; across the board in 16:9, a list down it in 9:16 and 1:1 | `kicker`, `step1`–`step4`, `icons`, `stepSeconds`, `out` |
| `blocks/chart.html` | A graph made at the board: axes ruled along the ruler, the scale written on, the values as crosses, a yellow curve through them by hand, the reading ringed in pink and explained | `kicker`, `caption`, `values`, `labels`, `xlabel`, `ylabel`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place in section: a village lake in January with houses, church and firs, the ice hatched, the water shaded, temperatures written in; then a skater glides, fish drift and snow falls, all on eights | `kicker`, `name`, `detail`, `top`, `bottom`, `out` |
| `blocks/rewrite.html` | Signature: a claim written up, struck through and marked wrong; the felt eraser comes in and rubs it into a smudge; the truth is written over the smudge, its key words in yellow, and marked right | `kicker`, `claim`, `wrong`, `truth`, `right`, `out` |
| `blocks/outro.html` | The end of the lesson: the mind map still on the board, a wet sponge clears it and leaves a damp band that dries; the one thing to keep in a yellow frame, then a sign-off with a smiley | `words`, `text`, `sign`, `out` |

Give the title 6 s (its drawing is done by 5 s), the statement and the number 8 s, the chart 9 s, the outro 9.5 s, the place 10 s, the rewrite 12 s, and the steps four times `stepSeconds` plus 2.5 s. `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.9 s before the clip ends. Copy a block into `scenes/` and change it freely: its drawings are examples of the medium, not a template. A new board starts from what the teacher would write first and where on the board it goes.

## Kit

| File | What it holds |
| --- | --- |
| `kit/chalk.js` | The medium: `board()` and `boardFor()` (`B.begin`, `B.draw`, `B.animate`, `B.pose`, `B.wipe`, `B.tray`, `B.stick`, `B.sponge`, `B.eraser`, `B.ruler`, `B.proxy`, `B.screen`, `B.view`, `B.end`), `seq()` with `text`, `write`, `stroke`, `wait` and `at`, `progress`, `wipePath`, `wipeAt`, `E`, `ramp`, `lerp`, `clamp`, `eights`, `frame`, `tokens`, `arcPts`, `handLine`, `curve`, `loop`, `head`, `shadeHex`, `mixHex` |
| `kit/hand.js` | The teacher's print: its glyphs, `fit`, `setText`, `words`, `measure`, `glyph`, `parseStrokes`, `hash` |
| `kit/motifs.js` | What a teacher draws: `mark`, `draw`, `drawIn`, `whole`, `ellipse`, `frameBox`, `underline`, `strike`, `ring`, `arrow`, `tick`, `cross`, `numberLine`, `jump`, `axes`, `point`, `icon`, `snowflake`, `fish`, `fir`, `bareTree`, `house`, `church`, `person`, `skater` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `keyed`, `items`, `numbers`, `formatNumber`, `clamp01`, `interpolate`, `ease`, `spring`, `random` |
| `kit/theme.css` | The colours as tokens, `.board`, `.props`, `.type` and the transparent `.proxy` |

A new scene has a `canvas.board`, a `canvas.props` and a `.type` layer with one `.proxy` per editable text. Build its plan once per format and props with `keyed()`: `boardFor(canvas, {width, height, seed, props})`, read `B.F` for the format, and lay the board out on a `seq()` in board units. Every frame call `B.begin(time, {x, y, zoom, out})`, `B.draw(q.strokes, time)`, any wipe or animation, the tools, and `B.end()`; then `B.proxy()` each text and return `{ actors: [...] }`. Give every scene its own seed.

## Don't

- No typeface, no handwriting font and no vector strokes: every letter comes from the hand and every line is chalk.
- No glow, no neon, no gradients on the board, no flat fills and no drop shadows on chalk.
- No hand, arm or teacher in the frame, and no stick of chalk floating at the head of the line: the chalk writes itself, and only the tray and the tools come into view.
- No sticky notes, magnets, printed sheets or photos on the board; that is `whiteboard`'s.
- No ghost text a viewer can read, and no clean, perfect board.
- No colour outside its role, and no coloured chalk for long passages.
- No camera travel, zoom punch or shake: the board stays where it is and slides away at the end.
- No chalk drawing tweened smoothly: redraw it on eights.
- No real school's crest, textbook page, logo or famous blackboard, and no third-party character.

## Pitfalls

- Blocks first took 10–12 s to finish drawing. Strokes may now be as short as 0.035 s, a caller's speed overrides a drawing's own, `drawIn()` gives a drawing a fixed time, texts have budgets, and class and date are on the board before the title starts.
- Even then the statement, the number and the rewrite finished drawing in the last half second of their clips, which a look at end frames alone does not show. Measuring each plan's last stroke did; they were tightened, and the durations above leave about a second or more to read before `out`.
- The ghosts of earlier lessons could be read. They are lighter, more blurred and smeared sideways now.
- The felt eraser's smear first read as glitter. It goes into the haze channel as a soft grey, with only a few grains.
- Blue shading laid flat looked like speckle noise. A side stroke is many thin lanes now, each with its own pressure and ragged ends.
- The lake's water rows spilled over the curved basin. Each row is clipped to the basin's narrowest width over its height, and a deeper lake gets more rows.
- The chart's scale had 15 ticks with figures on top of each other. It counts in round steps, four or five to an axis (`niceStep()`).
- The axes' arrowheads waited for the ruler as well. A gap applies to the ruler's stroke only.
- "4 °C" broke between figure and unit. A number now joins the unit after it.
- Labels ran off the right edge: the title's labels, "Falsch!" in 16:9, the chart's figures in 9:16 and 1:1. Each format has its own layout, verdicts are set flush right, and the title's labels stay inside a `room`, written smaller when long.
- A long ice label ran into the title. It stands over the glass now and moves right when it is long.
- In 9:16 the steps' text collided with the next number; in 1:1 the arrows crossed the texts and step 4 was cut off. Both are a list down the board.
- Snow fell over the place's name in 1:1; each format has its own sky.
- A board built once kept its old size after a format switch. `boardFor()` builds it again when the size changes.
- A frame captured while the software-rendered board was still on its way showed the frame before. The compositor reads one pixel back to wait.
- Literal no-break and narrow spaces got lost in edits. They are escapes in the source.

## Lineage

Inspired by the Chalkboard style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
