# midcentury-toon: art direction

A cartoon from a 1950s classroom film, the kind that came on after the blinds were drawn: flat shapes of colour printed a hair beside a thin brown-black line, cream paper that shows through dry-brush grounds, dust on the print, and limited animation in which a figure holds still while one arm or one face does the work. Two original characters host every block. Vera is the teacher: tall and angular, a long neck, a black bob that flips out on both sides, cat-eye glasses with tomato frames, a pearl earring, a teal A-line dress with aqua dots and a mustard belt, pointed tomato flats, and a wooden pointer she never puts down. Wendell is the pupil who tries things at home: short and square, a box of a head with a rust flat-top that lifts off his skull when he is surprised, a wedge of a nose that breaks his outline, a pencil behind his ear, a mustard cardigan over a white shirt and a teal tie, olive trousers and big round-toed shoes. They work in a classroom with a blackboard, a starburst clock and a lollipop tree in the window; in a dark room where a pull-down screen shows the steps like a filmstrip; on a picture chart pinned to the wall; and in a town of tilted houses under a roadside sign with a boomerang and a star. The preset's own trick is the old film's lesson: the wrong way and the right way side by side, stamped no and yes. For set-up guides, help and how-to films, and anything that should feel patient and a little proud of itself.

Beside its neighbours this one is a cartoon with a cast, not a composition of shapes or type. `bauhaus-shapes` builds people and machines out of circles, squares and triangles in primaries that drop and lock on the beat; here the shapes are the softer ones of the atomic age (kidneys, boomerangs, starbursts) in mustard, tomato and teal, and two drawn characters act. `swiss-motion` is a run of posters setting themselves on a grid in black and red; here nothing is on a grid, the paper is textured and printed off register, and the words sit on blackboards, signs, ribbons and screens in the picture. `flat-explainer` is clean modern vector illustration with soft shading and a neutral rig on ones and twos; here the line is thin and printed beside the colour, the people are angular and fixed, and they move in held drawings on threes.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Build a street with `town(S, parts)` in `kit/world.js`. Alternate narrow and broad houses, set `parts.ground` at the actor’s feet and use `house()` for the one facade they can touch. Carry its angled eave shadow into the room as a cooler plane on the wall. Keep the sill and trim pale. Hold the camera long enough to read a gesture against the printed backdrop.

## The frame test

Pause any frame. It must pass for a still from a 1950s educational cartoon: flat colour from the palette below, each shape printed a little up and left of its thin ink line, cream paper and dry-brush texture in the grounds, a speck of dust somewhere; Vera or Wendell big enough that the face reads on a phone; every word on a thing (the blackboard, a cream card, a ribbon, the projected slide, the roadside sign, the chart sheet) or in the title's hopping capitals; nothing busy behind a head. A frame fails if it shows a gradient, a soft shadow or a 3D highlight, a perfectly registered fill, a character from a known studio or a look-alike (a short bald man who squints, a family of the future or of the Stone Age, a turtle that ducks, a lightning mascot, a big-headed boy), a mouse, a cat or a sailor from the thirties, a mug or a cup for a head, a word floating on the picture, a line, edge, post or frame that runs into a head or a hand, or a smallest word that cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f2e4c4` | The cream the film is printed on: cards, sign faces, the sheet, eye whites, chalk; the background in `video.json`. |
| `--ink` | `#2a2420` | Every line, Vera's hair, pupils, lettering on light grounds, the audience. |
| `--mustard` | `#dfa12a` | The title's ground, the classroom floor, Wendell's cardigan, Vera's belt, the `*word*` in chalk and on dark or coloured ribbons. |
| `--tomato` | `#d6513a` | The `*word*` on cream, the sun, Vera's frames, lips and shoes, the wrong way's banner and the no stamp, the outro's ground, the number's ribbon. |
| `--coral` | `#ea8c6c` | Houses, the light side of tomato, a cheek. |
| `--teal` | `#2a8a86` | Vera's dress, Wendell's tie, the kidney behind him on the title, the right way's banner and the yes stamp, the chart sheet's band, the outro's ribbon. |
| `--aqua` | `#8fcbbf` | The classroom wall, the dots on Vera's skirt, the right way's room. |
| `--olive` | `#8c9a3e` | Wendell's trousers, hills, lollipop trees, the fourth chart row. |
| `--sky` | `#a9cfd6` | The sky in the classroom window, the road, glass. |
| `--navy` | `#2b4258` | The dark room of the projector, the wrong way's wall, roofs, the third chart row. |
| `--board` | `#34513f` | The blackboard. |
| `--wood` | `#b47a45` | The board's frame, the pointer, the screen's roller, picture frames. |
| `--pink` | `#efb3a3` | The town's sky, the right way's light, the oval's shadow on the outro. |
| `--accent` | `#d6513a` | The `*word*`: tomato on cream and in titles, mustard on the board and on coloured ribbons. |
| the cast | `kit/cast.js` | Vera's skin `#a7704c`; Wendell's skin `#f0c49c`, his flat-top `#b9572e`, his brows `#6b3a1f`, his shoes `#6b4428`. |

