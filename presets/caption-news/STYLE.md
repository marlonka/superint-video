# caption-news: art direction

A news short for the phone, made to be understood with the sound off. Captions carry the story: one page of words at a time, set big in heavy white Libre Franklin, every word coming up at the moment the voice says it, and the point of each sentence under a bar of signal lime that wipes in while it is spoken and turns those words ink. Behind the captions, symbolic pictures made entirely in code fill the frame: a lake in a low sun, cracked mud at a dried-out shore, crop rows running into the sun, a printed report on a desk with one line marked, fair-weather clouds, city lights out of focus. They are shot through a real lens (depth of field with round bokeh, a grade, grain) and labelled "Symbolbild" in the corner, because they illustrate and prove nothing. The film's facts become captions with one more layer each: a sentence is a caption over a picture; a number is one figure that counts up against its whole; steps are a numbered list said one item at a time; a series is columns with a reference level; a place is an invented valley from above with one pin; and in the signature block the lime bar under a figure slides out of the sentence and becomes that figure's bar.

Beside its neighbours: `news-package` is a channel's studio with a desk, straps and a ticker; here there is no studio, no presenter and no channel, and the captions are the programme. `text-flash-cuts` cuts single words on cards; here whole sentences stay readable over pictures, timed to the voice. `editorial-data` lets the chart carry the story; here the caption carries it, and a chart appears only to measure a figure the caption has just said. `map-explainer` models geography in 3D; the map here is a flat sheet that exists to put a pin on one place.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame of a news short made for the phone: a picture that fills the frame (or the dark ground under a chart or a figure); at most one caption, in heavy white type with a soft shadow and a dark band behind it, never in a box; the point of the sentence on a lime bar, in ink; a lime tag at the top left naming the topic; "Symbolbild" at the top right over every picture; a small source line at the bottom left that calls the figures examples; nothing else in the corners. In the tall frame words stay out of the top tenth and the bottom sixth, where a phone's player puts its own buttons and text. Two lime marks pointing at different things, a caption running ahead of the voice, a word that moves when the next one arrives, a picture without its label, a figure without its whole or its comparison, or a second accent colour is a defect.

The reference style fell short in ways this one must not repeat. It cut real footage under its captions, with the footage's credit and licence crowding a corner, so it could only show what somebody had filmed and was free to share. It filled all four corners with tags (a programme name, a source with a date, a summary chip), stacked a second language under every caption and split the frame with a hard line between two pictures, so there were half a dozen things to read before the sentence. It was set in the wide frame although it was meant for phones, and it put two big figures side by side in two accent colours with nothing to measure them against. Here every picture is ours and says it is symbolic; one tag, one label and one source line are all the corners hold; there is one language and one caption at a time; the tall frame comes first; one colour points; and a figure always arrives with its whole or what it is compared with.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#0b0d12` | The film's `background`; the ground under charts and figures (with a soft glow); the colour the end fades to. |
| `--ink` | `#ffffff` | Captions, figures, list items, labels on the map. |
| `--mark` | `#d7ff3a` | The marker bar under the point of a sentence; the topic tag; the figure the story is about (its gauge, column or bar and its value); the pin; the number squares of steps; the short rule over the sources. |
| `--mark-ink` | `#0b0d12` | Words on the marker, the tag, the pin and the number squares. |
| `--down` | `#ff5a47` | A fall or loss in a change chip, and nothing else. |
| `--dim` | `rgba(255,255,255,.74)` | Source lines, labels, the line that says what a chart measures. |
| `--faint`, `--line` | white at 36 % and 22 % | Tracks of gauges and bars; the other columns are white at 30 %, compared bars at 42 %; the dashed reference line. |
| Pictures | water and field in a warm low sun; earth in dusty ochre under a raking sun; paper under a warm desk lamp; sky in clear blue and white; lights in sodium, neon and warm white on near black; the map in slate with blue water and a brown dry ring | Each shot has its own grade; none is a brand's colour. |

## The medium, and how the kit makes it

