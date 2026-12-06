# paper-lightbox: art direction

A lamp of cut paper. Inside a shallow box stand sheets of white paper one behind the other, each cut into a silhouette (a far ridge, a village, a hill with its tree, a quay wall), and a lamp at the back shines through all of them. Nothing is painted: every value in the picture is the number of sheets the light has to pass, so the far hills glow pale and the front hill stands nearly black, and every colour is the colour of the lamp. Windows, lanterns, the moon and the letters are holes or pockets in the paper where the light comes through bare and blooms. For gentle, warm films: journeys and places, anniversaries and keepsakes, the story of a town, a family or a year.

It is light passing through paper, never paper lit from the front. A pop-up book (`faltwerk`) stands folded card up on a desk under a room light; a stained-glass window lays coloured glass between lead lines; a red papercut is one sheet of red lace on a ground; a shadow-puppet screen moves figures on rods behind a cloth. Here there is no colour of its own in the paper, no outline, no fold and no figure that is moved by hand: the box stays still, its lamp changes, and the camera looks into its depth.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a real paper lightbox in a dark room: four to eight sheets stepping from pale at the back to near black in front, each sheet a single clear value with the cloudy formation of backlit paper in it, a soft shadow along every cut edge on the sheet behind, a faint haze of the lamp's colour between the sheets, and the light itself only where the paper is cut away or thin. The picture reads in silhouette alone. A frame fails if two neighbouring sheets have the same value, if anything has an outline or a drawn line, if a sheet is a flat fill without the pulp's clouds, if light or a window shows through a sheet that should be card, if a hole has a hard white edge with no bloom, if the sky is an empty gradient with nothing cut in front of it, if a letter sits on the picture like a caption instead of being cut through the paper or standing in front of the light as card, or if the smallest word cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--room` | `#0d0a0c` | The dark room round the box: the ground of every scene and the background in `video.json`. |
| `--glow` | per light, `#ffc66f` at dusk | The light of windows, lanterns and lit letters; set from the scene's light by `litColours()`. |
| `--glow-core` | the glow mixed 72 % to white | The bare heart of a lit letter, almost white. |
| `--glow-soft` | the glow at 55 % | The wide halo round lit letters. |
| `--card` | `#3b2419` | Letters of thick card that stand in front of the light (`.card`), multiplied over the picture. |
| `--card-night` | `#1f2233` | The same card under a night light (`.card.night`). |

The picture's colours are not tokens but lights: each scene names one of seven sets in `LIGHTS` (`kit/lightbox.js`), and every sheet, haze and glow follows from it.

| Light | Sky, top to horizon | Glow | Use it for |
| --- | --- | --- | --- |
| `dusk` | `#272050` → `#b45c7c` → `#ffcf8a` | `#ffc66f` | Openings, arrivals, the default |
| `night` | `#0b1433` → `#2f4f93` → `#9cb8e6` | `#ffbd63` | Towns at night, numbers in lit windows, endings |
| `dawn` | `#7d9fc9` → `#efc7a8` → `#ffeccc` | `#ffd27e` | Departures, statements in card letters |
| `amber` | `#5a2410` → `#de7a34` → `#ffe2a6` | `#ffd892` | Warm interiors, the steps card |
| `teal` | `#0d3540` → `#3f8f8c` → `#eee3b4` | `#ffc56c` | The sea, harbours, cool evenings |
| `snow` | `#22325a` → `#8ea8cc` → `#f4f2ee` | `#ffbf6a` | Winter, mountains |
| `rose` | `#3a1f3f` → `#d77a8e` → `#ffd6b4` | `#ffc979` | Anniversaries, festive evenings |

The paper itself is white and passes red more than blue, so deep stacks turn warm under any light. One light per scene; a film may walk through several, for instance from `dawn` to `dusk` to `night`, as long as neighbouring scenes are a step apart and not a jump.

## The medium, and how the kit makes it

