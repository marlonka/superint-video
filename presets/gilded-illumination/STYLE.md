# gilded-illumination: art direction

A film told as the pages of an illuminated book lying open on a walnut desk. Cream vellum with the ruling still faintly visible, brown-black iron-gall ink in a tall blackletter hand, rubrics in red, painted initials in blue with red penwork, miniatures in tempera (azure, vermilion, rose, verdigris) on chequered, diapered or burnished gold grounds, and vine borders whose sprays end in gold ivy leaves. The gold is real leaf on raised gesso: it lies dark where it mirrors the dim room and flares where it faces the light, and one light moves through every scene, daylight from a window or a candle on the desk, so the gold glints leaf by leaf as the light passes. Sentences are written while we watch, a quill ahead of the ink; a whole initial is drawn, raised, gilded, burnished and painted in seconds. For explainers about the past and about craft: how books, maps and old trades were made, history and legends, the story of a word, a place or an idea.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a real manuscript on a desk: vellum with a grain and a gentle cockle, pages that curve down into the spine, ink that sits in the skin, paint that is flat and opaque with fine white highlights, and gold that is either near black or blazing, never flat yellow. The light in the room explains every highlight: each glint on the gold faces the light, raised gesso throws a small shadow away from it, the page is brighter near the light and falls off towards the desk. Every frame tells one thing you can name in three words: the title page, the gold laid, four steps of work. A frame fails if the gold reads as a yellow fill or a metallic gradient, if the page is lit evenly like a scan, if light comes through anything (that is the window, not the book), if it looks like a fantasy game or a parchment texture behind modern type, or if its smallest letters cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--vellum` | `#eedfbf` | The page: every frame is mostly vellum |
| `--ink` | `#26170d` | Iron-gall ink: all running text, outlines of paint, penwork, the underdrawing |
| `--red` | `#b5321b` | The rubricator's red: rubrics, the marked word, numerals, sources, flourishing round blue initials |
| `--blue` | `#2a4c9c` | Painted (lombard) initials, the line-filler bars |
| `--gold` | `#b8913f` | Gold leaf as drawn into the albedo; how gold looks comes from the light, never from this colour |
| `--azure` | `#2c53a6` | The first ground colour: chequers, panels behind initials, robes, rivers |
| `--deep` | `#1b2c66` | Night skies, the dark of a chequer, deep robes |
| `--vermilion` | `#c0391d` | Robes, roofs, flags, the warm half of a chequer |
| `--lake` | `#8c2232` | Deep red: mantles, the second red of a diaper |
| `--rose` | `#c66d7c` | The second ground colour: panel frames, chequers, roundel bands |
| `--verdigris` | `#3b7c55` | Meadows, leaves, acanthus corners, mantles |
| `--olive` | `#7b7a36` | Far hills, the second green of a tree |
| `--ochre` | `#c8953d` | Shell gold and earth: paths, thatch, straw |
| `--flesh` | `#ebc7a8` | Faces and hands |
| `--white` | `#f5efe0` | Lead white: highlights, penwork on blue, scrolls, towers, sheep, sails |
| `--umber` | `#7a4f31` | Wood, hair, trunks, hulls, the desk's warmth on the page edge |
| `--purple` | `#6d3a6b` | Mantles, a third ground |
| `--sky` | `#90afd6` | Pale water, the sky over the hills, glass and drops |
| `--orange` | `#d2732f` | Flames, lamps, evening |
| `--desk` | `#2a1a10` | The walnut desk round the book |

A page has one ground pair (azure with rose, or azure with vermilion) and gold; a miniature adds at most four more pigments. Red and blue are the scribe's colours and belong to letters; keep them off big areas of a miniature so the words stay the loudest red on the page. Tints exist only as `mix()` of two tokens.

## The medium, and how the kit makes it

