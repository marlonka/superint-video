# scifi-toon: art direction

A sitcom cartoon for TV about space and gadgets, drawn the way such shows are drawn today: flat, saturated colour inside a thick ink line that wobbles a little from drawing to drawing, one hard shadow tone on every shape, soft light only where something shines. Two original characters play every block. Orla is a young space mechanic with a cloud of magenta curls, freckles, a tangerine jumpsuit with a planet patch and a gizmo she pulls from her belt; Bix is a small teal alien shaped like a gumdrop, with two frog eyes on top of his head that shoot up on stalks when he is shocked, two antennae with glowing tips, spots, a pale belly and one tooth. Their eyes do the acting: big whites with small pupils, lids that drop for a deadpan look, a take that throws the eyes out of the head. They live in a garage lab full of screens, on a strange planet under a pink and orange sky, and on the bridge of a small ship with a window onto a nebula. Words are on things in that world: typed onto the glass of chunky monitors, printed on yellow hazard signs, on magenta tags, in pills over test tubes. The show's own trick is a portal: a fat magenta ring with chasing lamps, zapped open in a wall onto another world; the same ring closes over the picture at the exit. For tech and science explainers, comedy, product and app shorts, social clips, anything that may be a little silly.

Beside its neighbours this one is a moving cartoon, not a print and not a diagram. `pop-art` is a comic panel blown up to gallery size: primaries, Ben-Day dots, balloons and sound words on a still page that is slapped down and shifted; here there is not one dot and not one balloon, the colours are a TV palette of violet, magenta, tangerine, cyan and sun, and two characters act in full animation on twos. `flat-explainer` is clean vector illustration in a brand's colours with a neutral rig; here the line is thick and boils, the cast is fixed, the eyes bulge, and the world is a sci-fi sitcom with zaps, sweat drops, sparkles and the portal. Science fiction here is painted: opaque colour, ink outlines, gadgets with knobs.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Use `planetPlate(S, { night, key })` in `kit/world.js` to separate the mesas, ridge and near crater field. Continue the lit edge of the mesas onto the raised crater lips and the top facet of each crystal. Place the silhouette of the actor against the smooth sky between two formations. If the actor moves in for a close-up, move the near ground faster than the horizon.

## The frame test

Pause any frame. It must pass for a still from a sitcom cartoon set in space: colours from the palette below inside one thick ink line, a hard shadow tone on every shape, glows only where a screen, a lamp, an antenna tip, a zap or the portal gives light; Orla or Bix as big as the layout allows, their eyes readable; every word on a thing in the world, or a title or number in fat paper letters with a magenta block shadow; nothing busy behind a head. A frame fails if it shows a Ben-Day dot or a speech balloon, a green swirl of a portal or a ray gun or remote that opens one, a cast that recalls a known show (an old scientist with a nervous boy, a three-eyed green alien, a one-eyed monster, a blue koala), a gradient across a shape where a hard shadow belongs, a line, edge, mullion or post that runs into a head or a hand, a word floating on the picture with nothing to carry it, a face too small to read on a phone in 9:16 and 1:1, or a smallest word that cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#fff7e8` | Eye whites, highlights, sign faces, the fill of titles and numbers, lettering on dark. |
| `--ink` | `#1a1030` | Every line, pupils, lettering on light, the stroke and inner shadow of titles. |
| `--night` | `#160f33` | Deep space: the title's sky, the outside of the closing portal; the background in `video.json`. |
| `--violet` | `#5b3bd6` | The lab's walls, Orla's boots, the shadow side of things. |
| `--grape` | `#8e6cf5` | Wall panels, planets, the hills of other worlds, one monitor housing. |
| `--lilac` | `#c9b8ff` | Light on violet, rings round planets, glass. |
| `--magenta` | `#ff3f8e` | Orla's curls, the portal's rim, tags, the block shadow of titles, the `*word*` on light. |
| `--pink` | `#ff9cc6` | Light on magenta, tongues, the glow inside the portal. |
| `--tang` | `#ff8a2a` | Orla's jumpsuit, monitor housings, the console, warm light. |
| `--sun` | `#ffd23f` | Lamps, antenna tips, sparkles, signs and number badges, the `*word*` on screens and dark grounds. |
| `--cyan` | `#25d5ef` | What screens say, the portal's lamps, zaps, liquid in tubes. |
| `--teal` | `#14a3b8` | Deeper cyan: glass in shade, one monitor housing, the tag at night. |
| `--mint` | `#9af2cf` | Plants of other worlds, cool highlights, liquid. |
| `--steel` | `#a3b0d4` | Metal: pipes, frames, posts, gadgets. |
| `--slate` | `#5f6b9c` | Metal in shade, legs of benches and screens. |
| `--navy` | `#26306e` | The ship's walls and deck. |
| `--screen` | `#122042` | The glass of a monitor that is on. |
| `--accent` | `#ff3f8e` | The `*word*`: bold magenta on signs and labels, sun on screens, in titles and on dark grounds. |
| the cast | `kit/cast.js` | Orla's skin `#b9784a`; Bix `#2cc5c3` with a belly of `#bdf4ea` and spots of `#1d9aa5`. |

