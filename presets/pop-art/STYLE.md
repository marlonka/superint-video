# pop-art: art direction

A film painted like a panel from a cheap comic, blown up to the size of a gallery wall. Flat yellow, red and blue inside thick black brush lines; every tint printed as big round Ben-Day dots on a white canvas; explosions, speech balloons, caption boxes and sound words in fat comic capitals. The leads are everyday things, the way pop art blew them up: a light bulb, a coffee cup, a rocket, a telephone, a pair of red lips, a pointing hand. Nothing fades in: shapes are slapped on with a little overshoot, explosions boil at eight drawings a second, numbers jump, and one thing is screen-printed again and again in shifted colours. For consumer culture, design, advertising and the 1960s, for products and everyday inventions, and for any topic that should feel loud, bright and fun.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Build the panel around the object

Choose a `thing` with a distinctive outline. Enlarge it until one internal detail reads, such as the coil in `thing(S, 'bulb', x, y, radius, { t: time })`. Give the object its own white `S.burst`, then put the type on red with a black extrusion. Keep the burst seed fixed through the impact. A small rotation around the object carries more force when the type stays put.

## The frame test

Pause any frame. It must pass for a painting of a comic panel: every shape a flat colour with a heavy black line round it, every tint a field of dots you can count, no gradients, no soft shadows, no glow. It reads from across a room: one big shape, one short line of capitals, one idea you can name in three words: the big number, four steps, the city. A frame fails if the dots are fine enough to read as grey (that is `halftone-dossier`), if two inks overlap translucently or the colours drift out of register over the whole frame (`risograph`), if it is a landscape built from stacked layers of flat tone without black lines (`silkscreen-poster`), if any line is thin and hesitant, or if it copies a real comic, artist, product, logo or character.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#fbf8ef` | The canvas: grounds, gutters between panels |
| `--ink` | `#121014` | Every line, the solid block behind lettering, black areas, shadow dots |
| `--yellow` | `#ffd51e` | Explosions, caption boxes, rays, light |
| `--red` | `#e5262d` | The marked word, the highlighted bar, lips, inner explosions |
| `--blue` | `#1d5fd0` | Grounds, bars, numbers' explosions, skies at their deepest |
| `--sky` | `#76c7f2` | Dot tints on white and blue, light skies |
| `--pink` | `#ff9ab8` | Skin as dots on white, dot tints on red |
| `--green` | `#25b45c` | Only in repeats |
| `--orange` | `#ff7b1c` | Only in repeats, and as dots on red |
| `--violet` | `#7b45c9` | Only in repeats |
| `--teal` | `#14b3b0` | Only in repeats |

A frame is built from the primaries (yellow, red, blue), black and white, with sky and pink as dot tints. The shifted colours belong to the repeat, where one picture is printed in many palettes (`SETS`); elsewhere they appear only as dots on their neighbour (orange on red). Things have their own colours when they appear once (`NATURAL` in `kit/things.js`). Tints exist only as dots of one ink on another.

## The medium, and how the kit makes it

- **The sheet.** One 2D canvas per scene (`sheet()` in `kit/pop.js`), drawn in world units with y down and the origin at the centre; the camera `{x, y, z}` puts a world point at the frame's centre. `S.fw` and `S.fh` are the frame's size in world units (1920 × 1080, 1080 × 1920 or 1080 × 1080), `S.F` tells the format (`wide`, `tall`, `square`); each format gets its own composition, not a crop.
- **Flats, then line.** Colour goes down first and the black line last, the way a painter inks over flat colour: `S.shape(path, colour, {w, dots})` does both, `S.fill()` and `S.ink()` do one each. Lines are 7–14 world units for shapes and up to 18 round lettering; they have round joins and never go thinner than 5.
- **Dots.** `S.dots(path, {color, step, r})` prints Ben-Day dots in a staggered grid: `step` 20–30 units between dots, `r` the dot's size as a fraction of the step (0.2–0.45). `S.dotRamp(box, {from, to, r0, r1})` grows them along a direction for skies and grounds. Dots are always big enough to see one by one.
- **Comic furniture.** `S.burst()` an explosion, `S.balloon()` a speech, shout or thought balloon with its tail, `S.box()` a caption box with a hard black shadow, `S.rays()` a ground of stripes from one point, `S.speed()` action lines rushing in. `S.write(T, {outline, extrude})` letters set text with a black outline and a solid block behind it.
- **Separations.** `S.colours` and `S.key` are views of the sheet that draw only the flat colours or only the black; pass one to `thing()` to print a picture the way a screen print is pulled, colours slightly out of register under a sharp black key.
- **The canvas.** `S.end()` lays a faint weave over the frame and fades to the canvas at the exit.
- **Built once.** Text layouts are built once with `cached()` or `once()` and drawn every frame; nothing is carried from frame to frame, so a frame rendered alone is the same as one rendered in order.
- **Words.** The letters are drawn into the canvas, so every text prop also stands in HTML at the same place in transparent ink (`proxy()`), for Studio to find.