- **The page.** One WebGL2 canvas per scene (`page()` in `kit/page.js`), drawn in world units with y down; the camera `{x, y, z}` puts a world point at the frame's centre at `z` pixels per unit. `book()` lays the desk and one page (9:16, 1:1) or an open spread (16:9) with its text blocks in medieval proportions. `P.F` tells the format (`wide`, `tall`, `square`); each format gets its own composition, not a crop.
- **Two layers, one light.** A scene paints colour into `P.A` (how everything looks in plain light) and material into `P.M`: red is gold leaf, green is height (raised gesso highest, gold letters, then paint, then ink), blue is burnish. `P.end()` lights them: the height is blurred into a gesso pillow and turned into normals, vellum and paint take the light with soft relief shadows, the skin cockles, the pages curve into the gutter, every leaf of gold sits at its own small tilt and throws its own glint, and the brightest glints bloom.
- **The light.** `P.begin(camera, light)` takes one light `{x, y, h, I, falloff, flicker, amb}` in world units. Daylight sits high and far and slides across the book over the scene; a candle sits low and close, flickers, and can move to where the work is. Move the light, not the gold: a leaf flares when the light comes round to face it.
- **Gold.** `P.piece(path, PIG.gold)` or `P.gold(path, {raise, burnish, punch})` lays leaf on gesso; `raise` is how high the gesso stands, `burnish` how much of a mirror it is (burnished leaf is dark until it catches the light, shell gold is softer and duller), `punch` tools a field of small rosettes into it. `P.write(T, {gold: true})` lays the marked word in raised gold letters.
- **Paint and ink.** `P.piece(path, colour)` lays a flat area of tempera with an ink outline (`lead`, the outline width; 6 is normal), its colour varied a little by its `id`. Modelling is `P.shade()` (a darker tone towards one side), `P.trace()` (a tapered pen stroke), `P.wash()`, `P.scrape()` (lead white laid back on) and `P.dot()`. Text is set once with `setText()` and written every frame with `P.write()`, which returns the pen's place for a quill to follow.
- **Built once.** Geometry and text layouts are built once with `cached()` or `once()` and drawn every frame; nothing is carried from frame to frame, so a frame rendered alone is the same as one rendered in order.
- **Words.** The letters are drawn into the layers, so every text prop also stands in HTML at the same place in transparent ink (`proxy()`), for Studio to find.

## Shapes, line and light

- Everything painted is a flat, opaque area with an ink outline: no gradients inside a shape except the darker tone of `shade()`. Highlights are thin lines and dots of lead white.
- Grounds behind pictures and initials are patterned, never plain: a chequer with small white crosses, a lozenge diaper with dots, or burnished gold with a field of punched rosettes (`ground()`).
- Frames are bands of gold between coloured fillets (`frame()`), with acanthus leaves curling out of the corners (`corner()`). Borders are vines (`vine()`): a thin ink stem with curling sprays, ending in gold ivy leaves, bezants and painted leaves. Bars (`bar()`) run down a margin in two colours with gold.
- Text sits in its block inside the margins, on faint ruling. A paragraph opens with an initial: a gold letter on a painted panel (`initial()`) for the title and the signature, a blue letter with red penwork hanging in the margin (`lombard()`) for a statement or a caption. A short line ends with a line filler (`filler()`).
- The book fills the frame: the page edges and a strip of desk show at the sides or the top, never more than a fifth of the frame. Keep 5 % clear at every edge.

## People, places and things

- **People** are painted the way the miniaturists drew them (`person()` in `kit/world.js`): long figures light on their feet, flesh faces drawn in a few ink strokes with almond eyes looking where the figure acts, hair in curls or a hood, a robe and a mantle each its own colour with long tapering folds, gold cuffs and pearled hems. Poses are few and held: stand, walk, speak, point, raise, carry, hold, offer, work. A figure holds a book, a staff, a scroll or a lamp. One or two figures to a miniature, on a patterned or gold ground, with a strip of meadow under their feet.
- **Places** are told in bands inside a frame (`place.html`): a chequered or gold sky with a gold sun, far hills in olive with a walled town of white towers and red roofs, a river in pale and dark blue with a ship on it, a near meadow with a mill, a tree with fruit, sheep and a traveller with his staff.
- **Things** are emblems a child could name (`emblem()`): sun, moon, star, tree, sprout, sheaf, house, tower, ship, wheel, key, book, bell, lamp, hourglass, fish, bird, bee, heart, drop, flame, hill. They sit in roundels (`roundel()`), quatrefoils (`quatrefoil()`) and on scrolls (`banner()`).
- **The workshop** shows itself: a quill writes (`quill()`), a candle burns on the desk (`candle()`), the underdrawing waits as a dashed outline before a picture is painted.