Three layers, back to front. (1) The pictures. `kit/shots.js` renders a shot in three WebGL2 passes. Pass one runs the shot's fragment shader at 62 % of the frame size (75 % for the map) into a half-float target: the colour compressed as c/(1+c), and in alpha the pixel's signed blur, worked out from its distance and the shot's focus. Pass two is the lens: 40 samples on a spiral within the blur, weighted by each sample's own blur so a sharp edge is not smeared by what is behind it, then exposure (1 − e^(−c·k)) and the shot's grade. Pass three scales to full size with a vignette, a slight colour fringe towards the edges and grain that follows the brightness and changes every frame (the same frame gets the same grain). The shots: `water`, a lake seen from just above the surface, waves summed from many directions that fade out where a pixel covers more than one, the sky and a hazy far shore mirrored with Fresnel, a path of sun glints; `earth`, mud cracked into plates by a warped cell pattern, each plate a little tilted, cracks of varying width and depth, a raking sun with a shadow probe, dust in the air; `field`, rows of a crop every 75 cm running towards a low sun, the near rows sharp and backlit, a tree line, haze; `paper`, a printed report (drawn on a canvas: greeked lines, a figure, a table) on a desk under a lamp, a marker line filling in; `sky`, a slab of cumulus marched through a baked noise volume and lit by the sun; `lights`, a city's lights out of focus, round discs through a seven-blade aperture that turn to cat's eyes towards the corners; `map`, an invented valley in plan, with contours, hill shading, forest, a reservoir filled to a level with its dry ring, a dam, the river below it, a town and roads; `plain`, the ground with a soft glow. Every shot drifts slowly; `take` starts it further into its move.

(2) The captions. `kit/captions.js` holds `Caption`: it splits a text into units (words, and marked phrases kept whole), measures them, breaks pages after sentences (at most three lines in the tall and square frames, two in the wide one, rows shared evenly, a one-line sentence sharing its page with the next when both fit) and sizes the text so the longest word fits the width. Each frame it shows the page being spoken: every word comes up at its time, a marked phrase wipes its bar in over the time it is said. The words keep their places; a page is laid out whole before its first word.

(3) The frame round it all: HTML from `kit/theme.css` and `kit/captions.js` for the tag, the label, the source line, the soft bands that keep words readable (`scrim` behind a caption, `veil` over the whole picture when a block holds more than a caption), figures, gauges, chips, steps, columns, bars and map labels. No word is ever drawn into the WebGL picture, so all of them stay sharp and editable.

## Shapes, line and light

Flat rectangles with square corners: the marker bar, the tag, chips, number squares, gauges, columns, bars and the pin. No rounded boxes, no outlines, no panels behind captions: a caption gets a soft shadow and a band of dark that fades out above and below. The marker sits a little lower than the letters' full height and overhangs the words by an eighth of an em at each end. Lines are rare: one dashed white line for a reference level, the stem of the pin, the map's contours. Light belongs to the pictures (a low sun, a lamp, a bright sky) and the lens turns what is out of focus into round bokeh.

## People, places and things

No people, faces or hands: the pictures are things and places that stand for the story, and the label says so. No real place, company, broadcaster, programme, product or event, and nothing a viewer would take for one. The defaults tell an invented story about the Talsperre Wolkenbrunn, a reservoir of our own, the Kreisstadt it supplies and a dry summer, and every source line says "Erfundene …" with "Beispieldaten" or "Beispiel". No social platform's interface: no like or share icons, no handles, no progress bar, no app's own caption look; the safe band keeps the captions clear of where those apps put theirs.

## Type

Libre Franklin, a heavy grotesque, for everything. Captions and figures at weight 850, tight (−0.022 em, line height 1.05); the tag at 800, uppercase and tracked; list items at 800; labels, the source line and the line under the title at 500–700. Figures use tabular lining numerals so they hold still while they count. German numbers with a real minus sign and a no-break space before a unit (31 %, 180.000 Menschen). Sizes in vmin: captions 7.4–9.6 (the title up to 12.4), figures 22–30, list items 3.4–5.2, labels and the source line 1.5–2.7, the tag 2.2–2.9. A caption shrinks only when its longest word would not fit; it never breaks a word.

