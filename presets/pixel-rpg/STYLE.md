# pixel-rpg: art direction

A role-playing game from the 16-bit console years, played on a television: one small picture in a fixed palette, blown up five times with hard edges. Skies are bands of dithered colour, villages are tile maps seen from above, the journey is an overworld with a dotted road, and the people are chunky sprites with big heads that walk on a step. Words live in the game's own interface: windows with rims and name plates, text that types itself, a blinking arrow, a pointing hand in menus, gauges that fill. The explainer is told as the game would tell it: a statement is said at a campfire, a number is found in a chest, a chart is a status screen, steps are a quest, a problem is a foe met in battle, and the end is a save point. For playful explainers, learning journeys, recaps, games and anything that can be told as an adventure.

Beside `pixel-diorama`, which stands pixel sprites in a lit 3D world with depth of field and bloom, this preset is flat: one 2D screen, no depth of field, no light but dithered pools, and the game's interface is part of every frame.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a screenshot of a console game blown up on a television: every edge on the pixel grid (5 px at 1080p in every format), every colour one of the 45 in `PAL`, every gradient a dithered band, every person and prop outlined in ink, and every word set in the pixel font inside a window, on a plate or as an outlined title. The world is full: sky bands and backdrops behind side views, tiles under top-down views, the menu pattern behind a menu. A frame fails if anything is smooth (an anti-aliased edge, a soft gradient, a blur, a turned sprite, a move by part of a pixel), if a colour outside the palette appears, if text is set in HTML over the picture, if a line of text touches a window's rim, or if a floor, a sky or a wall is one flat colour where the game would have drawn tiles.

## Palette

The page itself uses four tokens (`kit/theme.css`); the picture uses `PAL` in `kit/px.js`, 45 colours in ramps from dark to light, and nothing else.

| Token | Value | Role |
| --- | --- | --- |
| `--ink` | `#18121f` | Outlines, text shadows, the screen behind everything. The film's `background`. |
| `--night` | `#10213f` | The deep sea, the night sky, the menu ground (`PAL.abyss`). |
| `--snow` | `#f4f2ea` | Reading text. |
| `--gold` | `#ffd75e` | Marked words, figures, plate text, the chosen row. |

| Ramp | Colours (`PAL` keys) | For |
| --- | --- | --- |
| Greys | `ink` `#18121f`, `coal` `#2a2235`, `slate` `#3d3a52`, `stone` `#5f6078`, `pebble` `#8d8fa6`, `mist` `#c2c6d6`, `snow` `#f4f2ea`, `white` `#ffffff` | Outlines, stone, castles, cobbles, secondary text (`mist`), night windows |
| Wood and earth | `umber` `#3b2420`, `bark` `#5e3a2a`, `wood` `#8a5a36`, `oak` `#b98049`, `straw` `#e0b66a`, `sand` `#ecd59a`, `cream` `#fbefc9` | Houses, paths, shores, chests, barrels, hair |
| Skin | `skinD` `#b86b4b`, `skin` `#e6a07a`, `skinL` `#f8cfa6` | Faces and hands |
| Reds | `wine` `#6b1f35`, `red` `#b8323f`, `coral` `#e8625a`, `rose` `#f29a8f` | Plates, roofs, banners, the foe, title shadows, dusk clouds |
| Fire and gold | `rust` `#a8481f`, `orange` `#e8802f`, `amber` `#f6b23e`, `gold` `#ffd75e`, `lemon` `#fff2a0` | Title letters, figures, fire, torches, the sun, the chosen gauge |
| Greens | `pine` `#14382f`, `forest` `#1f5a3a`, `leaf` `#2f8a41`, `grass` `#5cb84a`, `lime` `#a5dc5a`, `mint` `#d5f29a` | Trees, fields, tiles, life gauges |
| Blues | `abyss` `#10213f`, `navy` `#1a3a6e`, `sea` `#23629e`, `sky` `#3c96d6`, `ice` `#7fd0f0`, `foam` `#d3f4ff` | Windows, water, day skies, the marked word in big letters |
| Teals | `teal` `#1b6e72`, `aqua` `#33b3a6`, `spring` `#7ee6c8` | Magic: the crystal, the mage's staff, the foe dissolving |
| Purples | `grape` `#3c2552`, `violet` `#6a3d8a`, `lilac` `#a275c4` | Dusk skies, far mountains, the elder's robe |