- **The box.** One Canvas2D per scene (`lightbox()` in `kit/lightbox.js`). `B.begin(time, {light, power, cam, spot})` lays the lamp's panel: the light's sky as a gradient fixed to the back of the box, a glow round the sun or moon at `spot`, a falloff towards the walls. `power` is the lamp's switch, 0 to 1.
- **The sheets.** `B.layer({z, sheets, ...}, c => ...)` cuts one sheet and lays it, back to front. `z` is its depth (0 the front, 1 the back panel); `sheets` its thickness in sheets of paper. The sheet multiplies everything behind it by its transmission, raised to the power of `sheets`, through a tile of backlit pulp at a seeded offset, so each sheet carries its own clouds and fibres and they travel with it. Round its edges it throws a soft shadow onto the sheets behind; in front of it hangs a thin haze of the light's colour, more for far sheets; the room's light lifts its face a little, so even the darkest sheet reads as paper. `sheets: 24` with `ambient: 3` is opaque card.
- **Cutting.** Inside a layer the scene adds paper to `c.p` (or `c.add()`), cuts holes with `c.hole()` and puts pockets of light in it with `c.light(path, colour, power)`: a lit window, a lantern, a lighthouse's beam with a `fade`. Lights are filled even-odd, so the bars of a window stand dark across its light. `c.within(clip, build)` keeps a little world inside one window of a card.
- **The light.** `B.finish({bloom, halation, vignette})` blooms every pocket of light through a glow buffer that the sheets in front dim as they dim the picture, so a window behind a hill does not shine through it; halation lets bright paper glow into the dark edges in front of it, and the box's vignette closes the frame.
- **The camera** looks into the box: `cam.x`, `cam.y` pan and `cam.zoom` dollies, and every sheet moves by its depth, so the stack shows its parallax. A scene drifts a few vmin over its length; the keepsake draws back out of the box altogether.
- **Type** is HTML over the canvas, fixed to the sheet it is cut through with `B.attach(el, z)`, so it moves with its sheet. `.lit` letters are cut through dark card and glow with the light behind them; `.card` letters are thick card standing in front of the light. Lines are set in masks by `setLines()`.

## Shapes, line and light

- There are no lines. Every edge is the cut edge of a sheet, seen as the step between two values; a thin thing (a kite's string, a mast, a garland's cord) is a narrow band of paper.
- Silhouettes are cut, not drawn: knife-cut slopes for ridges, overlapping round crowns for trees with a few holes cut in them, a trunk that splits into boughs, windows as pockets with their bars. Shapes are generous and readable at a glance; detail lives at the outline, never inside it.
- Every closed shape is cut clockwise (`curve()` and `poly()` turn them), because a sheet's paper is a union filled nonzero.
- The value ladder comes from depth: back panel, far sheet (0.4–0.6 sheets), middle (1–1.5), near (2–3), front (card). Each plane gets its own step; two sheets that meet in the picture are never the same value.
- Light is the event. A window comes on, a lantern catches, a lighthouse sweeps, a number fills a city with lit windows; at the end the lights go out. One warm glow per scene, in the light's colour; a second colour only as tinted tissue (the kite, the sails).

## People, places and things

- **People** are small cut figures (`person()`), standing, walking or holding something, child or grown-up, never larger than a fifth of the frame and never with a face. They give the picture its scale and a story: a child flies a kite, someone walks through the woods.
- **Places** are stacks: ridges with snow cut out of their caps (`ridge()`), hills and meadows (`hills()`, `meadow()`, `grass()`), forests and tree lines (`forest()`, `treeline()`, `pine()`, `broadleaf()`, `bareTree()`), villages and towns (`house()`, `church()`, `town()`), cities of towers (`tower()`, `skyline()`, `roofline()`), a bridge with its arches cut out (`bridge()`), the sea in sheets that roll past each other (`sea()`), a lighthouse (`lighthouse()`), a windmill (`windmill()`).
- **Things** are lit or carried: lanterns and garlands of them (`lantern()`, `garland()`), street lamps (`lamppost()`), a kite of tissue (`kite()`), boats with tissue sails (`boat()`), birds and clouds (`bird()`, `cloud()`), the moon and pricked stars (`moon()`, `stars()`).
- A scene has one subject, set off-centre with room for the type, and three to six planes behind and in front of it.

## Type