## The medium, and how the kit makes it

A scene is a picture canvas (`#cv`) with the lettering in HTML over it (`#type`). `stage()` in `kit/toon.js` gives `S`: `S.begin(time)` clears to night, `S.plate(key, w, h, paint)` paints a background once and caches it by key and size, `S.draw(fn)` draws, and `S.end({ wipe, boil })` closes the portal over the picture if `wipe` is given and then boils the line: the finished frame is drawn again over itself through an SVG filter of fractal noise that shifts every pixel by up to half a vmin, softened by a blur of half a pixel, one of five noise seeds, changing eight times a second. The boil runs inside the canvas, so `render()` returns a finished picture; the lettering stays crisp over it. Shapes are filled and shaded with `cel()` (fill, a hard shadow crescent offset up and left, an optional highlight, the line); light is `glow()`, a radial gradient added with `lighter`. The cast is drawn on the rig of `kit/rig.js` by `kit/cast.js`; places and every thing that carries a word are in `kit/world.js`; `kit/show.js` holds what the blocks share.

## Shapes, line and light

Shapes are soft and chunky: rounded boxes, gumdrops, capsules, fat rings, nothing sharp but sparkles and zaps. One line for everything, `lineOf(u)` = 0.55 vmin (never under 2.2 px), in `--ink`; the cast's line scales with the figure, about 4 to 5 px at 1080p. Every shape has one shadow tone a step darker, cut hard, on the side away from a light in the upper left, and a paper highlight on glass, eyes, boots and metal. Glows are kept for what gives light: screens that are on, lamps, antenna tips, a zap, a lit tube, the portal. Scenery is calm so the cast reads: walls in two violets with seams, a grid floor, a starfield; detail sits away from where heads are (each block places its pegboard, porthole, shelf, moons, trees and window struts for its own layout).

## People, places and things

The cast is this preset's own; no character, gadget or portal of any show is drawn or suggested.

- **Orla**, a young space mechanic (about 88 units tall): a big round head with a cloud of magenta curls, freckles, brows that talk, a tangerine jumpsuit with a collar, a planet patch and a belt, violet boots; at rest one fist on her hip, the elbow out. Her gizmo is a stubby steel handset with a little screen showing a cyan wave, a blinking lamp and a short aerial with a sun-yellow bead; she aims it with the far hand and the zap leaves from the bead. It is never shaped like a gun.
- **Bix**, a small alien (about 62 units): a teal gumdrop of a body that is also his head, two frog eyes on top, two antennae with sun-yellow tips that glow, darker spots, a pale belly, one tooth, short arms that hang a little out from his sides, big flat feet. In a take his eyes shoot up on stalks.

Both have four speech mouths and the faces `neutral`, `smile`, `happy`, `laugh`, `surprised`, `shock`, `angry`, `sad`, `worried`, `determined`, `smug`, `thinking` and `wince`, and act through `act()` (the rig's `perform()` with the character's resting pose): `stand`, `walk`, `point`, `wave`, `cheer`, `present`, `gesture`, `use` (aim the gizmo and fire), `shrug`, `think`, `nod`, `look`, `take`, `surprise`, `shock`, `laugh`, `slump`, `resolve`, `idea`, `hop`, `float`, `bounce`, `strut`, `dance`, `bow`, `pockets`, `hold`, `face`. Sweat drops fly off in a take.

