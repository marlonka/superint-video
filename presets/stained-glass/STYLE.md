# stained-glass: art direction

A story told in a church window, seen from inside the dark hall. Pieces of pot-metal glass in cobalt, ruby, gold, green and a greenish white, cut to shape and held in black lead, painted with brown grisaille for faces, folds and leaves; round medallions with a traveller, a ship, a town; a border of pearls. The only light in the hall is the light that comes through: it moves with the hour, crosses the window as a band of sun, throws the window's colours onto the floor and the stone, and shows as shafts with dust in them. Titles are scraped out of a dark band in the glass, sentences are painted on a scroll a figure holds up, small lines are cut and gilded in slate. For explainers that tell a story or keep a memory: legends and local history, heritage and craft, the seasons and holidays, how something old was made.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph taken inside a stone hall in front of a leaded window: every coloured area is a piece of glass with a black came around it, the glass glows because there is daylight behind it, paint on the glass holds the light back, and the stone round the window is dark except where the window's colours fall on it. The brightest thing in the frame is always glass. Every frame tells one thing you can name in three words: a ship at sea, the town asleep, the sun at noon. A frame fails if it looks lit from the front (gold that shines, glass with a reflection on it), like a lamp of layered paper, like glowing tubes, like a flat vector picture with black outlines, like a copy of a real window, or if its smallest letters cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--cobalt` | `#2448b8` | The blue of the ground: mosaics and medallion fields, the middle of the sky, robes |
| `--deep` | `#18297a` | Night glass: the top of the sky, the ground behind sun and stars, the window after dark |
| `--ruby` | `#b5121e` | Borders and medallion rings, a diapered ground behind a figure, the marked bar of a chart, mantles, the marked word on a scroll |
| `--gold` | `#eaa526` | Yellow stain: the marked word of an inscription, suns, flames, crowns, pearls, cuffs |
| `--leaf` | `#2f8b45` | Meadows, leaves, robes |
| `--olive` | `#7d8a2a` | Far hills, the second green of a tree |
| `--murrey` | `#7c2c6c` | Mantles, the purple of a border |
| `--white` | `#dbe3cf` | Greenish white glass: letters, scrolls, quarries, clouds, sails, sheep, towers |
| `--flesh` | `#e3b597` | Faces and hands |
| `--sky` | `#8db3e2` | The pale sky over the hills, water |
| `--amber` | `#dc7a2a` | Evening glass, flames, roofs |
| `--umber` | `#8a5a2e` | Hair and wood: hulls, mill posts, trunks |
| `--lead` | `#16171a` | Lead came, iron bars, solder |
| `--paint` | `#2a190c` | Grisaille: trace lines, washes, the matt of an inscription band |
| `--stone` | `#a1957f` | The wall, tracery, columns, sills |
| `--hall` | `#0c0a09` | The dark of the hall |

A window has one ground (cobalt or ruby) and a border in the other; inside it, at most four more glass colours. White glass is where the eye goes, so keep it for letters, faces and the thing the story is about. Stone and lead have no colour of their own beyond the tokens: they take the colours of the glass that lights them. Tints exist only as `mix()` of two tokens.

## The medium, and how the kit makes it