A shape takes three or four neighbours from one ramp and the ink outline. Two ramps meet only through dither. Skies come in four sets (`SKIES`: `day`, `dawn`, `dusk`, `night`); a film keeps one time of day per place.

## The medium, and how the kit makes it

- **The screen.** `screen(canvas, {width, height})`, once per scene in `once()`: a small canvas of 384 × 216 pixels at 16:9, 216 × 384 at 9:16 and 216 × 216 at 1:1, blown up five times with hard edges onto the output in `S.end()`. `S.F` says which format it is (`wide`, `tall`, `square`); `S.box()` turns screen pixels into output pixels for actors. Everything is drawn into the small canvas; nothing is drawn at output size.
- **Pixels.** `rect`, `dot`, `line`, `oval`, `spans` and `poly` land on whole pixels. Colours come from `PAL` only.
- **Ordered dither.** `mix(g, a, b, level)` is a fill that puts `level` sixteenths of `b` into `a` through a 4 × 4 Bayer matrix anchored to the screen, so neighbouring areas dither in step. `bands()` makes a vertical gradient from palette stops, solid in each band and stepping through 25, 50 and 75 % into the next. Skies, glows, shadows, fades and the sea all use it; there is no smooth gradient anywhere.
- **Sprites.** People and things are strings of palette keys (`bitmap()`), written run-length in `kit/sprites.js` (`"3. k 2h"` is three transparent pixels, one ink, two hair), drawn with `blit()` and mirrored for the other side.
- **Tiles.** A top-down place is a map of characters, one per 16 × 16 tile (`world()`: grass, meadow, tall grass, flowers, path, water, sand, cobbles, bridge, planks). Each tile is painted from a seeded pattern, so grass never repeats and never changes, and looks at its neighbours for its edges: a bank and foam where water meets land, a fringe of grass along a path.
- **The overworld.** `overworld()` grows an island around a route: shore, two greens, forests and ranges away from the road, the sea in bands from shallows to deep water, every boundary dithered. `route()` is the road as a curve with a point at any distance; `landmark()` puts a village, tower, cave or castle at a stop; `badge()` numbers it.
- **The interface.** `win()` draws a window: an ink outline with cut corners, a light rim and a dark rim inside it, a banded fill, opening from its middle row (`blue` for menus and dialogue, `night` for names, foes and places, `paper` for letters and notes). `plate()` puts a word on a tab on the window's rim; `more()` is the arrow at the end of a page; `hand()` the pointing hand; `bar()` a gauge with an ink frame, rim lines and notches.
- **The pixel font.** Jersey 10 is drawn at its design size and cut to a hard mask (`text()`, `rich()` for `*marked*` words, `wrap()`, `measure()`); `logo()`, `logoLine()` and `figures()` blow the mask up two or three times into title letters.
- **Transitions.** `transition()` brings a scene in through the console's mosaic and takes it out through the mosaic and a fade to black in four dither steps.
- **Words for Studio.** Each text prop also stands in HTML in transparent ink, laid exactly over the drawn words by `proxy()`, so Studio finds it and the user can retype it. What is seen is always the canvas.

## Shapes, line and light

