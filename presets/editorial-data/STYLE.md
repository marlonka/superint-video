# editorial-data: art direction

An explainer told the way a graphics desk tells a data story: the chart is the story, and everything else serves it. Warm off-white paper, a hairline rule, a kicker in small capitals, a headline in an editorial serif and a one-line dek that says what is measured; then the chart, drawn as finely as print: hairline gridlines with their labels standing on them, the years under a thin axis, every series in a warm grey but the one the story is about, which runs in vermilion with a faint tint beneath it and a paper halo where it crosses the others. Notes stand on thin poles and point at the moment in the data they explain, the last value sits at the end of its line in the serif, names stand at the line ends instead of in a legend, and a small source line closes the frame. The signature draws the story's line through the years at an even pace while the scale widens to keep it, the value riding at its head and the year marked on the axis under it, each note pinned to the data as the line reaches it. The rest of the film speaks the same language: a headline over a finished chart, a finding set as a pull quote with a highlighter band, one big serif figure with its history in columns, a timeline drawn to scale, small multiples on one shared scale, a ranking with a reference line, a locator map, and a last sentence with the story's line along the foot of the frame. For data stories, reports, climate, economics and anything told in numbers.

It is not `swiss-motion`, where one tight grotesque in black and red sets itself on a visible grid to the beat and the type is the show; here the type stands still and serves the data, a serif for what is said and a sans for what is measured, and only the data moves. It is not `halftone-dossier`, a case file printed in dots on newsprint with clippings, stamps and red string; here nothing is printed, aged or pinned, every line is a crisp vector and the story lies in the numbers, not in documents. It is not `data-sculpture`, whose figures are objects of wood, felt and brass in studio light, nor `map-explainer`, which dives from a globe onto raised relief; here everything is flat on the page, the map included. And it is neither a spreadsheet's grid of cells nor a broadcast's straps and tickers: there is no interface and no studio, only the published graphic with its headline, dek and source.

This file is the look contract: palette, medium, shapes, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a page of a carefully made news graphic: warm off-white paper, one serif and one sans, a head (rule, kicker, headline, dek) over the picture and a source line under it where there is a chart, hairline gridlines and axes in warm greys, one thing in the highlight colour and everything else in grey or ink, every number labelled where it stands, every note on a pole that touches its data, and type that never sits on a line. A frame fails if two things compete in the highlight colour, a series needs a legend to be read, a note floats with nothing to point at, a bar starts anywhere but zero, a label is struck by a line, anything has depth, a texture, a shadow or a glow, or if it borrows a real publication's house style, masthead or logo or shows sample figures as if they were real.

## Palette

Tokens in `kit/theme.css` (for HTML). The canvas takes the same colours from `C` in `kit/kit.js`.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#f7f5f0` | The page and the sea of the map; also the halo round the highlighted line, its dots, notes and values, so they stay clean where they cross the grey |
| `--ink` | `#161513` | Headlines, figures, the rule, the keys of notes, a panel's own line, the place's dot |
| `--text` | `#4a4843` | Deks, notes, the number's meaning, the map's sentence |
| `--mute` | `#87847c` | Scale labels, years, the source, names of grey series and of the map's countries |
| `--grid` | `#dedad1` | Gridlines |
| `--axis` | `#2b2a27` | The zero line, the year ticks, the poles of notes, the scale bar |
| `--context` | `#b9b5ab` | Every series, bar and column the story is not about |
| `--land` | `#e6e2d8` | Land on the locator map, its borders drawn in paper |
| `--highlight` | `#d9481c` | The one series, bar, figure or word the story is about, the kicker; every block's `colour` prop replaces it |
| `--contrast` | `#2f5d8a` | A second voice for the rare chart that must set two series against each other; no block uses it |
| `--seq0` to `--seq4` | `#f2e4d6` `#eebd9c` `#e5875f` `#d9481c` `#8f2a0c` | A ramp from paper to deep highlight for a heat strip or a shaded map a scene draws itself |

- **One highlight a frame.** The highlight marks what the headline is about: one line, one bar, one figure, the marked words of the headline. Everything else is grey context, and grey is not a lesser colour but the comparison that gives the highlight its meaning.
- **Tints, not new colours.** The wash under the highlighted line is the highlight at 13 % fading to nothing at the baseline; the highlighter band under a statement's words is the highlight mixed 72 % towards the paper; the country on the map fills from land to highlight. A second hue comes in only with `--contrast`, and then both series are named at their ends.
- **The colour prop follows the story.** A film about heat may make the highlight a deeper red, one about water a blue; keep it dark enough to carry white space round it and use the same value in every block of the film.