## The medium, and how the kit makes it

A scene is a picture canvas (`#cv`) with the lettering in HTML over it (`#type`). `stage()` in `kit/paper.js` gives `S`: `S.begin(time)` clears to cream, `S.plate(key, w, h, paint)` paints a background once and caches it by key and size, `S.draw(fn)` draws, and `S.end({ wipe, dust })` lays the dust of the drawing, the exit's colour fields if `wipe` is given, and last the paper itself: a cached texture of mottle, grain and fibres drawn over the whole frame in `soft-light`, so the cream shows through every colour. Everything happens in the canvas, so `render()` returns a finished picture. A coloured shape is drawn with `print()`: its fill shifted by `S.reg` (0.42 by 0.3 vmin, up and to the left), then its line where the drawing really is, `S.lw` thick (0.2 vmin, never under 1.4 px). Grounds are `field()`: a flat colour worked over with dry-brush strokes a shade lighter and darker, long and slanted, few enough to stay calm. The cast is drawn on the rig of `kit/rig.js` by `kit/cast.js`; places and the things that carry words are in `kit/world.js`; `kit/show.js` holds what the blocks share.

## Shapes, line and light

Shapes are cut, not modelled: straight sides, sharp corners, a tilt here and there; the soft ones are the atomic age's kidneys, boomerangs, ovals and four- and six-point starbursts with a bead on each ray. One thin line for everything, a warm brown-black, drawn beside the colour rather than around it, and broken where a shape stops (Wendell's nose breaks his face's outline). There is no shading on the cast and no light in the round: light is a flat shape of a paler colour, a cone under a bulb, a beam from the projector, a slanted band across a wall. Grounds carry the texture; figures and signs stay flat. Scenery is sparse and placed per layout so that heads sit on calm colour: the clock, the window, a tree, a frame or a stamp never stands behind a face.

## People, places and things

The cast is this preset's own; no character of any studio is drawn or suggested.

- **Vera**, the teacher (about 89 units tall, a long neck and long shins): head and jaw cut at angles, almond eyes with a flick of lash, thin arched brows, a small triangle nose, tomato lips; the bob flips out on both sides; cat-eye glasses in tomato; a Peter Pan collar, a teal bodice, a mustard belt with a buckle, an A-line skirt with aqua dots and pleats below the knee. At rest the near fist is on her hip and the far hand holds the pointer, its tip up. The pointer is her tool: she taps the board, the screen and the rows of the chart with its tip, and the elbow bends so the tip lands where she means.
- **Wendell**, the pupil (about 67 units): a square head almost without a neck, dot eyes, thick brows that do his thinking, a wedge nose, a half-moon ear with a fold, the rust flat-top; a pear-shaped cardigan with buttons and a pocket, a white shirt and a teal tie, olive trousers, big shoes with a sole. In a take his hair lifts off his head with lines beside it.

Both have the faces `neutral`, `smile`, `happy`, `laugh`, `surprised`, `shock`, `angry`, `sad`, `worried`, `determined`, `smug`, `thinking` and `wince` and four speech mouths, and act through `act()` (the rig's `perform()` with the character's resting pose, held on threes): `stand`, `walk`, `point`, `wave`, `cheer`, `present`, `gesture`, `shrug`, `think`, `nod`, `look`, `take`, `surprise`, `shock`, `laugh`, `slump`, `resolve`, `idea`, `hop`, `bow`, `pockets`, `hold`, `face`.