## Shapes, line and light

- Shapes are bold and simple, with rounded joins: circles, fat stars, jagged explosions, ovals, slabs. One shape fills the frame; two or three smaller ones support it.
- Shading is a patch of black dots on the side away from the light (`shade` in `thing()`), highlights are white strokes on the side towards it. There is no other light.
- Panels have heavy black frames with white gutters between them; caption boxes overlap panel corners, stickers overlap explosions, as if pasted on.
- A slight tilt (1–3°) on boxes and stickers keeps a frame alive; panels and text blocks stay straight.
- Keep 5 % clear at every edge except where a panel or a ground runs off the frame.

## People, places and things

- **People** appear in close-up, the way pop art crops them: a pair of lips that talk, an eye with lashes and a brow, a hand pointing. Skin is white with pink dots. No full figures, no faces with likenesses, no characters from comics, films or brands.
- **Things** are drawn by `thing()` in `kit/things.js`: bulb, rocket, phone, heart, star, bolt, eye, hand, cup, car, house, globe, lips, icecream (`THINGS`). Each fills a box of radius r, takes a palette, and has its flat colours, black line, dot shade and white shine. A new thing follows the same recipe.
- **Places** are one big comic panel (`place.html`): a sky of dots that deepen upwards, a sun with rays, fat clouds, flat blocks of buildings with rows of windows, a black street with a car racing through.
- **Sound words** (`WOW!`, `ZACK!`, `PENG!`) sit in a small explosion and only ever mark a moment that lands: a number arriving, a reveal. One per scene at most.

## Type

- Bangers (bundled, OFL, 400), a slanted comic display face: titles, numbers, sound words, captions, place names, the numbers of steps. Always in capitals, always with a black outline; big lettering also gets a solid black or red block behind it.
- Comic Neue (bundled, OFL; the kit uses 700) for everything that is read: balloons, caption boxes, labels, units, sources. Set in capitals, the way comics are lettered.
- Each kind of text has its own treatment:
  - **Title**: Bangers in yellow with a black outline and a black block, the marked word in white, on an explosion.
  - **Statement**: Comic Neue capitals in black in a white balloon, the marked word in red.
  - **Number**: Bangers in yellow with a black outline and a red block, on an explosion.
  - **Captions and labels**: Comic Neue capitals in black in yellow or white caption boxes.
- `*word*` marks one word: white in a title, red everywhere else.
- Sizes in world units (about pixels at 1080p): titles 170–230, numbers 260–330, captions 80–120, balloons 70–88, caption boxes 34–56, labels 26–40. Nothing below 26.
- Words never sit straight on dots or rays: they go in a balloon, a box, or on an explosion with an outline.

## Motion

