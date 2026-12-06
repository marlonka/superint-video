# screencast: art direction

A screen recording of a friendly app, made with more care than a recording ever gets. The app is our own: Kladde, a bright workspace for pages, lists, numbers and maps, with its own mark, its own glyphs and Nunito for every word. Its window floats over a soft pastel backdrop with a deep, soft shadow. A cursor with a hand's weight moves through it along gentle arcs, eases into its target, clicks with a ring that spreads and types words letter by letter; the camera leans in where something happens and pulls back when it is done; a highlighter marks words, popovers and menus open, a tooltip names a bar, and in the style's own move a dark veil falls over the app and a spotlight takes the viewer round it. Pim walks along: a small mint gumdrop with a sprout on its head, the app's guide, who stands on the edges of cards, looks at the cursor, points, hops and waves. Every word is in the app. Use it for software tutorials, product and feature tours, onboarding, how a workflow runs in a tool, release notes told as a walk through the screens, and any digital routine a viewer should be able to follow click by click.

Its neighbours: `launch` rebuilds one real product's own interface, flat on a dark ground, and lets music carry large lines; here the app is invented, the ground is light and pastel, a narrator explains, and a cursor, a camera and a guide do the showing. `tabletop-apps` puts apps of its own on devices on a sunny desk and sends tokens between them in 3D; here there is one window, seen flat, and the cursor is the hand. `microgame` turns a lesson into small games with a score; here nothing is a game, the viewer watches someone use a tool calmly. `flat-explainer` illustrates the real subject with characters and places; here the picture is always the app, and the only character is Pim. Take `screencast` when the film shows how to do something on a screen.

This file is the look contract: palette, medium, the app, the guide, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from a polished tutorial of a real, well-made app that nobody has seen before. The app's window is in the frame, whole or in a close-up, with its rounded corners (22 wu) and its soft violet shadow on the backdrop whenever the camera is out far enough to show them. Something in the frame is clearly about to happen or has just happened: the cursor is on its way to a button, a ring is spreading from a click, a menu has just opened, a word is being typed, Pim is pointing. The words that matter are large enough to read on a phone (24 px or more at 1080p for anything the narration refers to). A frame fails if it shows a real app, system or device (three round window buttons, a menu bar with a clock, a dock, a known icon or logo, a real map service or a real company in the data), if a word stands outside the app (a floating caption, a label on the backdrop), if the cursor sits on top of the words it is about, if Pim covers a word or a target, if the window is cut by the frame at a zoom of 1, or if a flash lights most of the frame.

## Palette

