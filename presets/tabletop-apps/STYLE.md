# tabletop-apps: art direction

A wooden desk by a window on a sunny morning, filmed low and close like a still life for a magazine. On the desk stand devices of our own, and their screens show apps of our own: a pane of glass in a thin aluminium frame on an oak foot, slates in soft coloured rims, lying flat or propped on a stand, a round dial on brass legs. Round them is what a desk has on it: a mug of coffee that steams, a plant in a clay pot, a closed notebook, a pencil, two sticky notes with doodles. The sun comes in through the window behind and to the left, and its frame and the leaves of a plant outside lie across everything as soft shadow; dust drifts in the beam. Things move from app to app as tokens: a small tile (a photo, a tick, a pin, a coloured glyph) lifts out of one screen's glass, flies over the desk in an arc, turning from that screen's face to the other's, and sinks into the next screen, which takes it in. Every word is on a screen. Use it for how apps and services work together, the path data takes between devices, what happens when you press send, digital habits and everyday technology, workflows and tutorials about tools, onboarding, a morning's routine, and any subject that can be told as one thing passing from place to place.

Its neighbours: `launch` rebuilds one product's interface flat on a dark ground; here the apps are things in a room, on glass that stands in daylight, and none of them is a real product. `miniature-3d` is a cut-open building at night with objects that act; here it is one desk in the morning and only the tokens move. `glass-product` films one invented object in a dark studio; here there is no studio, the light is the sun and the room. `iso-infographic` carries a flow from station to station on flat tiles; here a token flies from device to device with weight and shadow. Take `tabletop-apps` when the film is about something passing between apps, screens or people, or about the small rituals of working with them.

This file is the look contract: palette, medium, light, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a real desk with things on it that someone uses every day. The camera stands low, 11° to 14° above the desk in 16:9 (15° to 19° in 9:16, 13° to 15° in 1:1), close to the screen that matters, so the near edge of the desk and the far things fall out of focus and the words on the screen are sharp. The light comes from the window: a warm sun from behind on the left, about 28° high, so shadows fall towards the lens and to the right; the window's frame and a plant outside print soft bars and leaves on the desk and on the things; the shade is filled with cool sky and a warm bounce from the oak. The screens glow with their own light, a little brighter than the paper in the sun would be, and mirror the bright window as a faint sheen. The desk is oak in planks 16.5 cm wide running across the frame, with long grain, pores and seams. A frame fails if a word stands anywhere but on a screen (floating captions, a label stuck on a thing, visible HTML), if a device could be taken for a real one (a notch, a camera hole, a known shape, a logo, a status bar with a clock and battery, three round window buttons, a dock, an app icon anyone knows), if the light is flat and the shadows are missing, if a screen burns white, if a token passes through a thing or flies out of the frame, if the desk is empty round the devices, or if a flash lights most of the frame.

## Palette