- Things are slapped on: they pop in with a small overshoot (`pop()`), boxes and stickers land a beat after the shape they belong to.
- Drawn things move in steps, like animation on twos: explosions and action lines boil at 8 drawings a second (switch between two or three seeds), counting and growing bars at 12 (`stepped()`), smoke and suns turn in steps.
- Balloons are lettered in word by word, about ten words a second, while the speaker talks.
- The repeat moves in hard switches: prints land one after another, then the colours shift on the beat as a wave through the grid. No cross-fades anywhere.
- The camera pushes in slowly (at most 4 % over a scene); it never shakes or turns.
- `out` snaps the main shape shut and fades to the white canvas in 0.3 s.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames. Jitter is seeded.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening as a splash panel: action lines rushing in over a blue ground of dots, a red and yellow explosion boiling, the title in comic capitals with a black block behind it, the kicker in a yellow caption box, a thing slapped on in the corner | `title`, `kicker`, `thing`, `out` |
| `blocks/statement.html` | One sentence in a big speech balloon, lettered in word by word, its tail running to the speaker (lips that talk, a phone, a bulb …); the source in a caption box; a ground of sky-blue dots | `text`, `source`, `speaker`, `out` |
| `blocks/number.html` | One number as a sound word: yellow capitals with a red block on a blue explosion over turning rays, counting up in jumps; the unit and its meaning in caption boxes; a sticker shouts when it lands | `value`, `decimals`, `unit`, `label`, `sound`, `out` |
| `blocks/steps.html` | Four steps as a comic strip: four panels slapped down one after another, each on its own primary with dots, its thing big, its number in a little explosion, its words in a caption box (a row in 16:9, a block of four in 9:16 and 1:1) | `caption`, `step1`–`step4`, `sign1`–`sign4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Fat black-lined bars printed with dots, shooting up in jumps on a yellow ground of dots; figures on white tags, the marked bar red with its figure in an explosion and, in 16:9, a hand pointing at it | `caption`, `unit`, `values`, `labels`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A place as one big comic panel: a sky of dots, a sun with rays, fat clouds, flat blocks of buildings with rows of windows, a car racing along a black street; the name in a yellow caption box, a line about it in a white one | `name`, `detail`, `out` |
| `blocks/repeat.html` | Signature: one thing screen-printed again and again in a grid (4 × 2, 2 × 4 or 3 × 3), each print in its own shifted colours: the ground drops, the colours land out of register, the black key slaps on top; then the colours shift on the beat in a wave through the grid. For mass production, copies, variety, fame | `subject`, `caption`, `beat`, `out` |
| `blocks/outro.html` | The last panel: red and yellow rays turning, a white explosion with the closing words, a caption box under it; at the exit the explosion snaps shut and the page goes white | `line`, `sub`, `out` |

`thing`, `speaker`, `subject` and `sign1`–`sign4` take thing names (`bulb`, `cup`, `lips` …). `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.4 s before the clip ends. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with the one big shape and where its words go, before any code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/pop.js` | The medium: `sheet` (`begin`, `fill`, `ink`, `shape`, `dots`, `dotRamp`, `rays`, `speed`, `burst`, `balloon`, `box`, `write`, `clip`, `group`, `colours`, `key`, `end`), `POP`, `SETS`, `mix`, `poly`, `curve`, `circle`, `ellipse`, `rectPath`, `roundRect`, `starPts`, `jagPts`, `place`, `E`, `ramp`, `leave`, `pop`, `stepped`, `hash`; text `setText`, `centre`, `drawText`, `words`, `proxy` |
| `kit/things.js` | The objects: `thing`, `THINGS`, `NATURAL`, `cached` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup`, `count`, `ease`, `interpolate` |
| `kit/theme.css` | The inks as tokens, Bangers and Comic Neue, `.pop`, the transparent word proxies `.words` |

A new scene: in `once()`, `const S = sheet(canvas, {width, height, seed})` and pick the layout for `S.F`. Every frame: `S.begin(camera)`; lay the ground (fill, dots, rays); build text layouts with `cached()`; draw back to front: ground, action lines, the big shape, things, boxes and balloons, then `S.write()` the words; call `S.end(time, {fade})` once. Mirror each text prop with `proxy()` and return the main pieces as `{ actors: [...] }`.

## Don't

- No gradients, glows, soft shadows, blur or transparency: a tint is dots, a shadow is a hard black offset.
- No thin lines, no hairlines, no lines in any colour but black (and white for shine).
- No fine halftone, newsprint, stamps or red string: that is `halftone-dossier`. No overprinting inks or grainy plates: that is `risograph`.
- No copies of real comics, paintings, soup cans, film stars, logos, brands, mascots or characters; no third-party products by name.
- No more than one sound word in a scene, and never as decoration.
- No text straight on dots or rays; no letters below 26 units.
- No cross-fades, no smooth drifting of drawn things: they pop, step and snap.

## Pitfalls

- A balloon cut to the longest sentence made a short one look lost. Balloons are sized from the set text.
- At 1280 px the dot fields cost a JPEG most of its budget. Stills for the card are softened a little before they are saved; the frames themselves keep sharp dots.
- The light bulb on the title came out red, because the repeat's first palette was every thing's default. A thing printed once takes its own colours (`NATURAL`); palettes are for repeats.
- The four captions of the strip came out in four sizes. They share the size the longest one allows.
- In 9:16 the number sat at the top and left the rays empty below. The number is centred and the boxes follow it.

## Lineage

Inspired by the Pop Art style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code of it is used.