- Everything stands on whole pixels. Nothing turns, scales by a fraction or moves by part of a pixel. Big things are drawn big, not scaled up.
- People, props and buildings have a 1 px ink outline where they meet the world; inside, forms are separated by the darker tones of their own ramp.
- Light comes from the upper left. Lit faces take the light end of the ramp with a one-pixel highlight along the top; shaded faces the dark end. People and things stand on a dithered shadow (`shadow()`, `groundShadow()`).
- Glow is dither, not blur: the sun and the moon have two rings of glow at 4 and 8 sixteenths (`orb()`); a fire lights a pool of ground that fades out in Bayer steps; torches and the crystal stand in a halo of dithered dots.
- Side views are built in planes from back to front: sky bands, sun or moon, clouds, mountains in the haze of the sky, a treeline (a solid dark back row, a lit front row), the field. Top-down views sort everything by where it stands, so whoever is lower on screen is in front.
- Every block keeps the picture busy at the edges and calm where the words are: windows sit on the ground, the bottom or the side, never over the heroine or the subject.

## People, places and things

- **People** share one body of 16 × 24 pixels (80 × 120 at 1080p), with a big head, two-pixel eyes and a blush, in three views (front, back, side) with a standing frame and two walking frames. Who someone is comes from a palette and an overlay (`CAST`: `hero`, `elder` with a beard and robe, `farmer` with a hat, `baker` with a scarf, `smith`, `kid`). `person()` draws one by their feet; `emote()` puts a speech balloon with `!` or `…` over a head. The heroine is the same person in every scene of a film.
- **Animals and creatures** are drawn to the same scale: a cat that walks along, and foes that are the problem made into a creature (`beetle()`), never a monster from a known game. Foes dissolve into sparkles and leave a gem; nobody bleeds or dies.
- **Places** come in three kinds. Side views for moments and dialogue: a valley with a castle (`castle()`, `mountains()`, `hills()`), a meadow at dusk, a hill at night with stars and fireflies. Top-down tile maps for towns and rooms: houses, trees, a well, fences, lamps, signs, a brook with a mill wheel and a bridge (`house()`, `tree()`, `well()`, `wheel()` …). Interiors: a stone hall with a checkered floor, torches, banners and a carpet (`hall()`, `torch()`, `banner()`, `carpet()`).
- **Things** are game objects: a chest that opens, a gem, coins, a staff, a campfire, barrels and crates, a crystal over a rune stone.
- **Data** is what the game shows anyway: windows, figures in big gold letters, gauges in segments, a quest log with check boxes, numbered badges on a map, a menu with a hand.

## Type

- Jersey 10 (SIL OFL, in `kit/fonts/`) is the one face. It is drawn only at its design size, 56/3 px on the screen, which puts its capitals at 10 screen pixels (50 px at 1080p) and its lines 14 pixels apart (70 px at 1080p). Every glyph is cut to hard pixels and gets a one-pixel ink shadow down and to the right, or a full outline when it stands on a picture.
- Big letters are the same font blown up by whole numbers: three times (capitals 150 px at 1080p) for the title and for figures, twice (100 px) for a place's name, the closing line and wherever a line would not fit at three. They are filled with a dithered gold ramp (a marked word with an ice-blue ramp), with a light line along the top of each stroke, an ink rim and a wine shadow below.
- Reading text is `snow`, secondary text (a source, a unit beside the caption) `mist`, one marked `*word*` per sentence `gold`. Plates carry a word in `gold` on `wine`. Reading text and name plates keep capitals and lower case, since German nouns need them; the kickers over the title and the closing line and the foe's plate are set in capitals.
- Text stands in a window, flush left, wrapped to the window's inner width (`wrap()`); first baselines sit 14 px below the inner top when a plate sits on the rim, 10 px without. Measure the words first and size the window to them; never let a word reach the rim. Three sizes per frame at most.

## Motion