Places: the **classroom** (an aqua wall with a slanted band of light, a mustard floor in perspective, a green blackboard in a wooden frame with chalk dust, a tray, chalk and an eraser, the starburst clock, a window onto a lollipop tree, a potted sansevieria); the **projection room** (navy walls, a pull-down screen on a wooden roller with a pull ring, the beam from a lens at the edge of the frame, the heads of the audience in silhouette, a flat-top and a ponytail with a bow); the **town** (a pink sky, a mustard sun, flat clouds, olive hills, tilted houses with chimneys, cone and lollipop trees, a pavement and a road with dashes, the roadside sign on its pole: a cream panel with a tomato rule, a teal boomerang, a star on a stalk and a row of bulbs that chase); the two **rooms** of the wrong and right way (a gloomy navy room with a bare bulb and a crooked frame; a bright aqua room with a window and a plant). Things that carry words: the blackboard, the crooked title card with teal rules, ribbons with swallow tails, the starred number badge, the projected slide with numbered discs, the pinned chart sheet with its band, the roadside sign, the banners of the two ways, the "Ende" oval. Pictograms for the chart: person, house, car, coin, tree, drop, bolt, book, heart, clock, phone, all drawn in the same cut shapes.

## Type

Two faces. Jost (bundled with the runtime, 500 and 700) is the geometric sans of the era's titles and manuals: titles and places in bold capitals (`.title`, `.display`), with a faint ink shadow; signs, the slide and the chart in medium (`.sign`); headers in tracked medium capitals (`.label`); chalk on the board in cream (`.board`). Damion (SIL OFL 1.1, shipped as WOFF2 in latin and latin-ext, umlauts and ß included) is the brush script of kickers, banners and the last word (`.script`). The `*word*` is tomato on cream, mustard in chalk and on coloured ribbons, teal in script. Title capitals hop: each letter sits a little off the line, turned a few degrees, in tomato, teal, navy or ink. Lines are broken as evenly as their widths allow and measured with the font (`kit/letter.js`); `fitBox()` shrinks a text until it fits its board, card or sign. Sizes in vmin: titles 9.6 to 13, kickers 5.4 to 7.4, the place 7.6 to 10.5, the board 8.4 to 9.6, the slide 5.2 to 6.4 with headers of 3.6 to 4.6, the two ways 4.6 to 5.8, the chart's labels 4.1 to 4.8, the number's ribbon 4.4 to 6.2, the outro's last word 22 to 30.

## Motion

Timing, written down:

- **Threes.** The cast acts on threes, 8 drawings a second; a pose is held, then the next drawing is a new pose, with a tenth of a second in and a little more out of each beat. Mouths read the letters at 14 to 16 a second and change on threes; blinks too.
- **The snap.** Things arrive the way limited animation makes them arrive: nothing, then one drawing a size too big, then one a hair small, then the hold (`snap()`, 0.125 s a drawing). Badges, the oval, stamps, chart pictograms and the number land like this; nothing slides or eases into place.
- **The pointer.** It anticipates for a drawing, strikes, and settles; the hand keeps the stick through the anticipation, and the tip lands on the target (the board's margin, a disc on the slide, the space before a label). A tap of chalk dust where it touches the board, for half a second. Where the target is out of reach above her (the board and the chart in 9:16 and 1:1) the pointer is raised at a slant toward it, never straight up, and at the chart she looks up and talks the rows through with her free hand instead.
- **Talking.** The board writes itself word by word while Vera says the sentence, at 14 letters a second from 0.5 s; the free hand beats time; the listener reacts when the line is done (an idea pops as a mustard star beside his head).
- **The take**, Wendell's: on the number's landing his eyes pop, his hair lifts off his head with lines beside it, and he holds it for about a second and a half.
- **The count.** The number counts from 0.35 s to 1.6 s, its digits changing on threes, and lands with the snap and a ring of twinkles; the ribbon snaps in at 0.2 s.
- **Steps.** One step every `gap` (1.8 s), the first at 0.55 s: the projector jumps a frame (the slide shifts and settles) with a flash, the disc turns tomato, the line appears, and Vera taps it.
- **Walking.** Wendell walks on threes, 15 units a stride, a step every 0.75 s; the feet are planted for as long as the drawing is held. He stops under the sign, looks up and presents it.
- **The two ways.** The wrong way is stamped no at 1.0 s and the right way yes at 2.6 s, each stamp one drawing too big with a starburst of a flash; Wendell shrugs and slumps on the wrong side, cheers and presents on the right.
- **Decor.** Starbursts and the sun's rays turn a step a drawing, on threes; twinkles flash in four phases; the clock's hands move on threes; the sign's bulbs chase; dust is new twelve times a second, with a hair now and then.
- **Entrances and exits.** The title is complete on its first frame and its capitals hop in turn from 0.3 s, again at 3.5 s. Blocks open on their place. The exit (`out`, 0 = hold to the cut): four colour fields, mustard, tomato, teal and cream, slide in from the right with slanted brushed edges over 0.6 s on twos (on the outro's tomato ground the fields are mustard, teal, navy and cream); the lettering is clipped to what is still uncovered.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening, whole from the first frame: a mustard ground with a tomato sun, boomerangs and starbursts, the title in hopping capitals on a crooked cream card, the kicker in brush script; Vera points at the card, Wendell waves from a teal kidney and hops | `kicker`, `title`, `cast`, `out` |
| `blocks/statement.html` | One sentence on the blackboard, written on as Vera says it while her pointer taps the margin; the listener reacts when it is done (an idea by default) | `text`, `who`, `face`, `listener`, `react`, `out` |
| `blocks/number.html` | A number on a starred badge over turning rays: it counts up, snaps, and Wendell does the take; what it counts on a tomato ribbon | `value`, `from`, `decimals`, `prefix`, `suffix`, `label`, `who`, `out` |
| `blocks/steps.html` | Three or four steps projected in a dark room: a header and numbered lines on the pull-down screen, one per jump of the projector, Vera tapping each, two heads in the audience | `title`, `step1`–`step4`, `who`, `gap`, `out` |
| `blocks/place.html` | Where we go: a town street under a roadside sign with the place in capitals and a kicker in script; Wendell walks in, stops and looks up | `kicker`, `place`, `who`, `out` |
| `blocks/chart.html` | Up to five values as rows of pictograms on a sheet pinned to the classroom wall, one pictogram a unit (part of one for the rest), one size for every row, labels and values beside; Vera taps each row (in 9:16 and 1:1 she talks them through), the listener reacts to the last | `kicker`, `caption`, `values`, `labels`, `icon`, `unit`, `decimals`, `who`, `listener`, `react`, `out` |
| `blocks/rightway.html` | Signature: the wrong way and the right way, two rooms side by side (stacked in 9:16) under a tomato and a teal banner, each with its line on a card; stamped no and yes while Wendell slumps, then cheers | `wrongTitle`, `wrong`, `rightTitle`, `right`, `who`, `out` |
| `blocks/outro.html` | The sign-off: a tomato ground with boomerangs, "Ende" in brush script on a cream oval that snaps in, the last line on a teal ribbon; Vera bows and waves, Wendell waves and hops | `title`, `sub`, `cast`, `out` |

## Kit

| File | What it holds |
| --- | --- |
| `kit/paper.js` | The medium: `PAL`, `stage()` (`S.begin`, `S.plate`, `S.draw`, `S.end` with dust, the wipe and the paper), `print`, `line`, `field`, `roughRect`, `kidney`, `boomerang`, `starburst`, `twinkle`, `twinkles`, `rays`, `zips`, `wipeOf`, `uncovered`; helpers `path`, `poly`, `circle`, `oval`, `rect`, `rounded`, `rgb`, `rgba`, `mix`, `shade`, `tint`, `rng`, `canvas`, `cached`, `at` |
| `kit/rig.js` | The skeleton and the acting: `perform`, `ACTIONS`, `FACE`, `REST`, `BUILD`, `skeleton`, `reach`, `aim`, `mixPose`, `blinkAt`, `speech`, `speechLength`, `walkSpeed`, `held`, `drawingAt`, `E`, `hash` |
| `kit/cast.js` | The cast in this medium: `CAST` (vera, wendell: builds, faces, colours, resting poses, Vera's pointer), `castOf`, `buildOf`, `heightOf`, `drawToon`, `faceOf`, `tipOf` (where the pointer's tip is) |
| `kit/world.js` | Places: `classroom`, `blackboard`, `windowView`, `clock`, `plant`, `screenRoom`, `audience`, `beam`, `town`, `house`, `lollipop`, `cone`, `cloud`; things that carry words: `card`, `banner`, `pinnedSheet`, `googie` (the roadside sign), `disc`, `stamp`; `icon` and `ICONS` |
| `kit/show.js` | What every block shares: `filmOf`, `OUT`, `act`, `tipLength`, `whoOf`, `castList`, `snap`, `slide`, `fitBox`, `ride`, `writeOn`, `hopLetters`, `exitWipe`, `lettering`, `walkTo` |
| `kit/letter.js` | The lettering: `setLines`, `setDisplay` (with spans for words and letters), `words`, `balance`, `breakLines`, `wordTimes`, `setText`, `capOf` |
| `kit/kit.js` | The shared scene helpers: `fontsReady` (Jost and Damion), `once`, `count` and the rest of the common set |
| `kit/theme.css` | The tokens, Damion, `.film`, `.type`, `.slide`, `.sign`, `.board`, `.title`, `.display`, `.script`, `.label`, `.light` |
| `kit/fonts/` | Damion (latin, latin-ext) and its licence |

## Don't

- No gradients, soft shadows, rim light or 3D; light is a flat shape, and the cast is never shaded.
- No fill that sits exactly inside its line; the print is always a little off, and always by the same `S.reg`.
- No characters of any studio and no look-alikes: no short bald squinter, no big-headed boy, no family of the future or the Stone Age, no turtle, no electric mascot, no thirties mouse, cat or sailor, no mug for a head. New characters are as much their own as Vera and Wendell.
- No real product, logo, brand or interface on the board, the slide, a sign or a sheet; the router is a box of shapes, the phone a pictogram.
- No smooth motion on the cast: no easing on ones, no slides; poses hold and snap on threes.
- Nothing busy behind a head: no clock, window, tree, post, frame or stamp behind a face, and no hand cut by the frame's edge.
- Don't open the title on a blank ground: its first frame is the poster.
- No `Math.random`, clocks or CSS animations, and no CSS SVG filters: texture, dust and grain come from the drawing number and are drawn in the canvas.

## Pitfalls actually hit

- `clip-path: inset()` on a line of the slide was measured from the line's own box, so every step vanished; the slide is a wrapper with `overflow: hidden` and the lines are placed inside it.
- The pointer disappeared for a drawing at the start of every tap, because the pointing pose opened the hand before the strike; the hand keeps what it holds until the strike.
- With a straight arm the pointer overshot its target and crossed the words; `point` now bends the elbow so the tip lands on the target (`tip`), and the targets are the board's margin, the discs and the space before a label.
- On the mustard title ground Wendell's mustard cardigan disappeared; he stands in front of a big teal kidney.
- Wendell's ear, drawn as a circle on the side of his face, read as a monocle; it is a half-moon at the back of the head with a fold. Vera's first glasses read as a red mask; the frames are thinner and smaller.
- The first dry brush looked like rain; the strokes are fewer, broader and fainter.
- The board's sentence did not write on because it had no word spans (`spans: true`); a ribbon's label overflowed because it was measured in lower case (`upper: true`).
- An idea star sat on the edge of the board, a picture rail ran into the clock, the town's trees and the sign's pole stood behind Wendell's head, the bulb's cone and a frame met his hair in the wrong way's room; all are placed per block and format now.
- In 9:16 and 1:1 Vera's pointer stood straight up out of her head when she pointed at a card, the board or the chart above her; she points at the card's lower edge, at a slant toward the board's lower half (the tip in the air below it), on the slide she stands on the right and turns, and at the chart she talks with her free hand.
- In the outro's bow the sweeping hand let go of the pointer for a second and her head dipped into the oval; she bows less deeply and keeps her hands (`bow` with `keep`), and the oval is smaller.
- Wendell's start flung his arms out sideways into the chart's edge and out of the frame; his hands now go up beside his head. His cheer on the right way's side reached the banner; there his arms go up in a V.
- The right way's stamp landed on the plant and the presenting hand touched the window; the plant stands in the far corner and the window is higher and further over (in 1:1 the wrong way's crooked frame is left out: the panel has no room for it beside the head).
- The exit's tomato field vanished into the outro's tomato ground; the outro passes its own colours to the wipe.
- The number's take covered its own ribbon in 9:16; the badge and ribbon are higher and Wendell smaller.
- The roadside sign's boomerang was cut by the top of the frame and its star left the picture; the boomerang is smaller and lower, the star kept inside.
- The chart's default values made one pictogram stand for two devices while the caption said one; the defaults fit one to one. The pictograms were then sized row by row, so the longest row had the smallest symbols and the rows no longer compared by length; one size is set by the longest row for all of them, and when that would be too small every row wraps at the same count onto a second line.

## Lineage

Inspired by the Mid-century Cartoon style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