Paper-white app, inky words, one strong iris for Kladde and a few soft accents; the backdrop is pastel and lies further back than the window. Tokens in `kit/theme.css` (the app's full set is `C` in `kit/app.js`):

| Token | Hex | Use |
| --- | --- | --- |
| `--stage` | `#f6eef8` | the backdrop's middle; the film's background |
| `--stage-warm` | `#fdf0e3` | the backdrop's warm corner, top left |
| `--stage-cool` | `#e5e7ff` | the backdrop's cool corner, bottom right |
| `--paper` | `#ffffff` | the window, cards, popovers |
| `--side` | `#f7f5fc` | the side bar; tiles in a card |
| `--ink` | `#1d1b2e` | words, the cursor, tooltips |
| `--ink-2` | `#5d5a73` | quieter words: subtitles, hints, captions, values |
| `--line` | `#ebe8f2` | hairlines and greeked text (`#dedaea` for greeked text on a tint) |
| `--iris` | `#5b4cf0` | Kladde's colour: the accent word, primary buttons, selections, the click rings |
| `--sun` | `#ffc53d` | the highlighter (at 55 %) and the spotlight's ring |
| `--mint` | `#1fb487` | done, ticked, shared, progress |
| `--sky` | `#2f8cff` | a tag colour: dates, the chart's kicker |
| `--berry` | `#e5488c` | a tag colour: likes, the outro's kicker |
| `--coral` | `#ff6b57` | the badge in the side bar, the map pin, places |
| `--pim` | `#43d3ac` | Pim's body |

Each colour has a soft partner for chips and tiles (`#ecebff`, `#fff4d1`, `#dcf6ec`, `#e1eeff`, `#fde3ee`, `#ffe7e2`). A screen uses iris and at most two other accents; quiet glyphs are `#9a97ad`. The backdrop's colour clouds are peach `rgb(255,196,160)`, mint `rgb(186,238,214)`, sky `rgb(192,214,255)` and lilac `rgb(222,206,255)`. The tour's veil is `rgba(24,20,48,.56)`. Pictures inside the app (covers, galleries, the map) are flat illustrated landscapes in four palettes: dawn (lilac and peach), meadow (greens), sea (blues) and dusk (pinks and plum); the map is pale sage `#eef2e6` with cream blocks, green parks, a blue river and lake and yellow roads.

## The medium, and how the kit makes it

One Canvas2D per scene at the output's resolution, drawn again from nothing for every frame. Everything inside the window is laid out in window units (wu): the window is 1600 × 900 wu in 16:9, 900 × 1560 in 9:16 and 1000 × 960 in 1:1, and at a zoom of 1 it fills 88 % of the frame's limiting side, so 1 wu is 1.06 px at 1080p in 16:9 and 9:16 and 0.95 px in 1:1. `kit/stage.js` holds the camera: keys `{ t, x, y, z, d }` name the window point in the frame's centre and the zoom; the camera rests on a key and moves to the next over `d` seconds with a smootherstep, the zoom moving in its logarithm so a push-in feels even. `focus(S, rect, { fill, zmax })` frames a rectangle, `keep()` stops a zoomed view from showing past the window's edge, and `home()` is the whole window.

`kit/shot.js` puts a frame together in one call, `shoot()`: the backdrop (a diagonal gradient from warm cream through pink to periwinkle, four colour clouds that drift by a slow noise and move at a fifth of the window's speed when the camera pans, a dot grid at 3.4 vmin that moves at half, and a fine multiplied grain at 4.5 %), the window's shadow (blur 90 wu, 40 wu down, `rgba(52,38,120,.22)`), its white body and its frame (`chrome()`), the scene's page, the click rings, Pim, and last the cursor in frame pixels so it keeps its size: 3.6 vmin tall times the square root of the zoom. Canvas shadows are in device pixels, so every shadow inside the window is scaled by the view's `k` (`shadowed()`): cards keep their softness when the camera leans in.

The cursor (`kit/pointer.js`) is a rounded arrow of our own, ink with a white edge and a soft shadow, larger than a real one. Its path is a list of keys `{ t, x, y, d, bend, click }`: it travels to each key over `d` seconds (by default 0.38 s plus a second per 1900 wu, between 0.42 and 1.1 s) on a quadratic arc that bows upwards by 16 % of the distance, with a weighted ease (fast start, long settle) and a faint streak behind it when it moves fast; at rest it trembles by about 1 wu. A click presses it for 0.18 s and sends two iris rings from its tip (7 to 41 wu over 0.6 s). Typing shows letters at a hand's uneven pace (`typed()`): each takes between 0.55 and 1.45 of 1/cps, a space a little longer; a caret in iris stands after the last letter and blinks once the typing is done (1.1 s period).

Everything is a pure function of time: the cursor's place, the camera, a menu's spring, a count, Pim's blink.

## Kladde, the app

`chrome()` (`kit/app.js`) draws the frame of the window per format. In 16:9: a top bar 66 wu high (Kladde's mark and name, a breadcrumb of section and page, a search field with a `/` key, three team avatars and an iris "Teilen" button) and a side bar 256 wu wide on `#f7f5fc` (the team's name, six sections with glyphs: Start, Posteingang with a coral badge, Seiten, Aufgaben, Karten, Zahlen; three favourites with colour squares; a "Pim fragen" card with Pim's face; a soft "Neue Seite" button). In 1:1 the side bar shrinks to a rail of glyphs 78 wu wide. In 9:16 the top bar is 76 wu with a menu glyph, the mark, a search key, the user's avatar and a share button with a glyph; there is no side bar. `layoutOf()` gives every part's box, `column()` the page's text column.

Inside the pages: white cards with radius 16 to 24 wu, a shadow of 26 wu blur and a hairline; chips in a tag colour on its soft partner; buttons (primary iris, soft, ghost, done in mint) that press in by 5 % and darken; check boxes that pop and draw their tick; search fields that take a focus ring; avatars as a head and shoulders in soft colours; greeked lines (`greek()`) wherever a real page would have text nobody needs to read; covers and galleries (`cover()`), a map of our own (`mapArt()`: blocks, parks, a river, a lake, roads and greyed street names, panned and zoomed by `at` and `z`), sparklines and bars. The glyphs are our own, drawn from strokes and circles: home, inbox, page, check, map, chart, search, plus, bell, spark, star, pin, calendar, users, chevron, next, dots, menu, share, marker, comment, link, image, list, table, bold, italic, flag, clock, heart. Kladde's mark is a white page with a folded corner on an iris tile with a yellow spark.

The app speaks German or English: `tr()` reads `<html lang>`, so a scene whose root says `lang="en"` gets "Share", "Tasks", "Next", "Done" and the rest. All data shown is invented or general; no real company, brand or place name is in the app.

## Pim, the guide

Pim (`kit/pim.js`) is Kladde's helper, drawn in soft vector shading: a gumdrop body in a gradient from `#93f5d8` through `#43d3ac` to `#169a7c` with a light belly, a thin outline `#0f7f66`, a sprout with two leaves on top, two large eyes with pupils and highlights that follow what Pim looks at, pink cheeks, a small mouth (a smile, or an "o" for `wow`), stub arms behind the body and two feet. Pim is 92 to 158 wu tall: about a fifth of the window's height in 16:9. Pim always stands on an edge (the top of a card, the bottom of a cover, the window's lower edge) with a soft ground shadow that shrinks as Pim leaves it, and never floats on nothing for longer than a hop. `pim()` takes `look` (towards the cursor or the target), `mood` (`happy`, `wow`), `wave`, `point` (an angle; the arm keeps at least 40° out from straight up so it never hides behind the body), `squash` and `air`; `hopOf()` gives a hop from edge to edge with a crouch before and a springy landing. Pim blinks about every three seconds, breathes by a slight squash, and is the only character in the film. Pim's face also serves as the app's own avatar for help (the "Pim fragen" card, the welcome page).

Pim is ours and plain: never a crab, never orange, never pixels, never a creature that resembles anybody's mascot.

## Type

- Nunito for every word, from the tool's own font library: 900 for titles, headings, the number, the place's name and Kladde's name; 800 for a statement, list rows, buttons, menu items, chips and table labels; 700 for subtitles, captions, notes, hints and quiet labels.
- Sizes in wu, 16:9 / 9:16 / 1:1 (multiply by about 1.06 and by the camera's zoom for px at 1080p): a title 78 / 88 / 68; a statement 60 / 62 / 50 with lines at 1.2; a heading over steps 62 / 66 / 54 and its rows 36 / 40 / 33; the number 210 / 200 / 170; a chart's heading 54 / 60 / 48 and its table 23 / 26 / 21; a place's name 46 / 54 / 40 and its caption 22 / 26 / 20; the tour card's stop 30 / 36 / 28 and its hint 19 / 23 / 18; the closing line 74 / 80 / 60 and its note 26 / 30 / 23. The app's own labels are 13 to 21 wu; capitals in a card's header are 14 wu tracked 0.1 em in `#9a97ad`.
- `setText()` fits a text to a width in a given number of lines, shrinking it if it must, and balances the lines, so a heading never leaves one word alone.
- Accent: `*word*` is set in iris; in the title, the statement and the outro a highlighter in sun at 55 % sweeps under it from left to right once it is there. In the statement the cursor itself marks it: it drags a selection over the words, a floating toolbar opens and the highlighter button is clicked.
- Words are typed or already there. A title is typed at about 15 letters a second into an empty page whose placeholder ("Ohne Titel") gives way to the first letter; a search at 16; a subtitle quickly after the title. Text that the app would already hold (a statement on a page, a table, a card) is there from the first frame and gets marked, ticked or opened.
- Studio edits the words through transparent HTML stand-ins (`.proxy`) laid over the drawn letters; what is seen is always the canvas.

## Motion

- The cursor leads. Each beat of a block starts with the cursor moving to something; nothing in the app changes unless the cursor clicked it, typed it or hovers it (a count, a check that the narration ticks off, Pim). Hover comes 0.3 to 0.4 s before a click and lightens the target.
- Clicks are answered at once and with a spring: a menu drops (scale from 0.9, 0.2 s), a card springs open from where it was, a chart grows out of the selected column, a popover slides down 10 wu as it fades in, a button turns mint with a tick. Things that close fade out in 0.2 to 0.35 s.
- The camera follows attention: it starts on the page at a zoom of 1 to 1.2, leans in to 1.3 to 1.6 on the detail once the cursor has acted, and eases back. It moves 0.2 s before or with the click it serves, over 0.85 to 1.9 s, never faster. It never shakes, rolls or snaps.
- Pim reacts: looks at the cursor, turns `wow` at a reveal, hops to the next edge (0.4 to 0.7 s), points at what the narration names, cheers with a jump of 36 to 60 wu, waves goodbye.
- Counting numbers and growing bars have an overshoot of a few per cent (`outBack`); check boxes pop by 20 %; confetti (30 to 34 pieces in the six colours) bursts at most once per block and only for done: the last tick of the steps, the share in the outro.
- No flash. The veil of the tour comes down over 0.5 s and lifts over 0.7 s; nothing else changes the brightness of most of the frame. The spotlight's ring pulses gently (about 0.55 Hz), the caret blinks at 1.1 s; nothing strobes.
- Exits (`out`): the window sinks by 46 wu, shrinks by 5 % and fades into the backdrop over 0.8 s. The outro instead pulls the camera back at `down` until the whole window floats small on its backdrop (zoom 0.84), while Pim waves and the cursor leaves the frame.

## Blocks

| Block | What it does | Main props |
| --- | --- | --- |
| `scenes/title.html` | A new page with a dawn cover: the cursor clicks into the empty title, it is typed letter by letter and the accent gets the highlighter, the subtitle follows; Pim waves from the window's corner, then hops onto the cover; the camera leans in on the page's head | `kicker`, `title`, `subtitle`, `out` |
| `blocks/statement.html` | A page with one sentence in a callout; the cursor drags a selection over the accent words, a floating toolbar opens, the highlighter is clicked and the words turn iris over a sun stroke; Pim cheers on the callout's edge; the camera moves in on the callout | `kicker`, `text`, `out` |
| `blocks/number.html` | A dashboard of cards; a click on one springs it open over a dimmed board, the value counts up, the unit and the label follow, a sparkline draws; Pim hops onto the big card and says `wow` | `kicker`, `value`, `unit`, `label`, `out` |
| `blocks/steps.html` | A checklist page with a progress bar; the steps are ticked on their beats while the next waits highlighted, the bar fills, confetti on the last; Pim hops down beside the rows and points | `kicker`, `caption`, `step1`–`step5`, `beat`, `out` |
| `blocks/chart.html` | A table: the cursor selects a column, opens its menu and picks "Diagramm"; a chart grows out of the selection (beside the table in 16:9, below it in 9:16, over it in 1:1), the bars rise one after another with their numbers, the tallest is hovered and gets a tooltip | `kicker`, `caption`, `labels`, `values`, `unit`, `decimals`, `out` |
| `blocks/place.html` | A map view: the cursor clicks the search, types the place, picks the suggestion; the map flies there, a pin drops with rings, a card names the place, a scale bar appears; Pim stands on the card and points at the pin | `kicker`, `place`, `caption`, `scale`, `out` |
| `blocks/tour.html` | The signature: a welcome page goes dark under a veil, a spotlight with a sun ring glides from part to part (the quick tiles, the recent pages, the tasks, the share button), a tour card follows it with "n von N", the stop and a hint, Pim rides on the card and points, the cursor clicks "Weiter" and finally "Fertig", the camera leans in on each stop; then the veil lifts and Pim jumps down onto a tile | `kicker`, `stop1`–`stop4`, `hint1`–`hint4`, `beat`, `out` |
| `blocks/outro.html` | A closing page with a dusk cover and Pim's face as its icon; the cursor clicks "Teilen", the button turns mint, "Link kopiert" opens below it, a little confetti; at `down` the camera pulls back until the whole window floats on its backdrop, Pim waves and the cursor leaves | `kicker`, `title`, `note`, `down`, `out` |

Every block lays itself out for 16:9, 9:16 and 1:1 (its own column, its own camera keys, its own place for Pim), returns actors for its words, and leaves through `out`. Leave `stop4` empty to end the tour after three stops; the last stop is always the share button.

## Kit

| File | What it gives a scene |
| --- | --- |
| `kit/stage.js` | `stage(canvas)`, `frameOf`, `pick`, `WIN`; the camera `camAt`, `focus`, `keep`, `home`, `view`, `apply`, `toFrame`, `boxOut`; `backdrop`, `windowBody`; the words `proxy`, `actorOf`, `word`; `exitOf`, `leaving` |
| `kit/shot.js` | `shoot(S, time, { cam, keys, out, app, page, guide, hide })` the whole frame in one call; `lookAt` for Pim's eyes; `filler` the blocks of a page nobody reads |
| `kit/app.js` | Kladde: colours `C` and `TAGS`, `chrome`, `layoutOf`, `column`, `card`, `shadowed`, `button`, `chip`, `checkbox`, `field`, `tooltip`, `avatar`, `glyph`, `greek`, `logo`, `tr` |
| `kit/pointer.js` | the cursor: `pointer`, `drawCursor`, `ripples`, `clicks`, `pressAt`, `clickTime`; typing: `typed`, `typedEnd`, `caretOn` |
| `kit/pim.js` | `pim`, `face`, `hopOf`, `blinkAt` |
| `kit/type.js` | `setText`, `drawText` (accent, highlighter, carets), `line`, `words`, `plain`, `boundsOf`, `rr`, `font`, `parseNumber`, `formatNumber`, `mixColor` |
| `kit/art.js` | pictures inside the app: `cover` (four palettes), `mapArt`, `sparkline`, `confetti` |
| `kit/m.js` | easing (`smooth`, `smoother`, `spring`, `outBack`, `weighted`), `mix`, `clamp`, hashes, noise, `rng` |
| `kit/kit.js` | shared helpers and `fontsReady` |
| `kit/theme.css` | tokens, the canvas, the proxies |

A new scene: `const film = stage(canvas)`; in `render`, `const S = film(ctx)`, lay out once with `layoutOf(S)` and `column()`, write the cursor's keys and the camera's keys, then call `shoot(S, time, { cam, keys, app: { active, crumb, page }, page(g, V) { … }, guide(g, V, cur) { pim(…) } })` and return `word()` actors for the drawn words.

## Don't

- Don't draw a real app, system or device: no three round buttons, no title bar with a window's name, no menu bar or clock, no dock or task bar, no known icon, no phone frame. Kladde's chrome is the only chrome.
- Don't use a mascot that resembles anybody's: no crab, nothing orange with legs, no pixel creature. Pim is mint, round and soft.
- Don't put a word outside the window, and don't caption the film over the backdrop.
- Don't let anything happen without a cause: the cursor moves first, then the app answers. Don't move the cursor in a straight line at an even speed or teleport it.
- Don't let the cursor rest on the words it is about, or Pim stand over a target or a word.
- Don't zoom past about 1.6 or snap the camera; don't pan while the viewer must read.
- Don't fill the app with lorem ipsum: text nobody needs to read is greeked lines, text the viewer reads is real and short.
- Don't flash the frame or blink anything but the caret and Pim's eyes.

## Pitfalls

- Canvas shadows ignore the transform: a card's blur set in wu shrinks to nothing when the camera zooms in. Pass the view's `k` to `card()` and `shadowed()`.
- A helper that sets `globalAlpha` outright breaks every fade around it (the avatars showed at full strength under a fading popover); multiply it (`g.globalAlpha *= …`).
- Pim's shadow stayed on the ground far below during a hop between two heights; it now fades and shrinks with `air` (to half its strength a third of Pim's height up).
- Aimed straight up, Pim's arm vanished behind the body; `pim()` now keeps a pointing arm at least 40° out to the side.
- A floating toolbar over the selected words covered the line above them; it sits above the callout instead. The chart's tooltip collided with the chart's heading over the tallest bar; the bars leave 200 wu of headroom and the tooltip replaces that bar's number.
- 1:1 has no room for a chart under its table, so the chart grows over the table there. 9:16 leaves Pim's height between table and chart, or Pim stands in the table.
- The tour card leaves Pim's height plus 22 wu between itself and the spotlight, or Pim stands inside the lit part.
- A camera that follows a stop starts moving with the click, not after it; started 0.85 s late, the share button at the top was out of the frame for half a second.
- `mapArt()` is a finite town about 2500 by 2200 map units; keep `at` inside it and the zoom at 0.75 or more in 16:9, or its plain ground shows round the edges.
- `word()` needs a box in every frame: before the words are drawn, pass a zero box.
- `*word*,` with punctuation after the closing star must still be an accent; `words()` keeps the punctuation outside the accent.

## Lineage

Inspired by the Mascot Screencast style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