## Type

- Grenze Gotisch (bundled variable font, OFL; the kit uses 500, 700 and 800), a blackletter that stays readable: running text, captions, labels. Its capitals are ornate, so set words, not capitals, and keep Roman numerals out of it.
- Superint Scriptorium (bundled, OFL, 400; Uncial Antiqua by Astigmatic (Brian J. Bonislawsky), renamed because its licence reserves that name for the unmodified font), a rounded uncial: the letters of initials, lombards and Roman numerals.
- Each kind of text has its own treatment:
  - **Title**: ink at 800, its first letter taken out and made a gold initial on a painted panel; the marked word in raised gold.
  - **Rubric**: red at 700, small, above a title or as a source.
  - **Running text**: ink at 700–800, written left to right with the quill ahead of it; the marked word in red.
  - **Number**: raised gold numerals across a framed panel.
  - **Labels and figures**: ink or red at 700 under a rule or a roundel.
- `*word*` marks one word: gold in a title or a closing line, red everywhere else.
- Sizes in world units (about pixels at 1080p): titles 70–118, the number 230–250, statements 82–96, captions 56–108, step and list words 44–60, rubrics, sources, units and labels 40–56. Nothing below 30.
- Never set text straight on a miniature: it goes on vellum or on a painted scroll.

## Motion

- The light is what moves smoothly: daylight slides across the book through a scene, a candle flickers and moves to the work, and the gold answers it leaf by leaf.
- The scribe's work moves at the scribe's speed: letters are written left to right at a steady pace, the quill rocks on each stroke, the vine grows from its root to its last leaf.
- Painted things change in steps, like pages of a picture book: figures and waves at 6–8 steps a second (`stepped(time, 8)`), a counted number at 12. Nothing painted glides.
- Things appear by being made: the underdrawing, then the paint, then the gold, then the outline and the white. A column is painted from the foot up; a roundel's gold flares as the candle reaches it.
- The camera pushes in slowly (at most 5 % over a scene) and may drift a little; it never shakes, turns or cuts within a scene.
- `out` fades the light down and the room goes dark; in the outro the candle goes out and the gold goes dark last.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames. Textures and variations are seeded.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the book open at its first page, a full-page miniature of a road to a town under a burnished gold sky on the left; on the right the red rubric, the title with its first letter as a great gold initial, a miniature of two figures handing on a book, a vine down the margin. Daylight crosses the spread and every gold leaf flares as it passes | `title`, `kicker`, `out` |
| `blocks/statement.html` | One sentence written onto the page while we watch, the quill ahead of the ink, the marked word in red; a blue initial with red penwork in the margin, a vine with a bird in the other; the source in red | `text`, `source`, `out` |
| `blocks/number.html` | One number in raised gold across a framed chequered panel, counting up while a candle slides along it; the unit on a painted scroll, its meaning written below | `value`, `decimals`, `unit`, `label`, `out` |
| `blocks/steps.html` | Four steps as four painted roundels like the labours of the months, each painted in turn as the candle reaches it, a vine growing between them, Roman numerals in red, the words written beneath (a row in 16:9, a column in 9:16, a grid in 1:1) | `caption`, `step1`–`step4`, `sign1`–`sign4`, `stepSeconds`, `out` |
| `blocks/chart.html` | A table in a book: painted columns standing on a gold rule, blue and rose with white penwork, the marked one in punched gold, painted from the foot up; figures in red, names in ink; in 16:9 the keeper of the books on gold beside it | `caption`, `unit`, `values`, `labels`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A place painted as a framed miniature across the opening: chequered sky, gold sun, the walled town on its hill, the river with a ship, a mill, sheep and a traveller; the name on a scroll in the sky, a detail line in red | `name`, `detail`, `out` |
| `blocks/gilding.html` | Signature: an initial made while we watch. The letter is drawn, raised in gesso and red bole, laid with gold leaf square by square, burnished until it turns to fire under the candle, set on a rose and blue panel and finished with white penwork and an ink outline; the six stages listed beside it, the one at work in red | `letter`, `caption`, `stages`, `stepSeconds`, `out` |
| `blocks/outro.html` | The last page: the closing words with the marked word in gold, the scribe's line in red, a night sky in a gold roundel as a tailpiece, a candle on the desk; at the exit it goes out and the gold goes dark last | `line`, `sub`, `out` |

