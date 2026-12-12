# text-flash-cuts: art direction

A film cut together from words, in white and black and nothing else. Each word comes up on its own card, as large as the frame will hold, in a didone whose hairlines stay hairlines however big it gets; white cards and black cards take turns on hard cuts, a marked word jumps a size on the beat, and a held card lands as its own negative for two frames. Between the words, for half a second, a drawing cuts in: a block of flats at night with one window lit, a street lamp in the rain, poles and wires against a full moon, a staircase, a clock. Each is made of a few flat shapes in the same two inks and moves in held steps, a few drawings a second. Small print in a monospace marks the corners like a film's slate. For essays and reflective topics, time, sleep, the city at night, culture and cinema, and for anything that should feel like the opening titles of a quiet, tense film: precise, dark and spare.

This file is the look contract: palette, medium, shapes, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Pick a picture that should survive the last cut. In `kit/drawn.js`, use `windows(box, { fg, bg, time, blind })` on held time. The cat turning on the lit sill is a single change in an otherwise still building. Keep text away from the fir tips and ridges of `nightPoles()`. Inspect the italic descenders against both sides of any division and count polarity changes across adjacent clips.

## The frame test

Pause any frame. It must pass for a card from a title sequence: one ground, white or black, or a frame cut in two by a straight edge; on it one word, one number, one sentence or one drawing, so large that the frame is built from it; and a line or two of small print in the corners. The words are a didone, the marked one in italic; the pictures are flat shapes and thin lines in the two inks. A frame fails if it shows a third colour, a grey fill, a gradient, a shadow, a glow or a texture; if a word sits small in the middle of empty space like a slide; if its type is a grotesque on a grid with a red accent (that is `swiss-motion`); if a picture is shaded, looks like an icon or clip art, or shows a person, a face, a brand, a logo, an interface or a character; or if its small print cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f3f3f1` | The white card, type on black, whatever is lit in a drawing |
| `--ink` | `#0c0c0e` | The black card, type on white, panels, bands, slugs, silhouettes |