- **The hall.** One WebGL2 canvas per scene (`hall()` in `kit/glass.js`), drawn in world units with y down; the camera `{x, y, z}` puts a world point at the frame's centre at `z` pixels per unit. In every block one unit is about one pixel at 1080p. `H.F` tells the format (`wide`, `tall`, `square`); each format gets its own composition.
- **Three layers, one light.** A scene draws the glass (each piece's colour against full daylight, with its paint) into `H.G`, stone, lead and carved letters into `H.S`, and the daylight behind the glass into `H.L`. `H.end()` turns them into the picture: glass = colour × backlight × the sheet's own streaks and seeds, milky where no light is behind it; stone lit by the room and by the coloured spill of the lit glass; bright glass that eats into its lead; bloom; a tone map that keeps cobalt and ruby deep.
- **The hour.** `H.begin(camera, hour)` sets the light for an hour of the day: blue-white morning, white noon, gold evening, deep blue night, and the sun's height and side. Every scene runs its hour on a little while it plays. `H.band()` is the band of sun crossing the window, `H.glow()` light behind one piece, `H.all()` the sky behind every pane, `H.lamp()` a candle behind the glass, `H.pool()` a pool of light on the stone.
- **The floor.** With `floor: {y, depth, top, eye}` in `H.end()`, the window is thrown onto the floor as a soft coloured patch, long when the sun is low and short at noon; `shafts` draws the beams between window and floor and `dust` the motes that turn in them. Lower `eye` towards the floor to see more of it.
- **Glass.** `H.piece(path, colour)` cuts a piece, varies its colour a little by its `id` as real sheets vary, paints it (`paint` callback) and leads it. Grisaille is `H.trace()` (a tapered brush stroke), `H.wash()`, `H.shade()` (a graded wash) and `H.scrape()` (light scraped back out of the paint). `H.lead()`, `H.leadLine()`, `H.bar()` and `H.solder()` are the came and the iron.
- **Built once.** Geometry and text layouts are built once with `cached()` or `once()` and drawn every frame; nothing is carried from frame to frame, so a frame rendered alone is the same as one rendered in order.
- **Words.** The letters are drawn into the layers, so every text prop also stands in HTML at the same place in transparent ink (`proxy()`), for Studio to find.

## Shapes, line and light

- Everything coloured is a piece of glass, and every piece has lead round it: 4 units for small quarries, 6 for the picture, 10–14 for the border fillets and the iron bars that cross the window every 230–260 units. A big field is never one sheet: cut skies into bands, meadows into pieces (`hills({cuts})`), grounds into diaper squares or a mosaic.
- Lines inside a piece are paint, not lead: eyes, folds, veins, waves, tufts of grass. Paint is brown-black and tapered, and it is the only way to shade (`H.shade`).
- Light comes only from behind the glass and only where the scene puts it. Glass with no light behind it goes dark and milky. The stone round the window is lit only by the window's spill, the pools and the candles; the hall beyond is near black.
- The window holds the frame: it fills half of it or more and runs off the top in most frames; the floor and the stone below give the light somewhere to fall.

## People, places and things

- **People** are cut the way a glazier cuts them (`person()`): a head of flesh glass with the face painted in a few strokes, hair or a hood, a robe and a mantle each its own colour with painted folds and a pearled hem, sleeves with gold cuffs, hands with fingers. Poses are few and held: stand, walk, speak, point, raise, carry, hold, offer. A figure holds a staff, a scroll or a lamp. One or two figures to a panel.
- **Places** are told in bands, the way a window builds a landscape: sky in banded blue, a sun with rays, short clouds, far hills in olive with a walled town of white towers and red roofs, a river in pale and dark blue with a ship on it, a near meadow with a mill, a tree with fruit, sheep and a traveller (`place.html`).
- **Things** are emblems a child could name (`emblem()`): sun, moon, star, tree, sprout, sheaf, house, tower, ship, wheel, key, book, bell, lamp, hourglass, fish, bird, bee, heart, drop, flame, hill. They sit in medallions, in the petals of a rose window, in the lancets of a row.
- **Windows** are lancets with pointed heads (`lancet()`), rose windows with tracery (`roseWindow()`, `roseTracery()`), medallions on a mosaic, quarries of white glass with painted vine, borders with pearls (`border()`), set in a splayed stone reveal (`opening()`) with columns and a sill.

## Type

- Cinzel (bundled, OFL, weights 400–900), Roman inscriptional capitals; its lower case is small capitals, so sentences keep German capitals as taller letters.
- Letters live in the hall in four ways, and each kind of text has its own:
  - **Inscription** (`inscription()`): white letters scraped out of a near-black matt band in the glass, with points between the words and rosettes at the ends. Titles and closing lines.
  - **Banderole** (`banderole()`): dark painted letters on a scroll of white glass that a figure holds, rolled at both ends. Statements and place names.
  - **Tablet** (`tablet()`): gilt letters cut in a slate set into the wall under the window. Kickers, sources, captions, labels, detail lines: anything small.
  - **Glass letters** (`glassLetters()`): figures cut from gold glass and leaded. The number.
- `*word*` marks one word: yellow stain in an inscription, ruby on a scroll, brighter gilt on slate.
- Sizes in world units (about pixels at 1080p): titles 66–104, the number about 140, scrolls 44–70, captions and labels 40–50, kickers, sources and small lines 34–46. Nothing below 30.
- Text never lies straight on the picture: it has its band, scroll or slate. Keep 5 % of the frame clear at every edge.

## Motion

- The light is what moves. The hour runs on through every scene, the band of sun crosses the window, the patch walks across the floor, the shafts turn, the dust drifts. Light moves smoothly.
- What a glazier cut moves in steps, like a lantern slide changed by hand: figures change pose two or three times a second, waves, ships and leaves at 6–8 steps a second (`stepped(time, 8)`), a counted number at 12. Nothing glides across the lead.
- Things appear by light, not by moving: a pane lights up from dark, the letters of an inscription are scraped free one after another, a slate's letters are gilded left to right, the petals of a rose light in turn, a lancet fills course by course.
- The camera pushes in slowly (at most 6 % over a scene) and may drift along a landscape; it never shakes, turns or cuts within a scene.
- `out` dims the light and fades the hall to black, as if the sun went in.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames. Textures and variations are seeded.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a great window with four story medallions on a mosaic, the band of sun crossing it, the title scraped out of the band at its foot, the kicker gilded in slate, the colours on the floor | `title`, `kicker`, `hour`, `out` |
| `blocks/statement.html` | One sentence on a scroll held up by a figure on a ruby diaper, a tree beside him; the source in slate | `text`, `source`, `hour`, `out` |
| `blocks/number.html` | One number in gold glass at the heart of a rose window whose petals light in turn as it counts; the unit on a band, the meaning in slate | `value`, `decimals`, `unit`, `label`, `hour`, `out` |
| `blocks/steps.html` | Four steps as four lancets lit one after the other, each with its emblem and its words (a row in 16:9, a column in 9:16, a grid in 1:1) | `caption`, `step1`–`step4`, `sign1`–`sign4`, `stepSeconds`, `hour`, `out` |
| `blocks/chart.html` | A bar chart of lancets filled with coloured glass course by course up to their value, the marked one in ruby | `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `hour`, `out` |
| `blocks/place.html` | A place, fully told in one window: sky, sun, clouds and birds, the town on its hill, the river with a ship, the mill, sheep and a traveller; the name on a scroll | `name`, `detail`, `hour`, `out` |
| `blocks/hours.html` | Signature: a day in a few seconds. The sun crosses three lancets, the light goes from morning blue to evening gold, the patch walks the floor, and the name of each hour is cut in slate as it comes | `caption`, `hours`, `from`, `to`, `seconds`, `out` |
| `blocks/outro.html` | The end: the window at dusk going to night with the town asleep and a bell, the closing line in its band, candles lit on the sill | `line`, `sub`, `hour`, `out` |

`hour` (0–24) sets the light a scene starts in; give neighbouring scenes hours that move forward through the film. `sign1`–`sign4` take emblem names (`sun`, `ship`, `wheel` …). `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with the window's shape, the one thing it tells, and where the words go, before any code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/glass.js` | The hall and the light: `hall` (layers, camera, `piece`, `lead`, `trace`, `wash`, `shade`, `scrape`, `glow`, `band`, `all`, `lamp`, `pool`, `end`), `hourLight`, `GLASS`, `ROOM`, `mix`, `vary`, `smooth`, `poly`, `circle`, `ring`, `place`, `E`, `ramp`, `leave`, `stepped`, `hash`; text `setText`, `drawText`, `words`, `proxy` |
| `kit/motifs.js` | `cached`, windows (`lancet`, `roseWindow`, `roseTracery`, `border`, `mosaic`, `quarries`, `diaper`, `medallion`, `bars`), stone (`wall`, `opening`, `column`, `sill`, `tablet`, `carve`), `person`, the world (`hills`, `water`, `tree`, `town`, `building`, `ship`, `mill`, `sun`, `moon`, `star`, `cloud`, `bird`, `sheep`), `emblem`, letters (`inscription`, `banderole`, `glassLetters`) |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup`, `count`, `ease`, `interpolate` |
| `kit/theme.css` | The glass and the room as tokens, Cinzel, `.hall`, the transparent word proxies `.words` |

A new scene: in `once()`, `const H = hall(canvas, {width, height, seed})` and pick the camera for `H.F`. Every frame: `H.begin(camera, hour + time * 0.1)`; build the window's geometry and text layouts with `cached()`; draw back to front: the wall and the opening, the border, the ground, the picture inside `H.clip(window path)`, bars, then the words (inscription, banderole, tablet). Light it with `H.band()`, `H.glow()`, `H.pool()`, and call `H.end(time, {...})` once. Mirror each text prop with `proxy()` and return the main pieces as `{ actors: [...] }`.

## Don't

- No light from the front: no shine or reflection on glass, no glinting gold, no lit stone that the window does not explain. That is the illuminated page's look, not this one.
- No glass without lead, no lead drawn as an outline round a flat picture, no gradients inside a piece but paint.
- No copy of a real window, of its figures or of its story; no saints, haloes or crosses unless the brief asks for them; no coats of arms, logos or characters.
- No neon, no glowing outlines, no layered paper: light comes through cut glass and falls on stone.
- No figure that moves smoothly at the full frame rate; no camera shake or turn.
- No text straight on the picture, no text in a colour outside the tokens, no line below 30 units.

## Pitfalls

- A scroll's dark letters went pale: the bloom of the bright glass round it washed them out. Scroll ink is near-black, the statement's bloom is low, and nothing glows behind a scroll.
- The title band glowed brown and the letters vanished in it: the matt let light through. It is near-opaque now, and the letters are scraped out of it.
- The floor showed the title, mirrored and sharp. The patch is taken from a blurred copy of the light.
- Shafts crossed the title. They are held back where they pass in front of glass.
- A kicker gilded straight into the lit stone could not be read. Every small line goes on a slate.
- A medallion with a negative radius in one format sent the frame into an endless loop. Compute sizes per format and keep them positive; `resample()` refuses a step of zero or less.
- A comma after a marked word stood apart from it. `words()` hangs punctuation on the word before.
- With the eye at the frame's centre the floor was a thin dark strip. Set `floor.eye` near the foot of the wall.
- A tail of ribbon on the scroll read as a sock. A scroll is rolled at both ends and nothing more.
- A meadow in one sheet looked like plastic. Cut big fields into pieces.
- Captions sat on the frame's top edge in 16:9. Keep 5 % clear.

## Lineage

Inspired by the Stained Glass style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/glass.js` adapt its MIT code.