- Things move by whole pixels. Sprite frames change on a step: walks at 8 frames a second (step, stand, step, stand), breathing and talking a one-pixel bob at 3 a second, fire, water, stars and sparkles at 3 to 12 a second. Nothing is tweened between the frames of a sprite.
- Windows open from their middle row in 0.2 s. Dialogue types at 30 characters a second, captions and sources at 36 to 60, pausing 0.18 s after a full stop and 0.09 s after a comma; when a page is done, the arrow bobs.
- Figures count in cells of equal width, so the number does not shiver; gauges fill with an ease out over 0.7 s, one after another; the hand walks down a menu in steps of 0.16 s and the chosen line flashes.
- A hit is a game's hit: the screen jolts two pixels for 0.2 s, the foe flashes white, three cuts and a burst cross it, the damage figures bounce in one after another and the foe's bar drains.
- Clouds drift at a few pixels a second; a top-down view pans by whole pixels; a big title drops in letter by letter with a bounce, the screen flashes, and a glint runs across it.
- Scenes enter through the mosaic (blocks of 12 pixels resolving in 0.35 s) and leave at `out` through the mosaic and a fade to black in four dither steps (0.45 s). 0 holds to the cut; the outro leaves at 5.8 s by default.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title screen: a valley at dusk with a castle on its hill, mountains, clouds and birds, the heroine on a rock in the foreground; the title drops in big letters with a flash and a glint, the start line blinks | `kicker`, `title`, `start`, `out` |
| `blocks/statement.html` | One sentence said at a campfire at night: the speaker's name on the plate, the words type into the window, the listener starts with a `!` at the end, the arrow asks for the next page | `kicker` (the speaker), `text`, `source`, `out` |
| `blocks/number.html` | A number as treasure: in a stone hall the heroine opens a chest and holds up a gem, the figure counts up in big gold letters, unit, label and source type under it | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | Two to four steps as a quest on the overworld: an island around a dotted road with a landmark and a number at each stop; the heroine walks from stop to stop while the quest log ticks the steps off | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | A status screen: the caption window, one row per value with a segmented gauge and the figure counting up; the hand stops on the highlighted row, which turns gold | `kicker`, `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A village from above in tiles: a brook with a mill wheel, a bridge, a cobbled square with a well, houses, gardens and villagers; the view drifts while the heroine walks into the square, and a window names the place | `kicker`, `name`, `detail`, `out` |
| `blocks/battle.html` | Signature: a problem fought as one turn of a battle on a meadow at dusk. The foe's window names it, the commands open, the hand picks the solution, the heroine strikes, the damage bounces, the foe dissolves into a gem, the outcome types | `kicker`, `foe`, `message`, `menu`, `action`, `damage`, `outcome`, `out` |
| `blocks/outro.html` | The end as a save point on a hill at night: the heroine walks up to a floating crystal, it flares, the save window fills its bar, the closing line comes down in big letters | `kicker`, `line`, `sign`, `saved`, `out` |

`values` and `labels` are lists separated by commas; `highlight` is the number of the row to mark (1 for the first, 0 for the largest). `menu` holds the three other commands, separated by commas. Copy a block into `scenes/` and change it freely: its layouts are examples of the medium, not a template to repeat. A new composition starts from what the game would show at that moment (a dialogue, a map, a menu, a battle, a cut scene) and the one thing the heroine is looking at.

## Kit

| File | What it holds |
| --- | --- |
| `kit/px.js` | The screen and its tools: `screen`, `layer`, `PAL`; pixels `rect`, `dot`, `line`, `oval`, `spans`, `poly`; dither `bayer`, `mix`, `drect`, `bands`; sprites `bitmap`, `blit`, `outlined`, `recolour`; type `FONT`, `LINE`, `measure`, `text`, `rich`, `runs`, `plain`, `wrap`, `logo`, `logoLine`, `logoWidth`, `figures`, `figuresWidth`; typing `typeTimes`, `typed`, `typedEnd`; interface `WINDOWS`, `win`, `plate`, `more`, `hand`, `bar`; time `step`, `prog`, `ease`, `blinkOn`, `clamp`, `lerp`, `irand`; `fade`, `mosaic`, `transition`; Studio `proxy` |
| `kit/sprites.js` | The cast and their things: `CAST`, `frame`, `person`, `shadow`, `emote`, `cat`, `chest`, `staff`, `coin`, `gem`, `sparkles`, `beetle`, `crystal`, `swing` |
| `kit/world.js` | Tiles and what stands on them: `TILE`, `LEGEND`, `world`, `groundShadow`, `tree`, `bush`, `rock`, `fence`, `sign`, `well`, `lamp`, `barrel`, `crate`, `house`, `wheel`, `campfire`, `fireflies`, `torch`, `banner`, `hall`, `carpet`; backdrops `SKIES`, `sky`, `stars`, `orb`, `clouds`, `mountains`, `hills`, `treeline`, `field`, `castle`, `ledge` |
| `kit/map.js` | The overworld: `overworld`, `route`, `road`, `glitter`, `landmark`, `badge`, `mapTree`, `mapMountain` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `count`, `between`, `markup`, `splitWords` and more |
| `kit/theme.css` | The page tokens, Jersey 10, the screen canvas `.tv`, the transparent words `.words` |

A new scene: in `once()`, `const S = screen(canvas, {width, height})` and a layout per format from `S.F` (positions in screen pixels, one set for wide, tall and square). Every frame call `S.begin()`, draw back to front (sky or tiles, things and the cast sorted by their feet, windows, words), call `transition(S, time, {out})`, then `S.end()`. Lay every text prop's element over its words with `proxy()`, and return the heroine, the subject and the main window as `{ actors: [...] }` through `S.box()`. Give every scene its own seeds.

## Beside its neighbours

`pixel-diorama` puts pixel sprites into a lit 3D model with depth of field, bloom and a camera that moves through space; take it when a story wants depth and light. `ascii-crt` draws only characters on a phosphor tube. `pixel-rpg` is a flat game screen in a fixed palette whose interface carries the words; take it when the explainer should play like a game: dialogue, a map, a menu, a battle, a save.

## Don't

- No real game, console or company: no known hero, monster, title screen, menu frame, font, logo, sound or controller, and no console's start-up screen.
- Nothing smooth: no anti-aliasing, blur, CSS shadows, soft gradients, transparency other than dither, turned or fractionally scaled sprites, moves by part of a pixel.
- No colour outside `PAL`, and no new colour mixed in code: new tones are dither between neighbours.
- No visible HTML text: the canvas draws every word; HTML only carries the transparent proxies.
- No words without a window, a plate or an outline, and no window over the heroine or the subject.
- No gore: foes are problems turned into creatures and dissolve into sparkles; weapons are a swing and a spark.
- No empty planes: a floor gets tiles, a sky gets bands, a void gets the menu pattern.
- No more than one dialogue window per frame, and no long text in big letters.

## Pitfalls

- The first frames drew in a fallback face: the web font only loads when something asks for it. `fontsReady` loads Jersey 10 (both subsets) before the first frame.
- The font drawn at a size of its own choosing smeared into grey edges. It is drawn only at its design size and thresholded to a mask; big letters scale that mask by whole numbers.
- Sprite rows written run-length that did not add up to 16 pixels sheared the figure. Count every row.
- A fire's glow drawn as dithered rings read as dotted circles on the grass. The light is a lit copy of the ground, masked by nested Bayer levels, so it thins out in dither, not in rings.
- A stone floor in plain rows read as a wall. Floors are checkered tiles with a lit edge (`hall()`).
- A treeline of equal round bumps read as a row of sausages. `treeline()` has a solid dark back row and a lit front row of other sizes.
- The foe's name ran out of its window, the party's figures into their gauges and a number's source into the rim. Wrap and measure every text first, size the window to it, then draw.
- Text at the inner top of a window sat on the rim. First baselines are 14 px below the inner top under a plate, 10 px without.
- Layouts scaled from 16:9 left tall frames half empty, covered the heroine with a window in 1:1 and pushed the quest log's hand off the screen in 9:16. Every block has its own layout per format.
- Clouds drifted behind the title's kicker in 9:16. Anything that drifts keeps out of the band where the words are.

## Lineage

Inspired by the 16-bit Pixel RPG style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