Two inks, and each is the exact negative of the other (every channel of one is 255 minus the other's), so a whole frame inverted with `filter: invert(1)` is still in the palette: that is how the two-frame negative is made. There is no third ink, not even a red for the key word, and no grey: the only tone between the two is the edge of a hairline. The paper is a hair warm and the ink a hair cool, so the white never glares and the black never looks like a dead screen.

## The medium, and how the kit makes it

- **One SVG a scene.** `film(svg, context)` in `kit/cuts.js` sizes the scene's `<svg class="film">` to the frame and returns the frame `F`: `W` and `H`, `u` (a hundredth of the short side), the margin `m` (5.5 u in 16:9, 6.5 u otherwise), the format (`wide`, `tall`, `square`) and the inks `C`. A frame is built as one string of markup and handed to `F.draw(markup, inverted)`, which only touches the document when the markup has changed; `inverted` shows the frame as its negative. Each format gets its own composition, not a crop.
- **Cards and cuts.** A scene is a list of cards with lengths in seconds. `shot(time, lengths)` tells which card is up and for how long; the last one holds. `snap()` rounds time to the frame, so a cut never falls between two frames, and `cueOf()` says when a card begins.
- **Flash cards.** `flashCard(F, text, {em, dark, layout, k, scale, corner, index})` sets a word, or a few, as large as the box inside the margins allows, black on white or, `dark`, white on black, with small print in the top corners. Layouts: `center`; `left`, flush left on the foot margin; `crop`, so big that only the middle of the word shows; `stack`, word over word; `turn`, a quarter turn reading upwards, which is how a long word gets big in 9:16. `auto` picks the largest for the text and the format and varies it by `k`. `cards(text, most)` cuts a line into cards: a word each, a marked run on one card, the shortest plain neighbours joined when there are too many.
- **Type set by measure.** Every word is measured with the font the SVG draws (`measure()`: its advance and the box of its ink), so it can fill a box to the pixel (`fit()`), stand on the margin with its ink rather than its side bearing (`placeLeft()`, `placeRight()`, `placeCenter()`), break into lines of even length at the largest size that fits (`setLines()`), or stand letter over letter (`column()`). `lines()` turns a setting into markup; a marked word comes out in italic and, with `slug`, reversed out of a black block.
- **The word on the cut.** A frame is often cut in two by one straight edge, white on one side, black on the other, and a word lies across it. `acrossCut(F, make, panel)` draws the type in ink, then once more in paper clipped to the black panel, so each letter changes ink exactly where the ground does.
- **Jumps and negatives.** `jump(time, [[at, scale]])` sizes a card in steps; `scaled()` applies the step about a point. `flash(time, at)` is true for two frames from `at`: the card lands as its negative, then turns.
- **Drawn frames.** `kit/drawn.js` draws the pictures into a box (`motif(kind, box, {fg, bg, time})`): flat shapes in `fg` on `bg`, a thin line where white meets white, no outline round a fill. Whatever moves takes `held(time)` and moves in steps.
- **Small print.** `small()` sets DM Mono in capitals, tracked wide, its ink on the margin; `head()` is the kicker with a hairline under it. Nearly every card carries some: the kicker top left, a count such as `02 / 04` top right, a time, coordinates, a source.
- **Words for Studio.** All text is real SVG `<text>`; each prop's text is wrapped in `group(markup, prop('key'))` so Studio finds it.
- **Pure frames.** Nothing carries over from one frame to the next, and any scatter (stars, snow, rain) is seeded with `random(seed, i)` from the runtime.

## Shapes, line and light

- Two values only. What is lit is white, what is in shadow is black; there is no shading, hatching, dot screen, gradient or grain. Where something white stands on white, a thin line draws its edge: a window frame, an empty bar, a step still to come.
- Lines are hairlines or rules, weighted like the type: as thin as the didone's hairlines for outlines and wires, as heavy as its stems for a handrail or a post. The rule under the kicker is 0.14 u, at least 1.2 px.
- Panels are rectangles cut straight across the frame: a black band at one edge, a black lower part, a black panel over two fifths of the width. The cut is where the composition happens, and a word may lie across it.
- There are two sizes of thing: the word, number or picture that fills the frame, and small print. Sentences and labels sit between only when they have to be read. Empty space is a whole panel or a margin, shaped by an edge, never left over in the middle.
- Keep the margin `m` at every edge, except where a word is set larger than the frame on purpose (`crop`) or a panel or a drawing runs off it.

## People, places and things

- No people and no faces. The film shows where people are, not the people: a lit window with a plant on the sill, a lamp in the rain, stairs, a clock. No characters, mascots, logos, screens, interfaces or brands.
- The pictures live in `kit/drawn.js`: `stairs` (a flight of steps in side view with a handrail on balusters; `built` and `ghost` build it a step at a time over its own outline), `poles` (utility poles on two cross-arms, wires hanging in parallel sags, crows that turn and shuffle), `moon` (full or a crescent), `windows` (a block of flats at night, one window lit, its blind coming down), `lamp` (a street lamp, its cone of light, rain falling only in the light), `clock` (a wall clock with didone numerals and a second hand that jumps), and `nightPoles` (poles in front of a big moon, drawn in both inks so they show on the sky and on the disc). `motif(name, box, o)` draws one by name; `MOTIFS` lists the names.
- A new picture follows the same recipe: a few flat shapes in one ink on the other, one thing that moves in held steps, an everyday, mostly nocturnal subject (a door ajar, a train window, a bridge, a stairwell, an empty chair). Draw it as it would be lit on a set, not as an icon.
- Places are a name in capitals stood letter over letter at the edge of the frame, a drawn street beside it, and the coordinates in small print.

## Type

- Two bundled faces, both OFL:
  - **Bodoni Moda**, variable in weight and optical size, roman and italic: every word that matters. Roman at 560, italic at 480 (`ROMAN`, `ITALIC`; `HEAVY` at 760 is there for a word that has to hold on a busy picture). The optical size follows the type size by itself, so a word set huge gets finer hairlines. That contrast is the look; never fake it with a light weight.
  - **DM Mono** at 400: small print only, in capitals tracked 0.16 em (`SMALL`). Kickers, counts, times, units, labels under bars, sources, coordinates.
- `*word*` marks the key word. It is set in italic; in a sentence it may be reversed out of a black slug; it is the word that comes up first, alone on its card, and the word the film cuts in on.
- Sizes, in u: flash cards and the title's marked word as large as their box allows (up to 70–90 u); a held number to the height of its box; the closing line up to 40 u; a sentence 10.5–13 u; captions, details and the meaning of a number 4.6–7 u; small print 1.75 u in 16:9 and 1.95 u otherwise (about 19–21 px at 1080p), the smallest type in the film.
- Words are spaced by measure: ink on the margin, lines of even length, a W before a lowercase letter closed by 0.095–0.12 em (the font leaves that pair open), and a little air given back where a roman word meets an italic one.
- The didone is set in upper and lower case as written. Capitals only in a column (a place name, the key word in its band); never letterspaced, never outlined, never in a sentence of capitals.
- Numbers in the film's language (`fmt()`): in German a decimal comma and a point between thousands.

## Motion

- Hard cuts only. Cards change on the beat or the half beat (`BEAT` is 0.6 s, 100 BPM): a word about 0.4 s, a marked word a whole beat, a drawn frame about half a second, then the held card. No fades, dissolves, wipes, slides or eased moves, and no camera.
- A size never glides, it jumps: the marked word jumps 1.2–1.28× on the half beat; a count climbs in six jumps, each a size bigger, and lands.
- A held card may land as its negative for two frames (`flash()`), once a scene at most.
- Things inside a card move in held steps, eight drawings a second or fewer (`held()`): rain and snow, a blind coming down, a second hand, crows, stars, a bar rising in four steps.
- Text comes in by cuts too: a sentence line by line on the half beat, a step's name when its step is built, a value when its bar stands. Never a letter at a time.
- While a card holds, the film may cut in on the key word (2.1× for one beat in eight) and cut back.
- White and black swap at most three times in any second, the two-frame negative included. That stays below the three flashes a second that WCAG 2.3.1 allows; it is why barrage cards last at least 0.34 s, steps at least 0.7 s, and why the title's negative only follows its black drawn frame.
- `out` cuts to black: set it about 0.5 s before the clip ends. Every frame is a pure function of time.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening. The title's words come up one card each, white and black by turns, the marked word in italic jumping a size; a drawing cuts in for half a second (the windows of a block of flats at night unless `thing` says otherwise); then the title card lands with its negative: the frame cut into white and a black panel that holds the picture, the marked word huge in italic lying across the cut, the words before it small above, a time in small print | `kicker`, `title`, `note`, `thing`, `out` |
| `blocks/statement.html` | One sentence. Its key word first, alone on black; then the sentence on white, a line a half beat, the key word in italic reversed out of a black slug, the key word again in capitals down a black band at the edge, the source last in small print; once it has settled, the film cuts in on the slug for one beat in eight | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One number. A wall clock cuts in on white; the count climbs on black in six jumps, each a size larger, and lands as large as its box allows, with its negative for two frames; the unit beside it in italic, what it means under the unit, the clock ticking small in a corner | `kicker`, `value`, `decimals`, `unit`, `label`, `clock`, `out` |
| `blocks/steps.html` | Up to four steps as a staircase going down. The caption's key word comes up first; then each step's word cuts in alone on black, and the staircase comes back with that step built in black and named in white under its tread, the newest in italic, the steps still to come a thin outline | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Up to eight bars set like a page from a type specimen. The caption's key word comes up first; then the bars rise in held steps one after another as hairline outlines, each topped by its value when it stands; the marked bar is solid black with its value in italic | `kicker`, `caption`, `unit`, `values`, `labels`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A place at night. Its name comes up; a drawn street cuts in (poles, wires and crows against a big moon); then the place card: the name in capitals letter over letter down the left edge, crossing from the night onto the snow, the street beside it with snow falling in held steps, the coordinates and a line about the place on the snow | `kicker`, `name`, `detail`, `out` |
| `blocks/barrage.html` | Signature: a run of short phrases cut on the beat, one card each, white and black by turns, each set its own way (centred, flush left at the foot, stacked, cropped by the frame); after the first card a drawing cuts in twice, a street lamp on, then off; the last word holds huge with the frame cut through it, white above and black below, the cut jumping to a new height on every beat. For rules, lists, instructions, a countdown, anything said in one breath | `kicker`, `text`, `thing`, `cardSeconds`, `out` |
| `blocks/outro.html` | The end. The closing line comes up a word at a time, then holds on black: a crescent moon, stars that come and go in held steps, the line large with its marked word in italic over a hairline, the small print under it | `kicker`, `line`, `sub`, `out` |

`thing` takes a picture name (`stairs`, `poles`, `moon`, `windows`, `lamp`, `clock`) or `none`; with `none` the title card's black panel in 9:16 and 1:1 is only a band under the title, and the time stands at the top right. `text` in the barrage splits into cards at `/`, or a card a word when there is no slash. `out` is the second at which the scene cuts to black (0 holds to the cut). Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts from its one big word and where the cut goes, before any code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/cuts.js` | The medium. Time: `BEAT`, `FPS`, `snap`, `held`, `shot`, `cueOf`, `flash`, `jump`. The frame: `film`, `inks`. Type: `ROMAN`, `ITALIC`, `HEAVY`, `SMALL`, `measure`, `capOf`, `xOf`, `fit`, `placeLeft`, `placeRight`, `placeCenter`, `words`, `plain`, `keyWords`, `setLines`, `lines`, `column`. Markup: `T`, `acrossCut`, `small`, `smallWidth`, `head`, `R`, `rule`, `ground`, `group`, `scaled`, `prop`. Cards: `cards`, `smallSize`, `flashCard`. Also `pick` and `fmt` |
| `kit/drawn.js` | The pictures: `stairs`, `poles`, `moon`, `windows`, `lamp`, `clock`, `nightPoles`, and `motif` with its list `MOTIFS` |
| `kit/kit.js` | The helpers every preset shares; the blocks use `fontsReady` and `once` |
| `kit/theme.css` | The two inks as tokens, the two faces, `.film`, `.serif`, `.mono` and `.inverted` |

A new scene: `const layout = once(context => film(svg, context))` and `ready: fontsReady`, so nothing is measured in a fallback font. In `render`, take `F = layout(context)` and `time = snap(context.time)`, list the cards' lengths and ask `shot(time, lengths)` which card is up. A word card is `flashCard()`; a held card starts from `ground()` and `head()` and is built with `setLines()` and `lines()`, `fit()` and `T()`, `acrossCut()` and a picture from `motif()`. Wrap every text prop in `group(markup, prop('key'))`, call `F.draw(markup, flash(time, holdAt))` once, and return the main pieces as `{ actors: [...] }`.

## Don't

- No colour, grey fill, transparency, gradient, shadow, glow, blur, grain or dot screen. Two inks.
- No fades, dissolves, wipes, slides, eased zooms or camera moves: cuts and jumps only.
- No more than three swaps of white and black in any second, never a strobe, never two negatives in a row.
- No grotesque, no grid of small type, no red: that is `swiss-motion`. No coloured cut paper: that is `spy-titles`. No gold, ornament or sunburst: that is `art-deco`.
- No middle sizes for their own sake, no paragraphs, no bullet points: one word, one number or one sentence a card.
- No people, faces, characters, icons, logos, screens, interfaces or brands, and no copy of a real title sequence.
- No letterspaced, outlined, bold-faked or all-capitals didone outside a column; no typing a letter at a time.

## Pitfalls

- Bodoni Moda kerns T, V and Y against lowercase but leaves W open, and at display sizes "Warum" read as "W arum". `measure()` and `T()` close W before a lowercase letter.
- An italic word after a roman one looked glued to it, because the italic leans over the space. `setLines()` gives most of the overhang back.
- A stacked card cut off the descender of its last word at the foot of the frame. Stacks are centred on their ink, descender included, and take 0.84 of the box.
- In 9:16 a single word set across the frame came out small. A word now turns a quarter when that makes it at least 1.35× larger, and several words stack.
- The title card left the upper half of the frame empty with the word sitting at the foot. The word now lies across the cut between the white and a black panel that holds the picture.
- Wires drawn as free curves crossed each other into a scribble. They hang as parallel sags from pins on two cross-arms.
- The street lamp's post floated in the dark. It is drawn as a contour, filled black where it stands in its own light.
- A clock with its hands near one line looked like a station clock. The default time is 10:08, with didone numerals.
- Labels under the stairs ran into the balusters, and the last one off the frame. Balusters stand at the front edges of the treads, and the staircase keeps room for the labels at its foot.
- The statement's cut-in showed black beyond the card; the scaled group needs a paper ground of its own.
- A column dropped the spaces of a name of several words. A space is half a letter's pitch of air.

## Lineage

Inspired by the Text Flash Cuts style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code of it is used.