`sign1`–`sign4` take emblem names (`sun`, `book`, `bird` …). `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. The title's first letter becomes the initial (umlauts are fine); a title that starts with a digit or a mark keeps it in the line and goes without an initial. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with the page: where the miniature goes, where the words go, and what the light does, before any code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/page.js` | The medium: `page` (layers, camera, `desk`, `sheet`, `piece`, `gold`, `lead`, `trace`, `dot`, `wash`, `shade`, `scrape`, `glow`, `flame`, `write`, `clip`, `group`, `end`), `INK`, `ROOM`, `PAINT`, `PIG`, `mix`, `vary`, `smooth`, `poly`, `circle`, `ellipse`, `rectPath`, `ring`, `place`, `E`, `ramp`, `leave`, `stepped`, `hash`; text `setText`, `drawText`, `words`, `proxy` |
| `kit/folio.js` | The book and its decoration: `book`, `ruling`, `vine`, `bar`, `frame`, `corner`, `ground`, `initial`, `lombard`, `filler`, `roundel`, `quatrefoil`, `banner`, `candle`, `quill`, `cached` |
| `kit/world.js` | The miniatures: `person` and `POSES`, `hills`, `water`, `tree`, `building`, `town`, `ship`, `mill`, `sun`, `moon`, `star`, `cloud`, `bird`, `sheep`, `emblem` and `EMBLEMS` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup`, `count`, `ease`, `interpolate` |
| `kit/theme.css` | The inks, pigments and the desk as tokens, Grenze Gotisch and Superint Scriptorium, `.page`, the transparent word proxies `.words` |

A new scene: in `once()`, `const P = page(canvas, {width, height, seed})` and pick the camera for `P.F`. Every frame: `P.begin(camera, light)` with the light where the scene needs it; `book(P, {...})`; build geometry and text layouts with `cached()`; paint back to front: ruling, frames and grounds, the miniature inside `P.clip(path)`, initials, vines, then `P.write()` the words; call `P.end(time, {...})` once. Mirror each text prop with `proxy()` and return the main pieces as `{ actors: [...] }`.

## Don't

- No gold as a yellow fill or a gradient: gold is `PIG.gold` laid with `P.gold()`, and the light makes it shine.
- No light through anything, no glowing outlines, no neon: this is a lit page, not a window or a lightbox.
- No even scanner light: there is always one light, and it moves.
- No copy of a real manuscript, of its figures or of its pages; no saints, haloes, crosses or scripture unless the brief asks for them; no coats of arms, logos or characters.
- No modern type on the page, no text straight on a miniature, no letters below 30 units.
- No figure that moves smoothly at the full frame rate; no camera shake or turn.

## Pitfalls

- The gold read as pale cream: its albedo was too light and the room too bright. Gold is a saturated yellow-brown in the albedo, the ambient light is low, and the broad sheen is narrow, so leaf stays dark until it faces the light.
- A diaper ground tiled wrong and looked like mesh. Rows sit half a step apart and the lozenges are coloured as a checkerboard.
- A frame band filled solid: its inner edge was wound the same way as the outer. Wind the inner rectangle the other way.
- A lombard initial ran into its line. It hangs in the margin left of the block (`right: true`).
- In 9:16 the statement sat in the top third of the page. The camera centres on the text, not on the page.
- In 1:1 the vine from the second roundel to the third ran through a caption. In the grid each row has its own stem.
- In blackletter, III and IV became a fence of minims. Roman numerals are set in Superint Scriptorium.
- A bird drawn for the sky was a white blob in a roundel, and a gold bee vanished on a gold ground. Emblems have their own drawings, and nothing gold sits on gold.
- A caption that opened with a mark lost its first letter instead of the mark. `dropFirst()` takes the first letter, wherever it is.
- In 1:1 the chart's rule and its labels fell below the frame. Square layouts set a floor for the columns.

## Lineage

Inspired by the Gilded Illumination style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/page.js` adapt its MIT code by way of this project's `stained-glass` kit.