## Motion

The voice drives everything. A word comes up when it is said, in 0.13 s, from transparent, a sixth of an em lower and at 93 %; words already there never move. A marked phrase's bar wipes in from the left over the time the phrase is spoken, and its words turn ink as the bar passes. A page stays until the next sentence starts, then the next page takes its place in place, with no transition. Figures count up over 1.3 s with an ease out; columns rise one after another; a change chip springs in when the count has landed; list items slide a little from the left as they are said, and the ones already said step back to 60 %. The pictures drift slowly: over the water, along the crop rows, across the cracks, under the clouds; the map camera comes down onto the valley. Exits take 0.35 s: everything fades and the caption sinks a third of an em (`out`). No flashes, no shakes, no whip pans; nothing ever lights the whole frame.

The signature is the marker that becomes the bar (`blocks/highlight.html`). The sentence is said with its figure under the lime bar. 0.7 s after the figure is said, the other words fade, and the bar itself, its words still on it for a moment, leaves the line and stretches or shrinks over 0.75 s into the bar of that figure on a scale from zero to the whole; the figures it is compared with grow under it in white, and a second caption says what that means. The eye stays on the lime from the sentence into the chart, and never has to look for the point.

## Blocks

| Block | What it shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The open: a picture fading up from the ground, the tag centred over the title, the title as a caption with its key word marked, a short line under it once the title is said. | `title`, `kicker`, `dek`, `picture`, `take`, `times`, `symbol`, `out` |
| `blocks/statement.html` | The workhorse: one or two sentences over a picture. | `picture`, `take`, `kicker`, `text`, `times`, `symbol`, `source`, `out` |
| `blocks/number.html` | One figure, big, counting up; a gauge against its whole; a change chip, coral for a fall and lime for a rise; the caption under it (beside it in the wide frame). | `value`, `unit`, `max`, `change`, `text`, `times`, `kicker`, `picture`, `take`, `symbol`, `source`, `out` |
| `blocks/steps.html` | What happens next: a heading said first, then up to six items with lime number squares, one at a time. | `heading`, `times`, `items`, `starts`, `gap`, `kicker`, `picture`, `take`, `symbol`, `source`, `out` |
| `blocks/chart.html` | A short series as columns rising one after another; the one the story is about in lime with its figure big over it, the rest in white; a dashed reference level with its name. | `heading`, `times`, `what`, `values`, `labels`, `unit`, `mark`, `ref`, `refLabel`, `at`, `kicker`, `picture`, `take`, `symbol`, `source`, `out` |
| `blocks/place.html` | The invented valley from above, the camera coming down onto the reservoir and its dam; a lime pin with the place's name, small labels on the dam and the town, a scale bar; the caption low in the frame. | `place`, `town`, `dam`, `text`, `times`, `level`, `from`, `to`, `move`, `kicker`, `source`, `out` |
| `blocks/highlight.html` | **Signature.** The sentence with its figure marked; then the marker leaves the sentence and becomes the bar of the figure, beside bars to compare it with, and a second caption follows. | `text`, `times`, `value`, `unit`, `max`, `label`, `compare`, `move`, `then`, `thenTimes`, `kicker`, `picture`, `take`, `symbol`, `source`, `out` |
| `blocks/outro.html` | The end: the tag centred over a summary, a short lime rule, the sources with the plain statement that the figures are examples; can fade to the ground. | `kicker`, `text`, `times`, `sources`, `picture`, `take`, `symbol`, `fade`, `out` |

Pictures are named in English or German: `water` (wasser, see), `earth` (erde, boden, dürre), `field` (feld, acker, ernte), `paper` (papier, bericht, dokument), `sky` (himmel, wolken, wetter), `lights` (lichter, stadt, nacht) and `none` (ohne) for the plain ground; the map belongs to `place`. Mark the point of a sentence with `*stars*`: two to four words, one phrase a sentence, the words a viewer should keep (a figure, a turn, a consequence), never a whole clause. All blocks work in 9:16, 16:9 and 1:1 with layouts of their own, take an `out` second for their exit and report their parts as actors.