- Fraunces (the tool's own font) in 600 and 900: a soft, warm serif with strokes sturdy enough to be cut out of paper.
- `.display` 900 at 11 vmin: titles. `.headline` 900 at 7 vmin: sentences, captions, names. `.lead` 600 at 3.6 vmin: what a number means, step names. `.caps` 600 in spaced capitals: kickers, notes, labels. `.figure` 900 with tabular lining figures: the number.
- Most letters are `.lit`: cut through dark card, their core near white, their glow the lamp's colour. In daylight scenes, where cut letters would vanish in a bright sky, the sentence stands in front of the light as `.card`.
- `*word*` takes the warm light in lit type and a red card in card type.
- Type sits on a dark sheet: a front hill, a wall, a quay, the card round the windows. It is never laid over the sky or a bright part of the picture.
- Three sizes in a frame at most. A count is padded to its final width with figure and punctuation spaces, so it does not shift as it grows.

## Motion

- Slow and steady, the pace of a lamp warming up. The lamp comes on over the first second (`power`), the camera drifts into the box over the whole scene (`E.outSine`, a few vmin), lights catch with a short flicker and then burn steadily (`flicker()` stays within a few per cent).
- Things move as paper on wires: a windmill turns, a kite dances on its string, boats rock, sheets of waves slide past each other, clouds drift, birds cross. Nothing bends that is cut from card.
- Lit letters fill with light from the left (`lightRun()`); card lines rise from their cut (`riseLines()`, `E.back`).
- Exits take about half a second: the light runs out of the letters, windows go out, the lamp dims. `out` is the second at which it starts.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. The pulp is fixed to each sheet and travels with it; nothing shimmers.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a valley at dusk, snow on the far summits, a village lighting its windows one by one, a big tree on the front hill with a lantern on its bough; the title cut through the hill, the camera easing into the box | `kicker`, `title`, `note`, `light`, `out` |
| `blocks/statement.html` | One sentence in card letters against a morning sky; below, far hills, a windmill turning, hedges, and a child on the front hill flying a kite of red tissue | `kicker`, `text`, `source`, `light`, `out` |
| `blocks/number.html` | One number cut through the dark front of a street; as it counts, the city behind lights its windows in proportion, the unit beside it, the meaning under it | `value`, `decimals`, `unit`, `kicker`, `label`, `light`, `out` |
| `blocks/steps.html` | Four stages in four arched windows of one card; each little world lights at its turn, its number and name cut under it; a row in 16:9, two by two in 9:16 and 1:1 | `kicker`, `caption`, `step1`–`step4`, `worlds`, `stepSeconds`, `light`, `out` |
| `blocks/chart.html` | Up to six values as towers rising behind a quay, lighting their windows from the ground up, each value cut through a sign on its roof; the caption cut through a scalloped pelmet | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `light`, `out` |
| `blocks/place.html` | A harbour at nightfall: a lit town on the coast, a lighthouse sweeping, boats with tissue sails between rolling sheets of sea, the name cut through the quay wall; the camera travels along the quay | `kicker`, `name`, `detail`, `light`, `out` |
| `blocks/outro.html` | A row of houses at night, the closing line cut through the garden wall; the street lamp goes out, then the windows one by one, until one stays lit under a roof | `kicker`, `line`, `sign`, `light`, `out` |
| `blocks/keepsake.html` | Signature: inside the box, a house, a tree and a garland of lanterns with the dedication cut through the hill; then the camera draws back out, and the box itself stands on a table in a dark room in its wooden frame, light pooling in front of it, a brass plaque on its base | `kicker`, `line`, `sign`, `light`, `out` |

`worlds` names the picture behind each window of the steps: `house`, `village`, `forest`, `mountain`, `windmill`, `bridge`, `harbour`, `lighthouse`, `city`, `lanterns`. `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. Give the title, statement, number, chart and place 5–6 s, the steps 0.7 s plus four times `stepSeconds` plus 1.5 s, the outro and the keepsake 6–7 s. Copy a block into `scenes/` and change it freely: its pictures are examples of the medium, not a template. A new scene starts from its one subject, the light it stands in and the sheet its words are cut through.

## Kit

| File | What it holds |
| --- | --- |
| `kit/lightbox.js` | The medium: `lightbox()` (`B.begin`, `B.layer` with the cutter's `c.p`, `c.add`, `c.hole`, `c.light`, `c.within`, `B.finish`, `B.matrix`, `B.toScreen`, `B.boxToScreen`, `B.attach`), `LIGHTS`, `lightOf`, `litColours`, `frame`, `place`, `E`, `ramp`, `life`, `lerp`, `clamp`, `flicker`, `hexRgb`, `mix`, `lcg`; type `metrics`, `baselineIn`, `capTopIn`, `at`, `setLines`, `riseLines`, `lightRun` |
| `kit/motifs.js` | Cut shapes: `curve`, `poly`, `oval`, `box`, `arch`, `limb`, `leaf`, `branch`; land `hillLine`, `through`, `ground`, `ridge`, `hills`, `grass`, `meadow`; trees `pine`, `blob`, `broadleaf`, `bough`, `bareTree`, `forest`, `treeline`; sky `moon`, `stars`, `bird`, `cloud`; light `lantern`, `garland`, `windowPanes`, `lightWindows`; buildings `house`, `church`, `town`, `tower`, `skyline`, `roofline`, `bridge`, `lamppost`, `windmill`, `lighthouse`; `person`, `kite`, `line`, `boat`, `sea`, `mat` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `splitWords`, `markup`, `fitText`, `count`, `between`, `ease`, `interpolate`, `random` |
| `kit/theme.css` | The room and the glow as tokens, `.box`, `.type`, `.lit`, `.card`, the type classes, the line masks `.ln`, `.li`, `.set` and `.run` |

A new scene: in `once()`, `const B = lightbox(canvas, {width, height, seed})` and read `B.F` for the format (`u` is 1 vmin). Every frame call `litColours(light)`, `B.begin(time, {light, power, cam, spot})`, cut the sheets back to front with `B.layer()`, then `B.finish()`; attach the type layer to its sheet with `B.attach()`, set it with `setLines()` and `at()`, light it with `lightRun()`. Return the subject and the texts as `{ actors: [...] }`. Give every scene its own seed.

## Don't

- No outlines, strokes or drawn detail inside a silhouette; no gradients painted on a sheet; no paper colour but white.
- No second glow colour, no neon, no lens flare, no sparkles or particles that are not holes in the paper.
- No light through card: front hills, walls, quays and mats are opaque, and windows behind them stay hidden.
- No type laid over the sky, no type that does not move with its sheet, no text a user may need to change baked into the canvas.
- No faces, no figure larger than a fifth of the frame, no figure moved like a puppet.
- No recreation of a known lamp, illustration or film; no real brand, logo or landmark that is someone's mark.
- No camera shake, no fast cuts inside a scene, no flicker beyond a candle's.

## Pitfalls

- A bough cut counter-clockwise inside a clockwise crown cancelled under the nonzero fill and left a lattice of holes at the fork. `curve()` and `poly()` turn every closed shape clockwise, and so must hand-made paths.
- Paper is translucent: windows of the town showed through the front hill as ghosts, and trees behind it shone through as shadows. Front sheets are 2.5 to 5 sheets thick, and walls, quays and mats with bright things behind them are card (`sheets: 24`, `ambient: 3`).
- A wide drop-shadow blur on big lit type made the paint slow, and the frame was captured one frame late. The glow's radius is capped in vmin in `.lit`.
- A city with thousands of windows, each its own light, took seconds a frame. `lightWindows()` batches them into twelve levels of power.
- The steps' windows first had a sky each in its own light and looked like a row of paint samples, blown out at the horizon. All four share the block's light, and the card round them is opaque.
- In 9:16 and 1:1 the worlds of the upper windows reached down behind the lower ones and darkened their skies, and a city that ended at its skyline left a white gap its neighbour had hidden in 16:9. Each world is kept to its window with `c.within()` and has its own ground.
- `lightRun()` first masked the glowing element itself, which cut its drop shadow to the element's box: a rectangle of glow round the letters. The mask goes on each line or on a wrapper inside.
- The chart's value signs were nested paragraphs without a position and stacked in the top left corner.
- On the way out the chart's signs counted back down as the towers sank, which read as the data changing. A sign keeps its value and goes dark.
- The keepsake's box first read as a television set. It needed a top face, a paper mat with a scalloped opening, a plinth with a plaque fitted to its words and table things scaled to the box.
- The lighthouse beam at full power bleached the sky and the tissue sails vanished against it: the beam fades along its length at about a third of the power, and the sails are tinted tissue two sheets thick.
- In 1:1 the place's detail line fell off the bottom and the steps' caption touched the windows; every block has its own layout per format.

## Lineage

Inspired by the Paper-cut Lightbox style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