## The medium, and how the kit makes it

- **Vectors on one canvas.** Every scene draws the whole frame into one canvas (`.page`) from the kit; the words of each text prop also stand in HTML over the picture in transparent ink (`proxy()` in `kit/type.js`), so Studio can find them and let the user retype them. Nothing is a bitmap but the fonts.
- **The head** (`headOf`, `drawHead`, `proxyHead` in `kit/page.js`): a hairline rule, the kicker in spaced capitals in the highlight colour, the headline in the serif (its `*word*` in the highlight colour), the dek in the serif's regular weight; laid out once per size and drawn the same in every chart block. `source()` sets the source line in small grey sans at the foot.
- **Scales that tell no lies** (`kit/chart.js`): `nice()` rounds a domain to steps of 1, 2, 2.5 or 5 times a power of ten; `snug()` tries three to eight steps and keeps the one with the least headroom, so a line ends near the top of its chart instead of under a band of empty grid; bars and columns always start at zero. `growing()` gives a scale that widens as the data climbs: its lines lie on nested round steps (1, 2, 10, 20 …), and each step fades in or out by how far apart its lines stand on the screen, so the grid thins out instead of jumping.
- **Gridlines and axes** (`grid`, `xTicks`): hairlines 0.1 vmin thick across the plot and a 0.16 vmin zero line in the axis ink; each label stands on its line at the left, the unit only on the top one; the years hang under the baseline on short ticks, the last one in bold. The data begins to the right of the widest label, so no line ever strikes one, and `avoid` hides the years under a moving year tag.
- **Lines** (`cut`, `stroke`, `wash`, `dot`, `pulse`): a series is a polyline with round joins; `cut()` draws it up to any share of its length and gives its head; the highlighted line is 0.48 vmin (0.55 in 9:16) on a paper halo with its wash under it, the context lines 0.17 vmin; dots sit on paper rings, and on the title and in the outro the end of the line breathes with a widening ring.
- **Notes that point** (`noteText`, `placeNotes`, `drawNote`): a note is a key in the strong weight (a year, a name) over a few short lines of text; `placeNotes()` tries a pole up or down from its point, the text flagged left or right, and keeps the place that touches the fewest lines, notes and edges. A ring marks the point, the pole grows out of it, then the words slide in on a paper halo.
- **Data in the props, as text.** `numbers()` reads "6 6,5 7" or "6; 6.5; 7" (a comma is a decimal comma, "−" a minus); `seriesOf()` reads "Name: values; Name: values"; `pairs()` reads "2011: text; 2019: text"; `fmt()` writes numbers in the page's language with a real minus sign, and every unit stands after a no-break space.
- **The locator map** (`kit/map.js`, outlines from `kit/atlas.js`): an equirectangular map with its longitudes shortened by the cosine of the middle latitude, coasts drawn as smooth curves through the midpoints of the simplified outlines, land in a pale warm grey with its borders in paper, the sea left as paper. `nameSpots()` names the larger neighbours in small spaced capitals, each at its label point or, where that is taken or out of view, at the nearest spot where the whole name lies on its own land, never over the country of the story; the block chooses them for its last view and the camera carries them there. `place()` sets a dot with its name on a paper halo, `scaleBar()` measures the view in round kilometres, and an overview in the corner that covers the least of the country shows where the view lies.

## Shapes, line and light

- Hairlines and thin rules carry the structure: 0.1 vmin gridlines, a 0.14 vmin rule over every head, 0.12 to 0.16 vmin poles and ticks. Weight belongs to the data: the highlighted line, the bars, the columns.
- Bars are flat rectangles without rounded ends; columns stand on a hairline base; a reference is a thin dashed line in ink with its name and value at its top.
- Round joins and caps on every line; dots on paper rings. Bars, columns and land have no outline; the only frames are the overview's and the box in it that shows the view.
- Flat everything: no shadows, no gradients but the highlight's wash and the paper that fades over the map behind the words, no textures, no 3D, no glow, no icons.
- White space is part of the picture: the head and the chart share one left edge, and every chart leaves a quiet margin round the data.

## People, places and things