## Words in time

The captions are only as good as their timing, so give every caption block its `times` once the voice exists. `audio/words.json` lists each spoken word with its `start` in seconds. For a block whose clip starts at `startFrame` F, take the words its caption says, subtract F / 30 from each start and write the results in order, separated by spaces: `times: "0.18 0.41 0.62 0.95"`. One time per word of the caption as it is written, where a word is what stands between spaces and a marked phrase counts with all its words. Without `times`, the words are paced at 15 letters a second from a start of their own, which is right for drafts and wrong for the film. The caption's text should be the narration's words; shorten by leaving whole sentences out, not words. `highlight` takes a second list, `thenTimes`, for its second caption; `steps` takes `starts`, one per item.

## Kit

| File | What it does |
| --- | --- |
| `kit/theme.css` | Tokens, Libre Franklin, and the parts: caption, marker, tag, label, source line, figure, chips, labels and values, steps, map labels. |
| `kit/kit.js` | Style-neutral helpers: fonts ready, easing and springs, words split for reveals, text fitting. |
| `kit/shots.js` | `Shots`: the three-pass renderer and the shot shaders (`SHOTS`, `shotOf` for names in English and German), the report page and the cloud noise it draws, and `MAP` with the places on the map. |
| `kit/captions.js` | The frame (`frameOf`: margins and the safe band), `Caption` (pages, words in time, the marker and its `wipe`), `timesOf` and `spokenBy`, the shared parts (`chrome` for tag, label and source line, `scrim`, `veil`), actors and German numbers (`num`, `numOf`). |

## Don't

- Don't use footage, photographs, stock pictures or screenshots; every picture is made in code and labelled "Symbolbild".
- Don't show people, real places, companies, brands, broadcasters, programmes or events, or anything that could pass for them; don't put real figures in the defaults.
- Don't imitate a social app: no interface, icons, handles or progress bars, and no app's own caption look.
- Don't put a box, panel or outline behind a caption; a shadow and a soft band are enough.
- Don't mark more than one phrase in a sentence, or words that are not its point; lime means "this is the point" and nothing else, and coral only marks a fall.
- Don't set a second language under the captions, and don't show two captions at once (the second caption of `highlight` comes after the first has gone).
- Don't let captions run ahead of the voice or lag behind it; give `times`.
- Don't put words in the top tenth or the bottom sixth of the tall frame.
- Don't show a figure alone: give it its whole (`max`), a reference level or figures to compare with.
- Don't cut a picture in two with a line, flash the frame or shake the camera.

## Pitfalls

- `words.json` splits hyphenated words ("Trinkwasser-Versorgung" becomes two entries) and may write a number differently from the caption; count the caption's words, not its letters, and where words.json has two entries for one word of the caption, keep the first time.
- A marked phrase is one unit: its bar runs from its first word's start over the time of all its words, and punctuation glued to it goes under the bar, so a phrase that ends a sentence takes its full stop with it.
- Lay a page out whole before its first word: if the first page only appeared with its first word, the tag and the band would jump. `Caption.draw` shows page one, its words not yet up, before anyone speaks.
- Measure after setting text and size: blocks place elements from their measured size each frame, so set an element's text and font size before reading `offsetWidth` or `offsetHeight`, and await `fontsReady` or the first frame measures a fallback font.
- The marker's moving bar in `highlight` takes its start from the laid-out marker; if the marked phrase is on a later page, the caption holds that page once the move starts.
- `level` on the map is a fraction between the lowest water (262 m) and full (330 m), not a share of the volume: pick it so the water looks right next to the figure, not equal to it.
- Without `EXT_color_buffer_float` the renderer falls back to 8-bit targets: the depth of field still works, but bright suns band a little.
- The tall frame crops the shots at the sides, the wide one at the top and bottom: each shot widens its field of view and moves its horizon with the frame's shape. Check a new take in all three formats.
- Map labels hide where the caption would cover them; put the caption where the place is not.

## Lineage

Inspired by the Caption News style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
