# one-line: art direction

An explainer drawn with one fineliner that stays on the paper from the moment it enters a block until it leaves it. The pen comes in from beyond the edge of the frame along a ground line, draws a face in profile, a light bulb, a cup or a whole street, carries straight on into a joined handwriting that writes the words, and runs out of the other edge. Pictures, words, numbers, bars and the horizon are all the same stroke, so nothing in a frame stands apart from anything else. Between ideas the drawing does not cut: the line rearranges itself, and a face becomes a bulb, the bulb a house. Behind the one thing that matters lies a single flat patch of terracotta, printed a little off register. For reflective topics told quietly: memory, learning, habits, ideas taking shape, a person and the place they come from.

Its neighbours: `whiteboard` is a teacher at a glossy board with three marker colours, magnets and working that is wiped and written again; `sketchnote` fills a dot-grid page with lettered headings, containers, icons and streaky marker; `tablet-sketch` paints one picture per scene in pressure ink and flat digital fills; `urban-sketch` draws real streets on location in perspective with watercolour; `colored-pencil` builds natural-history plates from layered pencil strokes; `stick-figure` lets ring-headed people act a topic out with gestures and weight. Here no pen ever lifts inside a block, there is no hatching, no machine, no glow and no cast of characters: one hand-held line on warm white paper does pictures and writing alike, its weight thins only where the pen merely travels, scenes change by morphing the line, and the only colour is one flat shape.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Trace the first picture aloud as a route. Decide how the pen gets out before adding interior detail. In `kit/pictures.js` the branch returns through the bun in `kopf`, and in `place("stadt", ...)` a clock hand leads around its dial. Mark doubled-back segments as hairlines (`~`). For a blink, share the contours on either side of the eye so the rest of the head stays still.

## The frame test

Pause any frame. It must pass for a page from a patient illustrator who draws without lifting the pen: warm white paper with a faint tooth; one blue-black line of even weight that can be followed with a finger from where it enters the frame to where it leaves or stops, thinning to a hair only where it travels between a picture and a word or from one line of writing to the next; profile faces, objects and places drawn simply but with true proportions; words written in the same line as a joined, slightly slanted hand; one flat terracotta shape behind the subject or under the key words; small print in quiet grey capitals and nothing else. A frame fails if the line breaks off and starts again elsewhere, if two strokes are obviously separate, if the line crosses a word or a face on its way somewhere, if anything is shaded, hatched, outlined twice or filled with a second colour, if a word that should be written is typeset instead, or if the terracotta sits on more than one subject and a few words.

## Palette

Tokens in `kit/theme.css`; the canvas reads them through `colours()` (`kit/line.js`), so a theme change recolours every block.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#f5f1e8` | The page and the film background, with a faint tooth and mottle laid once per frame size |
| `--ink` | `#1e222b` | The line: every picture, every written word and number, the ground, the bars |
| `--accent` | `#e0694a` | Terracotta: the one flat shape behind the subject, the swipe under a marked word, the marked bar, the sun |
| `--pencil` | `#8d877c` | Small print: kickers, headings over steps, bar labels, sources, the name under a quote |
| `--metal` | `#c9c4bb` | The tip of the pen while it is on the paper |
| `--shadow` | `rgba(46, 36, 26, 0.26)` | The pen's soft shadow on the paper |

- **One colour shape at a time.** In a frame the terracotta is one patch behind one picture, or swipes under one to three marked words, or one marked bar. It is laid flat with multiply behind the ink, so the line stays black over it.
- **Nothing else is filled.** The inside of every drawing is the paper. No grey tones, no gradients, no second accent.

## The medium, and how the kit makes it