- **No people.** The data is the cast: its lines, bars, columns and figures carry the story, and its notes say what happened.
- **Places** are shown as a locator map: real country outlines from Natural Earth (public domain), named in German (or English when the page's language is English), a place as a dot at the longitude and latitude the props give.
- **Things**: lines with their wash, bars, thin columns, end dots that breathe, notes on poles, a year tag on the axis, a highlighter band, a dashed reference line, the scale bar and the overview box.
- **Sample data stays sample data.** The blocks' defaults are invented figures for an invented city and say so in their source line ("Quelle: Beispieldaten"); a film with real figures names their real source.
- **Never** a real newspaper's or data desk's house style, masthead, logo, typefaces or chart templates, a chart copied from a publication, or a real person's face.

## Type

Two families, OFL, shipped in `kit/fonts/` (latin and latin-ext, variable): **Newsreader**, an editorial serif with figures all one width, for headlines, deks, statements, figures, values at the line ends and the keys of the steps; **Instrument Sans**, a clean sans, for scales, years, notes, labels, names, kickers and sources. Kickers are Instrument Sans 600 in capitals spaced 0.1 em; country names Instrument Sans 600 in capitals spaced 0.14 em. The film's font, if the user picks one, replaces the sans; the serif stays.

Sizes in vmin (`u` in the kit, a hundredth of the short side), 16:9 / 9:16 / 1:1:

| Role | Face | Size |
| --- | --- | --- |
| Big figure | Newsreader 600, tracked −0.035 em | 30 / 30 / 23, smaller to fit; unit 0.42 of it, raised |
| Title headline | Newsreader 600 | 8.4 / 8.6 / 6.6, up to 2 / 3 / 2 lines |
| Statement | Newsreader 500, marked words 600 | 8.2 / 8.6 / 7.2, up to 4 / 7 / 5 lines |
| Outro sentence | Newsreader 600 | 8.4 / 8.8 / 7.0, up to 3 / 5 / 3 lines |
| Place name | Newsreader 600 | 6.4 / 7.2 / 5.6 |
| Chart headlines (story, steps, chart, ranking) | Newsreader 600 | 4.6 to 5.0 / 5.8 to 6.2 / 4.4 to 5.0 |
| Value at a line's end | Newsreader 600 | 4.4 / 4.6 / 4.4 on the title, 3.2 / 3.8 / 3.2 riding the story's head |
| Number's meaning | Newsreader 400 | 3.1 / 3.6 / 3.1 |
| Deks, the map's sentence | Newsreader 400 | 2.3 to 2.75 / 2.7 to 3.1 / 2.2 to 2.6 |
| Step keys / step text | Newsreader 600 / Instrument Sans 400 | 3.3 / 3.75 / 3.0 and 2.2 / 2.5 / 2.0 |
| Ranking names and values | Instrument Sans 400 / 600 | 2.1 / 2.8 / 2.0 |
| Number's change, panel names | Instrument Sans 600 | 2.2 / 2.5 / 2.2 and 2.0 / 2.4 / 1.9 |
| Notes; the outro's note on the data | Instrument Sans 600 key, 400 text; 400 | 1.85 / 2.0 to 2.15 / 1.85 to 1.9; 2.15 / 2.5 / 2.1 |
| Scale labels, years, line names | Instrument Sans 400 (600 for the highlight's name) | 1.55 to 1.75 / 1.9 to 2.1 / 1.55 to 1.8 |
| Kickers | Instrument Sans 600 caps | 1.8 to 1.85 / 2.1 / 1.8 to 1.85 |
| Source; country names on the map | Instrument Sans 400; 600 caps | 1.6 (1.75 / 2.0 / 1.75 under a statement); 1.45 |

Lines are broken as evenly as their widths allow (`fit()` in `kit/type.js`), which also shrinks a text until it fits its lines. Numbers follow the page's language (in German a decimal comma and a point in the thousands), with a real minus sign and the unit after a no-break space.

## Motion

- **The data moves, the type stands.** Words fade in while they rise about 1.2 to 2 vmin, line by line, and then stay where they are; only lines, bars, columns, dots and the camera of the map move.
- **Lines draw through time.** A line draws from its first year to its last at an even pace, a little eased at both ends; in the signature it takes `draw` seconds (7 by default) and its value counts along at its head. A scale that must grow does so smoothly, looking a moment ahead so the line never outruns it.
- **Notes arrive when the data does.** A note's ring pops on its point as the line reaches it, its pole grows, its words slide in; once set it stays pinned to the data, moving only as the scale moves.
- **Bars grow one after another** from zero, 0.12 s apart, their values counting with them; columns grow in step with the big figure's count; small multiples come in panel by panel, 0.22 s apart, each line drawing in 1.3 s.
- **The map comes down, not round.** The camera sinks from the country's part of the world to the country in about two seconds, eased in and out; the country fills with the highlight, the names fade in as the camera arrives, then the place, its ring and the overview.
- **Breathing, not bouncing.** The end of a line and a place's dot send out a thin ring every 2.4 to 2.6 seconds; nothing bounces, spins or overshoots.
- **Exits** (`out` on every scene): lines draw back to their start, bars shrink, the camera rises, words fade; a block that has left is empty paper.

## Blocks

| File | Shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The front page: the head with a big headline over a finished chart, the other series as grey lines and the story's line in the highlight colour with its wash, its last value and name at its end, one note on a pole, the source; the end dot breathes. Frame 0 is the whole picture | `kicker`, `title`, `dek`, `values`, `label`, `others`, `othersLabel`, `first`, `last`, `unit`, `decimals`, `note`, `source`, `colour`, `out` |
| `blocks/story.html` | The signature: the story's line draws through the years over a scale that widens to keep it, its value riding at its head and the year tagged on the axis; notes pinned as the line reaches them; a grey line to compare; names at the ends | `kicker`, `title`, `dek`, `values`, `label`, `compare`, `compareLabel`, `first`, `last`, `unit`, `decimals`, `notes`, `source`, `draw`, `colour`, `out` |
| `blocks/statement.html` | The finding as a pull quote: a rule, the kicker, one sentence in the serif, its marked words run over by a highlighter band, the source | `kicker`, `text`, `source`, `colour`, `out` |
| `blocks/number.html` | One figure big in the serif counting up, a small raised unit, its meaning and its change; beside it (under it in 9:16 and 1:1) its history as thin columns, the last one in the highlight colour with its value | `kicker`, `value`, `from`, `decimals`, `unit`, `label`, `change`, `series`, `first`, `last`, `colour`, `out` |
| `blocks/steps.html` | A timeline drawn to scale: fine year ticks, each step a dot at its year with its key and text on a pole, above and below in turn (beside the axis in 9:16); a highlighted line runs from step to step and rings the one it has reached | `kicker`, `title`, `steps`, `per`, `colour`, `out` |
| `blocks/chart.html` | Small multiples: one panel per series on one shared scale, the panel's own line over the others in faint grey, the story's series in the highlight colour, each last value at its end | `kicker`, `title`, `dek`, `series`, `highlight`, `first`, `last`, `unit`, `decimals`, `source`, `colour`, `out` |
| `blocks/ranking.html` | A comparison as ranked bars from one zero line, the one the story is about in the highlight colour, names and values on the bars, a dashed reference line (names over the bars in 9:16) | `kicker`, `title`, `dek`, `items`, `highlight`, `sort`, `reference`, `unit`, `decimals`, `source`, `colour`, `out` |
| `blocks/place.html` | A locator map: the camera comes down onto the country, which fills with the highlight among its named neighbours; the place as a dot with its name, a scale bar and an overview in the corner; the name and a sentence beside the map | `kicker`, `name`, `detail`, `country`, `city`, `lon`, `lat`, `colour`, `out` |
| `blocks/outro.html` | The last sentence in the serif, under a rule what the data are and where they come from, and the story's line once more along the foot, running out to its last value, its dot breathing | `text`, `label`, `note`, `values`, `unit`, `decimals`, `colour`, `out` |

Every block draws in all three formats from its own layout table, takes clip-local time, and returns its actors (`title`, `chart`, `head`, `end`, `panel-1` …, `bar-1` …, `axis`, `value`, `columns`, `map`, `place`, `name`, `text`, `line`).

## Kit

| File | What it holds |
| --- | --- |
| `kit/theme.css` | The two faces (`@font-face`, latin and latin-ext), the tokens, the `.page` canvas and the transparent `.words` proxies |
| `kit/kit.js` | `fontsReady`, `clamp`, `lerp`, eases `E` and `ramp`, seeded `R`, `canvas`, `bySize` (caches a layout per size and props), `formatOf`, `fmt`, `list`, `numbers`, `seriesOf`, `pairs`, `norm`, `mix`, `hex`, the colours `C` |
| `kit/type.js` | `SANS`, `SERIF`, `METRICS`, `fontOf`, `runs` (the `*word*` marks), `measure`, `wrap`, `wrapEven`, `fit`, `letter` (with a paper halo, a highlighter band and tracking), `block`, `proxy`, `hide` |
| `kit/chart.js` | Scales `niceStep`, `nice`, `snug`, `lin`, `yearsOf`, `growing`; drawing `crisp`, `grid`, `xTicks`, `cut`, `yAt`, `stroke`, `wash`, `dot`, `pulse`; notes `noteText`, `placeNotes`, `drawNote`; `spread` for names at the line ends |
| `kit/page.js` | The head of a chart (`headOf`, `drawHead`, `proxyHead`) and the `source` line |
| `kit/map.js` | `countries`, `find`, `nameOf`, `mainBox`, `viewOf`, `between`, `project`, `seen`, `inView`, `drawLand`, `inside`, `nameSpots`, `drawNames`, `countryNames`, `place`, `scaleBar` |
| `kit/atlas.js` | The country outlines (Natural Earth by way of world-atlas, simplified and packed), with their licence in its head |
| `kit/fonts/` | Newsreader and Instrument Sans, variable WOFF2, and `OFL-Newsreader.txt`, `OFL-InstrumentSans.txt` |

## Don't

- Don't put two things in the highlight colour, or use it for decoration; everything that is not the story is grey.
- Don't draw a legend where a name at the end of a line will do, or a value axis where values stand on the bars.
- Don't start a bar or a column anywhere but zero, and don't stretch a line's scale to make a change look bigger; let `snug()` and `nice()` choose.
- Don't let a note float: every note stands on a pole that touches its data, and its words keep clear of every line.
- Don't use shadows, gradients (but the wash and the map's paper fade), textures, 3D, glows, icons or pictures.
- Don't animate type after it is set, and don't cut a half-drawn line: use `out`.
- Don't give more decimals than the data has, and don't present the blocks' sample figures as real.
- Don't imitate a real publication: no masthead, logo, house typefaces or chart templates of a real newspaper or data desk.
- Don't draw people or faces.

## Pitfalls

- **A growing scale fell behind its line.** The scale widened only once the line had passed its top, so for a moment the head ran out of the plot into the dek; it now looks a moment ahead (the average of the coming tops) and never stands less than 4 % over what is drawn.
- **Too many gridlines in 9:16.** A growing scale counted its lines in values, so the tall plot filled with them; `growing()` now judges by how far apart the lines stand on the screen, against the plot's height.
- **Labels on their lines were struck by the data.** With the plot starting at the frame's left edge, the first values ran through the scale labels; the data now begins to the right of the widest label.
- **The unit sat on a label that could hardly be seen.** While a growing scale faded its steps in and out, the unit went to the highest tick, often a faint one; it now goes to the highest tick at least 15 % strong.
- **The year tag sat on the year labels.** The tag under the line's head now hides the year labels it would cover (`avoid` in `xTicks()`).
- **Too much headroom.** A plain nice domain put a line ending at 31 under a scale to 40; `snug()` keeps the number of steps with the least empty grid.
- **Notes ran into the axis in the timeline.** A pole now is at least as long as its note's height plus 1.6 vmin, and the keys became serif and larger, so a step reads as date and text at a glance.
- **The first small multiple was narrower.** Its scale labels took its room; the panels now share one width and the labels stand in a gutter.
- **Coasts looked like polygons and names were missing on the map.** The simplified outlines are drawn as curves through their edges' midpoints; names were used up by countries out of view, sat on the country of the story, or found no room at their label point (so Austria went unnamed while Slovenia was named); `nameSpots()` now counts only the names it places, never touches the story's country and tries other spots on each country's own land.
- **Names carried from the last view crowded together while the camera was still far off.** They now fade in only as it arrives, and a name that would touch one already drawn waits.
- **The overview covered the country in 9:16.** It now goes to the corner where it covers least of the country and the place.
- **A big number in figures all one width set loose.** The serif's tabular figures leave wide gaps at 30 vmin; the figure is tracked −0.035 em.
- **Exits left things behind.** The kit's helpers set the canvas's transparency outright, so a fading block's dots and notes stayed at full strength, and the title's end dot waited alone when its line drew back; every helper now multiplies the transparency it is given, and dots and notes fade with their lines.

## Lineage

Inspired by the Data Storytelling style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