Places: the **lab** (violet panel walls, a pipe along the ceiling, a pegboard with a wrench, a screwdriver and a coil, a hanging lamp, a porthole onto a ringed planet, shelves of glowing jars, a grid floor); a **planet** (a sky from magenta to orange, a big ringed planet and two moons, mesas, mushroom trees with spotted pink caps, cyan crystals, violet ground with craters; at night a deep violet sky with stars); the **ship's bridge** (riveted navy walls, a wide window with struts onto a nebula and stars, a deck). Things that carry words: monitors with tangerine, magenta, teal or grape housings, a steel bezel, knobs and an aerial, on a bench, a wall bracket or legs; yellow signs with a hazard stripe and bolts, on a post, on chains or on the wall; magenta tags; test tubes in a rack with pills for their values; a console with buttons, a lever, a scope and a strip of lamps; a gauge whose needle swings; the portal. Effects in the show's hand: zaps, four-point sparkles, shock lines, sweat drops, a comet.

## Type

One face, Fredoka (variable, SIL OFL 1.1, shipped as WOFF2 in latin and latin-ext, umlauts and ß included). Titles and numbers are bold paper letters inside a thick ink stroke with an ink and magenta block shadow (`.display`, `.title`), the `*word*` in sun. Screens speak in cyan medium with a faint glow (`.screen`, 560), the `*word*` bold sun. Signs and labels are ink medium on yellow (`.sign`, `.label`), the `*word*` bold magenta. Kickers are tracked capitals in paper on a magenta tag (`.kicker`). On violet walls a word is paper with the `*word*` in sun (`.light`). Lines are broken as evenly as their widths allow and measured with the font, tracking included (`kit/letter.js`); `fitBox()` shrinks a text until it fits its screen or sign. Sizes in vmin: titles 12 to 17, numbers 22 to 30, place signs 8.6 to 10, statement screens 5.8 to 7.4, step screens 4.6 to 5.6, signs under a number 5.2 to 6.2, the sign in the portal 4.8 to 6.4, tags and chart labels 4.2 to 4.6.

## Motion

Timing, written down:

- **Twos and threes.** The cast is drawn on twos, 12 drawings a second; blinks and mouths change on threes, 8 a second, the mouth reading the letters at 14 a second. The boil changes 8 times a second through five noise seeds. Zaps redraw their path, the portal's lamps chase (one in three lit) and bubbles rise on twos; sparkles twinkle in eight phases.
- **The take**, Bix's speciality: a squash of 14 % for 0.1 s, then in 0.14 s a stretch to 120 % with the eyes shooting up on stalks and the arms flung up, a shake nine times a second until 0.75 s, a settle over 0.3 s with the eyes still big, sweat flying.
- **Talking.** The mouth flaps from the vowels; a hand beats time while she speaks, then points at the screen. A listener reacts when the line is done.
- **Screens.** A screen opens as a bright line in 0.25 s; the words type on line by line at 36 to 40 letters a second, and on the statement's screen with the speech, done when about half of it is said (never under 30 a second); a badge pops with them.
- **Pops and drops.** Tags, badges, signs and pills pop in 0.25 to 0.35 s with an overshoot and a wobble of 5 % that dies away. A sign on a post falls for 0.3 s, lands squashed to 84 % for 0.08 s, rebounds 6 % and settles by 0.33 s, with a puff of dust at its foot.
- **Counting.** A number counts for 1.3 s from 0.4 s while the console's needle swings, overshoots and settles; it lands with shock lines, and the take follows.
- **Steps.** One screen every `gap` (1.6 s), the first at 0.7 s: the one with the gizmo aims 0.4 s before, kicks the arm, the zap lasts 0.25 s, the badge pops 0.1 s after the hit and the step types from 0.3 s. The other one follows each screen with the eyes and cheers at the end.
- **Tubes.** They fill one after another, 0.14 s apart, each in 0.95 s; the highlighted one lights up when all are full and the presenter points at it.
- **The portal.** The gizmo fires at 1.05 s (a zap of 0.3 s and a flash), the ring opens over 0.45 s with an overshoot, the sign pops 0.75 s after the zap, the visitor waves from 0.6 s, the opener presents from 0.95 s.
- **Walking.** The speed follows from the stride (`walkSpeed`), so the feet never slide: Orla strides 22 units in 0.8 s, Bix waddles 13 units in 0.56 s with a lift.
- **Entrances and exits.** The title is complete on its first frame: asteroids bob a vmin, the title rocks round −2.2°, a comet crosses from 0.8 s. Blocks open on their place. The exit (`out`, 0 = hold to the cut): the portal closes on the speaker's face in 0.6 s, deep space outside, the lettering clipped to the same circle.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening, whole from the first frame: deep space over the curve of a planet, a ringed planet, the title in fat paper letters, the kicker on a tag; Orla and Bix on bobbing asteroids, she shows off the title, he waves, a comet crosses | `kicker`, `title`, `cast`, `out` |
| `blocks/statement.html` | One sentence in the lab: the big screen switches on and the sentence types itself while the speaker says it, then she points at it; the listener reacts (a take by default) | `text`, `who`, `face`, `listener`, `react`, `out` |
| `blocks/number.html` | A number on the ship's bridge that knocks Bix off his feet: it counts up over the stars while the dial swings, lands, he does the take, what it counts pops up on a sign | `value`, `from`, `decimals`, `prefix`, `suffix`, `label`, `who`, `out` |
| `blocks/steps.html` | Three or four steps as screens zapped on one after another: a row that climbs to the right (a two-by-two wall in the narrow frames), numbered badges, the text typing on; the other one watches and cheers | `title`, `step1`–`step4`, `who`, `listener`, `gap`, `out` |
| `blocks/place.html` | Where we are: a planet by day or night, the ship or the lab; the name on a yellow sign that drops on a post (hangs on chains on the ship, is bolted to the lab wall), the when on a tag, the visitor walks in and waves | `place`, `detail`, `kind`, `night`, `who`, `out` |
| `blocks/chart.html` | Up to six values as test tubes in a rack filling with glowing liquid, values in pills, labels under the rack; the highlighted tube glows magenta and the presenter points | `kicker`, `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `who`, `out` |
| `blocks/outro.html` | The sign-off on the bridge: the line in fat letters over the stars, the next episode on a tag, the cast waving goodbye, one of them hopping; with `out` the portal closes over it | `title`, `sub`, `cast`, `out` |
| `blocks/portal.html` | Signature: here and there, for a comparison. A screen in the lab says what is true here; the gizmo zaps the wall, the portal opens onto another world where a sign says what is true there and the other one waves through the hole | `here`, `there`, `night`, `who`, `visitor`, `out` |

## Kit

| File | What it holds |
| --- | --- |
| `kit/toon.js` | The medium: `PAL`, `stage()` (`S.begin`, `S.plate`, `S.draw`, `S.end` with the wipe and the boil), `wipeOf`, `ring` (the portal's rim), `cel`, `ink`, `glow`, `sparkle`, `twinkle`, `zap`, `shockLines`, `starfield`; helpers `path`, `poly`, `circle`, `oval`, `rounded`, `rgb`, `rgba`, `mix`, `shade`, `rng`, `canvas`, `cached`, `at`; re-exports `clamp`, `lerp`, `hash`, `TAU`, `E`, `held`, `drawingAt` |
| `kit/rig.js` | The skeleton and the acting: `perform`, `ACTIONS`, `FACE`, `REST`, `BUILD`, `skeleton`, `reach`, `aim`, `mixPose`, `blinkAt`, `speech`, `speechLength`, `walkSpeed`, `strutSpeed`, `noise`, `ramp`, `held`, `drawingAt`, `E`, `hash` |
| `kit/cast.js` | The cast in this medium: `CAST` (orla, bix: builds, faces, colours, resting poses), `castOf`, `buildOf`, `heightOf`, `drawToon` (with its shadow), `faceOf`, `hand`, `zapFrom` (where the gizmo's zap starts) |
| `kit/world.js` | Places: `labPlate`, `labDecor`, `labFloor`, `lamp`, `bench`, `bracket`, `shelf`, `planetPlate`, `planetHorizon`, `planet`, `shipPlate` (its own `win`, `deck` and `struts` per block), `shipWindow`, `shipDeck`; things that carry words: `monitor`, `sign`, `tag`, `tube`, `rack`, `consoleDesk`, `button`, `gauge`, `portalView`; `lineOf` |
| `kit/show.js` | What every block shares: `filmOf`, `OUT`, `act`, `whoOf`, `castList`, `drop`, `popIn`, `popEl`, `fitBox`, `ride`, `typeOn`, `exitWipe`, `lettering`, `walkTo` |
| `kit/letter.js` | The lettering: `setLines`, `setDisplay`, `words`, `balance`, `breakLines`, `wordTimes`, `setText`, `capOf` |
| `kit/kit.js` | The shared scene helpers: `fontsReady`, `once`, `count` and the rest of the common set |
| `kit/theme.css` | The tokens, Fredoka, `.film`, `.type`, `.screen`, `.sign`, `.label`, `.display`, `.title`, `.kicker`, `.light` |
| `kit/fonts/` | Fredoka (latin, latin-ext) and its licence |

## Don't

- No Ben-Day dots, halftones, speech balloons or sound words in letters; that is `pop-art`.
- No green swirl for a portal, no ray gun or remote that makes one, no old scientist with a nervous boy, no drool, no three-eyed green aliens, no one-eyed monsters, no blue koala-like creatures; the portal is a magenta ring with lamps, opened by Orla's gizmo, and new characters are as much their own as Orla and Bix.
- No real product, logo, interface or brand on a screen, a patch or a ship; no real rocket names in the defaults.
- No gradient fills on the cast and no soft airbrush shading; one hard shadow tone, one thick line.
- Nothing busy behind a head: no window edge, strut, post, porthole, shelf or tool behind a face, and no hand cut by the frame's edge.
- Don't animate the cast on ones or slide things in like slides; things pop, drop, zap and squash.
- Don't open the title on black: its first frame is the poster. The portal only closes.
- No `Math.random`, clocks or CSS animations: the boil, zaps and lamps come from the drawing number.

## Pitfalls actually hit

- The pegboard's tools grew out of Orla's head, jars stood behind Bix's antennae, a mushroom tree and the porthole sat behind faces, a moon rested on a sign, and the place sign's post rose behind Bix's head in 9:16; decor is now placed per block and format (`labDecor`, `postAt`, `planet` positions).
- In a take Bix's eyes flew up into the porthole, and on the ship they landed on the window's corner or between its struts; the wide statement has no porthole, and the number, outro and ship place give the ship a window of their own (`win`, `deck`, `struts`) so heads are on the stars, never on the frame. A window sill at belt height read as part of Orla's belt; it sits at her thighs.
- Bix's arms reached his knees and Orla's resting fist sat in front of her crotch; each character has a resting pose that `act()` merges, Bix's arms are shorter, and standing keeps those angles.
- The console was a dull slab; it has buttons, a lever, a scope and a strip of lamps.
- A planet in the window sat behind the number; the number's window has none.
- Step screens were too small to read in 16:9; they are slim, knobs along the foot, on a row that climbs across three quarters of the frame. Their aerials crossed the header and the screens above in the narrow frames, where they are off.
- Words were left floating in space while the portal closed; the lettering is clipped to the same circle.
- A magenta word on the violet wall was too weak; on dark grounds the word is sun.
- The outro's tag sat on Orla's head; the cast stands at the edges of the frame.
- Presenting with both arms, Orla's hand touched the frame's edge in the wide portal; she stands further in.
- As a CSS filter the boil was rasterised after the frame was handed over, and about one capture in thirty showed the frame before; it runs inside the canvas now.

## Lineage

Inspired by the Sci-Fi Sitcom Toon style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