- **One canvas, one unit** (`pageOf()`, `canvasFor()`, `paper()` in `kit/line.js`): a canvas the size of the frame, `u` = 1 vmin, so 16:9, 9:16 and 1:1 share one scale; every block has its own layout for wide, tall and square. The line is 0.44 u wide.
- **One path per block** (`chain()` in `kit/kit.js`): a block lists its parts in pen order (the entry from beyond the edge, a picture, the pen's way to the words, the words, the exit) and the kit joins them into one path with arc lengths. Every point carries a weight: 1 where the pen draws, 0.38 (`HAIR`) where it only travels, a little less where it skims from word to word.
- **The pen's ways** (`travel()`, `margin()`, `underline()`, `entry()`): the way between parts is planned, never a straight jump. Up the left side of a block of writing with a small loop where it turns (`margin()`); back under the words just written, as an underline, and out of the frame when the next part starts further down (`underline()`); in along the ground from beyond the left edge (`entry()`); out beyond the right edge at the end. These are what keep the line off words and faces.
- **Drawing on** (`pace()`, `ink()`): the pen moves along the path at an even speed set by its length, easing in and out, so a long block takes longer to draw; `ink()` strokes the path up to where the pen is, with round caps and a slight breathing of the width. The pen (`pen()`) leads the line with its tip on the head of the stroke and a soft shadow, and lifts away when a title or outro is done.
- **The hand** (`kit/script.js`): a joined monoline cursive designed for this style, in em units with a slight slant. Letters are point lists with an entry and an exit stroke, so a word is one stroke; the pen skims between words and loops back as a hair at a line break; dots and umlauts are tiny loops on the way in; accents are built from the base letter and a mark. `setScript()` sets and balances the lines and shrinks the text to fit, `scriptPts()` turns it into points, `accentBoxes()` finds the marked words.
- **The pictures** (`kit/pictures.js`): authored point lists in a 100 box, each starting at its left foot on the ground and ending at its right foot: three invented profile heads (a woman with her hair in a bun, a man, a child), a light bulb, a house, a tree, a heart, an open book, a cup, a seedling in a pot, a lighthouse and a key. `place()` builds a whole horizon in one stroke: a street with a church tower, hills with a farm, trees and a fence, or a coast with waves, a sailing boat and a lighthouse.
- **The morph** (`resample()`, `morph()` in `kit/line.js`): two pictures are resampled to the same number of points at equal arc length, and every point travels to its partner with its own small delay, the start of the line first; halfway the line is relaxed a little so the shapes melt into each other instead of tangling. The words go back into the drawing before it changes and are written anew after.
- **The colour** (`blob()`, `swipe()`, `slab()`): a round patch with a gently uneven edge that grows from its middle, a tapered swipe under a word laid as the pen writes it, a bar's fill with an off-register edge.

## Shapes, line and light

- **One weight.** The line is the same width wherever it draws; only travel thins it to a hair. There is no taper at the ends, no pressure swell, no second pen.
- **Simple, but drawn by somebody who can draw.** Faces have the brow, nose, lips and chin of a real profile and an eye as a short stroke; objects have their true proportions and one telling detail (the filament in the bulb, the steam over the cup, the window in the house). No outline is drawn twice and nothing is hatched.
- **The line may cross itself** where a picture closes (the heart, the bun of the hair) and where a loop turns, never where it would cut through a word or a face.
- **No light, no shade.** The only depth is overlap and size; the only fill is the terracotta shape, and the paper inside every drawing.
- **Everything stands on a ground.** Pictures stand on the line that brought the pen in; numbers stand on the same ground as the picture beside them; a chart's bars rise out of it; a place is its horizon.

## People, places and things

- **Invented faces only.** The people here are three anonymous profiles and their variants (eyes closed, a small smile); none is a portrait, none has glasses, a hat or a costume, and none is a likeness of a real person. A speaker is a head and shoulders in profile, turned towards their words.
- **Things are everyday and unbranded:** a book, a cup, a key, a bulb, a pot with a seedling, a house, a tree. No logo, no device screen, no interface, no product shape that belongs to a company.
- **Places are invented,** with no landmark in them: a small street of gabled houses with one church spire, rolling hills with a farmhouse, two round trees, a fir and a fence, a coast with a lighthouse and a sailing boat. The sun is the colour.
- **Data are examples.** Charts and numbers show what the brief gives; every source line says that the data are examples unless the brief names a real source.

## Type

- **Written words** (titles, quotes, numbers, labels, the names of steps and places, chart values) are the line itself, in the hand of `kit/script.js`. Words marked `*like this*` in a prop get a terracotta swipe under them as the pen writes them. Sizes are in `u` and fitted per format; text shrinks to fit its lines, down to about half its size, and lines are balanced.
- **Small print** is Geist from the tool's library: weight 500 in capitals, tracking 0.14 em, in pencil grey, about 2.2 u. It is for kickers, a heading over steps, the bar labels, the source and who said a quote, never for anything the narration reads as the main point.
- **Numbers** are written in the hand with the locale's separators, a space before a unit.
- Nothing is bundled: the hand is drawn by the kit, and Geist comes from the library.

## Motion

- **Everything is drawn on,** in pen order, at the pen's even pace: the entry, the picture, the way to the words, the words, the exit. Nothing fades in as a whole except the small print, which arrives after the line has written its part.
- **The title is complete in its first frame:** the face and the title are already on the paper and only the closing swash is drawn, then the pen lifts away, and the face closes its eyes and smiles for a moment.
- **Transitions inside a block morph** the line (the signature block), one drawing into the next, the words running back into the drawing first and written again after. Each change takes about one and a half seconds.
- **The colour arrives with the pen:** a patch grows when the pen reaches its picture, a swipe is laid when the pen writes its word, the sun comes up when the pen draws the land under it. In steps the patch moves on from station to station with the pen.
- **The place drifts** slowly sideways over the clip; nothing else moves the camera.
- **Exits pull the line out** through its own end, like a thread drawn out of the drawing, within about a second from the `out` prop; the colour shrinks with it and the small print fades.
- **No flashes, no strobes,** no shaking. The paper never changes.

## Blocks

| File | What it shows | Props |
| --- | --- | --- |
| `scenes/title.html` | A profile face on the ground line and the title written in the line beside it (or under it in tall frames), the kicker in small print; the face, the words and the colour are all there in the first frame; the swash under the title is drawn, the pen lifts away, the face closes its eyes and smiles for a moment | `kicker`, `title`, `picture`, `out` |
| `blocks/statement.html` | A speaker in profile and what they said, written in the line in quotation marks, with who said it in small print; marked words on terracotta (in square frames the words come first and the speaker is drawn under them) | `quote`, `who`, `picture`, `out` |
| `blocks/number.html` | A small picture of the subject and the number written big on the same ground, underlined on the pen's way back, the label written under it; the patch behind the number | `value`, `label`, `picture`, `source`, `out` |
| `blocks/steps.html` | Two to five stations on one thread: each a small picture with the name of the step written beside or under it, numbered in small print; the patch travels with the pen | `heading`, `steps`, `pictures`, `out` |
| `blocks/chart.html` | The question written at the top and underlined on the way out; the ground runs in and rises into every bar, writing each value above it; the marked bar is printed in terracotta; labels and source in small print | `title`, `labels`, `values`, `unit`, `mark`, `source`, `out` |
| `blocks/place.html` | The name of the place written into the sky and underlined on the way out, then the whole horizon in one stroke (a street, a farm in the hills or a coast) with the sun; a caption in small print; a slow drift | `name`, `kind`, `caption`, `out` |
| `blocks/morph.html` | Signature: one drawing becomes the next without the pen lifting (two to four pictures, a face becoming a bulb becoming a house), each with its name written beside it; the patch follows the drawing as it changes | `kicker`, `pictures`, `labels`, `hold`, `out` |
| `blocks/outro.html` | A last small picture, the parting words written with a long swash, the pen lifting away, the next episode in small print | `words`, `next`, `picture`, `out` |

Every block reports its drawings and words as actors, renders the same picture for the same time however it is reached, keeps its written words in invisible text proxies that Studio edits, and has the `out` prop "Exit at (s, 0 = hold to the cut)". Picture props take German and English words (`kopf`, `mann`, `kind`, `birne`, `haus`, `baum`, `herz`, `buch`, `tasse`, `pflanze`, `leuchtturm`, `schlüssel`, or `idee`, `zuhause`, `kaffee` …).

## Kit

| File | What it holds |
| --- | --- |
| `kit/theme.css` | Tokens, the canvas, the small print and the text proxies |
| `kit/kit.js` | Font loading, the per-props plan cache (`keyed()`), lists and numbers from props, `chain()` and `pace()`, the pen's ways (`margin()`, `underline()`, `entry()`), `written()`, small print and proxies |
| `kit/line.js` | Arc-length paths, curves through control points, tremor, resampling and the morph, `travel()`, the paper, `ink()`, the pen, the colour shapes (`blob()`, `swipe()`, `slab()`) |
| `kit/script.js` | The joined hand: glyphs, marks for accented letters, setting, the words' points and their accent boxes |
| `kit/pictures.js` | The authored drawings, the names props accept, and the three kinds of place |

## Don't

- Don't lift the pen inside a block: no second stroke, no separate dots, no word that floats apart from the line.
- Don't let the pen's way cut through words or faces; route it round them with `margin()`, `underline()` or out of the frame.
- Don't shade, hatch, outline twice or fill anything but the one terracotta shape; don't add a second accent colour.
- Don't typeset what the line should write; Geist is only for the small print.
- Don't vary the line like a brush or make it heavier than the kit's width; only travel thins it.
- Don't draw real people, portraits, landmarks, brands, logos or interfaces, and don't give a face glasses, a hat or any feature that makes it somebody in particular.
- Don't cut between drawings inside a block when the line can morph from one into the next.
- Don't crowd a frame: one picture and one thought, with plenty of paper around them.

## Pitfalls

- **Long texts make long lines.** The pen's pace is set by the path's length, so a long quote takes several seconds to write and wraps to many lines. Keep quotes under about fifteen words, titles under eight, step names to one or two words.
- **Pictures must start left and end right.** A new drawing has to start at its left foot and end at its right foot on the ground, or the travel to it crosses it; and pictures that are to morph into each other should run round their outline in the same sense, or the morph twists.
- **The way between parts is layout.** When a block's layout changes, check every travel at the end state: a way that was clear in 16:9 may cross the words in 9:16. The square statement draws its words before the speaker for this reason.
- **Unknown letters** are written as a small open box so they are seen; a text in another script needs letters added to `kit/script.js`, not a fallback font.
- **The colour under the pen.** Swipes and patches are laid with multiply under the ink; don't draw them after the line or the line turns brown.
- **Determinism.** No `Math.random`, clocks or state between frames; everything comes from props, time and seeds, so seeking gives the same frame. Morph stages are timed from the plan, not from the previous frame.

## Lineage

Inspired by the One-line Drawing style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