The room is warm and in shade; the apps are paper-white with five accents; the sun is the brightest thing and it stays on the desk. Tokens in `kit/theme.css` (the apps' colours are `C` in `kit/ui.js`, the materials `MAT` in `kit/things.js`):

| Token | Hex | Use |
| --- | --- | --- |
| `--room` | `#3b3128` | the room beyond the desk, in shade; the film's background |
| `--oak` | `#9c6b43` | the desk as it reads in the frame; the shader paints its planks from honey `#c8aa86` to grain `#a68561` |
| `--paper` | `#fbf8f2` | the apps' surface |
| `--paper-2` | `#f3eee5` | side columns, wells, round controls |
| `--ink` | `#1f2328` | words on the screens |
| `--ink-2` | `#5b6168` | quieter words: subtitles, labels, kickers |
| `--tomato` | `#e8553d` | the accent word; the first accent |
| `--ocean` | `#2f6fdb` | a second accent: the photo app, the chart |
| `--moss` | `#3e9b6a` | done, ticked, arrived |
| `--saffron` | `#f2b035` | the marker under an accent word, a unit, the yellow note |
| `--plum` | `#8a5cc7` | a fifth accent, used sparingly |
| `--night` | `#171a20` | a screen in its dark mode: the dial, one server app |
| `--sun` | `#fff1da` | the window light |

Each app takes one accent for its tab and its active things; a scene uses two or three accents, never all five on one screen. Greeked lines are `#e4ddd2`, quiet glyphs `#9aa0a6`. The materials: brushed aluminium `#c9cbce` for the pane's frame and dark aluminium `#6c7076` for stands; rims of soft rubber in muted colours (terracotta `#d9826a`, sky `#7fa7c9`, sage `#86b89a`, mustard `#e0b347`, lilac `#b6a1d8`, coral `#e88a6e`), one per slate; the pane's foot and the dial's cradle in pale oak `#c9a074`; the dial's body in glazed ceramic, pale `#e9e3d8` or charcoal `#2b2f36`; brass legs; the mug glazed off-white or sand with coffee nearly black; the notebook's cover deep green `#3b4f45` with a black band; a blue pencil `#2f5d8a`; sticky notes yellow `#f6d65c` and pink `#f4a6a0`; a terracotta pot with dark green leaves.

## The medium, and how the kit makes it

`kit/desk.js` is a WebGL2 renderer for things on a desk, in centimetres, the desk's top at y = 0. Scenes build their things from `kit/things.js` (meshes with materials: aluminium, glass, ceramic, rubber, oak, brass, paper, leaves, coffee) and place them with `place(x, z, turn)`. Every screen is a Canvas2D of its own, painted by the scene each frame with the app's picture (`kit/ui.js`) and uploaded as a texture; tokens take their faces from a small atlas, sticky notes their doodles from another.

The light is computed, not painted. The sun reaches a point through the window: `gobo()` finds where the ray crosses the window's plane and lays the frame's mullions and transoms and the moving leaves of a plant outside over the light, softer the further the point is from the window. Shadows come from a 2048² shadow map read with a blocker search, so they are sharp where a thing touches the desk and soften with distance. The sky fills the shade, the oak throws warm light back up, glass, glaze and coffee mirror the room (a warm wall, the window bright to one side), and every thing's footprint darkens the desk under it (`dress()` paints the contact shadows). The back wall carries the window, lit by the sun's patch. After the opaque pass, an additive pass draws dust motes in the beam (lit only where the sun reaches them, each a soft disc as wide as its blur) and steam over the mug (a ribbon of noise that is brightest when the sun is behind it). Then `kit/gl.js` does the depth of field (a gather blur by distance from the focus), bloom over the brightest highlights, grain, a vignette and a warm grade.

The camera (`kit/shot.js`) is fitted round the screen that matters (`fitTo()`, which iterates until the corners sit in a safe part of the frame), then `glide()` (`kit/set.js`) moves it slowly: over 8 to 10 seconds it pushes in by 4 to 6 %, swings round the screen by 3° to 11°, rises a little and drifts a centimetre or two; the focus lies on the words. The field of view is 0.5 rad in 16:9, 0.62 in 9:16 and 0.55 in 1:1. `fly()` moves the camera along keys instead, for the signature, where it follows the token from station to station.

Everything is a pure function of time: the screens are repainted from the time, the tokens' flights are computed from their start and length, the leaves sway by a noise of the time. Nothing accumulates between frames.

## Light

- One sun, one window, morning. The sun's colour is a warm white (`#fff1da` on paper); the sky's fill is cool, the bounce from the oak warm. Don't add lamps, rim lights or coloured light.
- The gobo is always there: the window's bars and the leaves fall across the desk and up the devices. Place the devices so a bar or a patch of leaves crosses some of them but never the words on a screen.
- Shadows fall towards the lens and to the right. Every thing stands in its shadow and on its contact shadow; nothing floats.
- Screens are self-lit at about the paper's brightness in the sun; a screen in the sun's patch gets a faint sheen of the window, never a glare over the words.
- Dust is sparse and small, a few dozen motes visible at a time, and the steam is thin. They are air, not effects.
- The grade is warm and gentle: contrast 1.07, saturation 1.04, a vignette of 0.34, grain 0.018. Highlights bloom only where the sun hits glaze or brass.
- No flash. Nothing in the frame brightens by more than a little at once: a photo fills its slot over a quarter of a second, a ring spreading round a slot is a thin line, screens sleep over 0.6 s or more. The brightest things (the sun's patches, the window's reflections) stay where they are.

## Devices and apps

The devices are our own and plain; none has a notch, a camera, a button, a speaker grille, a logo or a known silhouette:

- The **pane** (`pane()`): a window as a thing, a slab of glass 27 to 46 cm wide in a thin brushed-aluminium frame, standing on a pale oak foot and leaning back by about 9°. It carries the main words.
- **Slates** (`slate()`): hand-held screens 14 to 17 cm wide in a thick soft rim of colour, lying flat with the top away from the lens, or propped on a small dark stand (`lean`). They hold what a token comes from or goes to: a photo grid, a conversation, a list.
- The **dial** (`dial()`): a round screen 15 to 21 cm across in a ceramic puck, lying flat or tilted up (`tilt`) in an oak cradle on two brass legs. Its glass is dark (`#171a20`); it holds one number, or one stop on a journey.

The apps are our own (`kit/ui.js`). `chrome()` draws an app's frame: the paper ground with a slight gradient, a slim top row with the app's tab at the left (its glyph in white on a tile of its accent, a short greeked bar for its name) and two round controls and an avatar at the right, optionally a side column of glyphs. Inside: cards with soft shadows and round corners, check boxes that tick, ring gauges, bars, greeked lines (`greek()`) wherever a real app would have text nobody needs to read, photos as flat illustrated landscapes (`scenery()`: a sky, a sun, hills in layers, a lake or a field), maps of our own (`mapArt()`), round avatars (a head and shoulders in a lighter tone of a soft colour). The glyphs are our own, drawn from circles, bars and strokes: note, photo, chat, pin, chart, check, coin, clock, mail, box, plan, spark, heart, plus, dots. A flat app may be dark too (`dark: true`), one in a scene at most.

## People, places and things

There are no people at the desk and no hands; people appear only as avatars in the apps. The things on the desk are the morning's: `props()` (`kit/set.js`) places a mug of coffee with its steam, a plant in a terracotta pot, a closed notebook with an elastic band, a pencil, and two sticky notes with pencil doodles (a sketch and a list of ticks), from a place for each per format. Every scene sets at least the mug, the plant and the notes; they frame the devices, overlap the frame's edges and stand in its shadows. A place is a map in an app: our own streets, a river and parks, a pin token dropped on the place with two rings spreading from it, a route of dots drawn in from the edge, a card with the place's name and a scale bar. No real brand, app, system, device, map service or company appears anywhere; the data is invented or general.

## Tokens

A token (`token()`) is a small rounded tile 3.8 to 4.6 cm wide with a white ceramic edge and a face from the atlas (`tokenFace()`): a photo, a glyph on an accent, or a number. `flight()` (`kit/shot.js`) flies it: it rises out of the first screen's glass over a fifth of a second, flies for about a second along an arc 5 to 13 cm above the higher end, its orientation turning from the first screen's face to the second's, and lands on the second screen and sinks into its glass in a third of a second (`stay` keeps it lying there, `landY` stacks it on others). Some tokens, every second one at most, turn one somersault on the way (`flip`). Where it lands, the app takes it in on that moment: a slot fills with a little overshoot, a ring spreads round it, a tick is drawn, the dial's ring moves on. Tokens follow one another at 0.4 s or more; never more than three are in the air at once.

## Type

- Geist for every word, from the tool's own font library: 700 for titles, headings and values, 600 for kickers, labels and the words in the apps' rows, 500 for sentences under a heading, subtitles, captions and notes.
- Sizes in `s`, one hundredth of the screen's shorter side: a title 14 in 16:9, 16 in 1:1 and 19 in 9:16; a statement 10.5 to 12.5; closing words 12.5 to 15; a station's name 9 to 11; a heading over a list or a chart 6.6 to 9; a place's name 7.6 to 8.4; subtitles and captions 4.2 to 5.6; labels and values 3.8 to 4.6; kickers 3.4 to 4.2 in capitals tracked 0.08 em, in the scene's accent or in `--ink-2` beside a dot of it (the title's kicker stands in a pill of its accent instead). A number on the dial is as large as the dial allows.
- Accent: `*word*` is set in the accent colour (tomato), and once the line is written a marker stroke in saffron at 42 % is laid under it. One accent per text.
- `setText()` fits a text to a width in a given number of lines, shrinking it if it must, and breaks it into lines of like length, so a heading never leaves one word alone.
- Words are written in, word by word: a title at 14 words a second, a statement at 7, a subtitle a little behind its title. A caret in the accent stands after the last word written; once the statement is complete it keeps a slow blink (1.1 s), the only thing in the film that blinks, and it is small.
- Studio edits the words through transparent HTML stand-ins (`.proxy`) laid over the drawn letters; what is seen is always the screen.

## Motion

- The tokens are the motion. They carry the story from app to app: a photo from the album to the note, a tick from the list to the pile, a pin from the list of places to the map, tiles from a wallet to the dial.
- Things on the desk don't move. Devices stand where they stand; nothing slides in, scales up or spins on the desk. The leaves outside sway and the steam rises; that is all the room does.
- The camera glides: slow push-ins, small swings round the screen, a little rise. In the signature it flies with the token from station to station and draws back between them to show the arc.
- Apps respond in their own ways: words are written, boxes tick, bars grow one after another with their values counting at their ends, the number counts up while the ring fills, a route draws itself.
- Exits (`out`): the screens go to sleep. Over 0.9 s they dim to a tenth, the grade darkens by a quarter, the steam thins and the camera eases back by a tenth and rises. The outro puts its screens to sleep one after another at `down` while the sun turns warmer.

## Blocks

| Block | What it does | Main props |
| --- | --- | --- |
| `scenes/title.html` | The pane carries a note app with the title written in; three photos lift out of a slate's grid one after another and fly into the three slots under the title | `kicker`, `title`, `subtitle`, `out` |
| `blocks/statement.html` | One sentence written large into a note on the pane, word by word with a caret, the accent marked when it is done; a slate on its stand beside shows a conversation | `kicker`, `text`, `out` |
| `blocks/number.html` | The dial, tilted up on its brass legs, counts up to the value while its ring fills; four tiles hop over from a slate and land on the ring where the count has got to; the unit and the label under the number | `kicker`, `value`, `unit`, `label`, `out` |
| `blocks/steps.html` | A list on the pane, each step ticked on its beat while the next waits highlighted; each tick hops over to a slate and piles up on its glass | `kicker`, `caption`, `step1`–`step5`, `beat`, `out` |
| `blocks/chart.html` | A chart app on the pane: the bars grow one after another, their values counting at their ends; a slate lies beside | `kicker`, `caption`, `labels`, `values`, `unit`, `decimals`, `out` |
| `blocks/hop.html` | The signature: one photo hops through four apps across the desk (a slate on its stand, the pane, the dark dial, another slate), each numbered and named; where it lands it fills the slot and a ring spreads round it; the camera flies with it and draws back in mid-flight to show the arc | `stop1`–`stop4`, `beat`, `out` |
| `blocks/place.html` | A pin lifts out of a list of places on a slate and drops onto a map on the pane; a route draws in, rings spread, a card names the place | `kicker`, `place`, `caption`, `scale`, `out` |
| `blocks/outro.html` | The whole desk: closing words on the pane beside a slate and the dial; at `down` the screens go to sleep one after another, the camera rises and draws back, the sun warms | `kicker`, `title`, `note`, `down` |

Every block lays itself out for 16:9, 9:16 and 1:1 (its own places for the devices and the props, its own camera), returns actors for its words, and leaves through `out` (the outro through `down`).

## Kit

| File | What it gives a scene |
| --- | --- |
| `kit/desk.js` | `Desk`: `build(key, spec)`, `screen(i, w, h)` and `dirty(i)` for the screens' canvases, `set(name, matrix)` to move a token, `render({ time, grade })`, `project()`; the sun, the wall, the dust, the steam, `scrK` (each screen's brightness) |
| `kit/things.js` | the devices `pane`, `slate`, `dial`; the props `mug`, `pencil`, `notebook`, `sticky`, `plant`; `token`; `deskTop`; materials `MAT` and `tint()` |
| `kit/ui.js` | the apps: `chrome`, `card`, `tick`, `ring`, `glyph`, `avatar`, `scenery`, `mapArt`, `greek`, `tokenFace`; type: `setText`, `drawText`, `line`, `words`, `plain`, `boundsOf`; `parseNumber`, `formatNumber`; colours `C` |
| `kit/shot.js` | `frameOf`, `pick`, `stage`, `place`, `dress`, the camera (`aim`, `fitTo`, `fly`, `eyeOf`), the words in the frame (`onScreen`, `screenBox`, `proxy`, `actorOf`), `exitOf`, and the tokens' `hop` and `flight` |
| `kit/set.js` | `props()` the things round the devices, `doodles()` for the notes, `steamOf()`, `canvasOf()` a screen's canvas, `glide()` the standard shot |
| `kit/gl.js` | WebGL2 helpers and `Post`: depth of field, bloom, grade |
| `kit/m.js` | vectors, matrices, colour (`lin()`), easing, noise |
| `kit/kit.js` | shared helpers and `fontsReady` |
| `kit/theme.css` | tokens, the canvas, the proxies |

A new scene: `const film = stage(canvas)`; in `render`, `const Dk = film(ctx)` and, once per layout, `Dk.build(key, spec)` with the `spec` from `dress(list, { decal: doodles, tokens })`, where `list` holds the devices from `things.js` and `props()`; then each frame paint the screens into `canvasOf(Dk, i, thing).g` and call `Dk.dirty(i)`, fly the tokens with `flight()`, aim with `glide()` or `fly()`, set `Dk.steam = steamOf(...)`, call `Dk.render({ time })`, and place the proxies and actors with `screenBox()`.

## Don't

- Don't show a word that isn't on a screen, and don't float captions over the picture.
- Don't build a device anyone could name: no notch, camera, button, logo, status bar, window buttons, dock or known app icon. Our devices are a pane, slates and a dial.
- Don't use a real app's look, colours or icons; draw our own glyphs and greek the text.
- Don't move the devices or the props. Tokens move; the camera glides.
- Don't light the desk evenly or add a second light; the sun, the window and the room are the light.
- Don't leave the desk bare: the mug, the plant and the notes are always somewhere in the frame.
- Don't let the gobo's bars or leaves lie across the words, or the window's sheen.
- Don't flash a screen or the frame. Screens dim and sleep over 0.6 s or more; nothing lights up at once.

## Pitfalls

- A screen's canvas has its top at the top of the glass (no flip on upload): `onScreen(scr, u, v)` and `screenBox()` take u to the right and v down from the top-left corner.
- `fitTo()` frames only the points it is given; frame the screen with the words and let the other devices fall where they fall, or the shot widens until the whole desk is in it.
- A token's arc is measured above the higher of its two ends; with a slate lying flat and a pane standing, a high `h` takes it out of the top of a 16:9 frame. Keep `h` at 5 to 13 cm and lower the camera's keys in the middle of a flight.
- `flight()` turns the token by the shortest way between the two screens' faces; between a flat slate and a standing pane that is a quarter turn about x, which reads well. A `flip` adds whole somersaults on top.
- The shadow map is a square of 250 cm seen from the sun round the desk's middle (0, 0, −5); things placed more than about a metre from there lose their shadows. Keep the set within it.
- Dust motes are drawn as discs as wide as their blur; with a wide aperture they turn into large smudges in front of a dark screen. Keep the aperture at 14 to 18; `dust.box` (centre and size in cm) moves the cloud and `dust.k` thins it.
- Steam is additive; over a bright window it vanishes and over the dark room it reads well. Place the mug so the steam rises in front of the room or the shaded wall.
- `scrK` is each screen's brightness: set it every frame (the exit dims all of them; the outro puts them to sleep one by one).

## Lineage

Inspired by the Tabletop App Flythrough style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
