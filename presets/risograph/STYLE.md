# risograph: art direction

Animation printed the way a risograph prints: two or three translucent spot inks on warm uncoated paper, each from its own plate, a few pixels out of register. Flat shapes, halftone dots and grainy gradients; where two inks cross they make a third colour. Small people in big flat landscapes, towns and rooms; type printed as ink, often twice.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Use the paper as a plate

Start with a silhouette against two overlapping inks. Let the third ink turn a sunlit hillside violet. For a close subject, cut the paper back through one part of it, as in the wings of `bee(P, { x, y, scale, time })` in `kit/motifs.js`. Its `scale` is about half the body length. For a dance, move the centre in a figure eight using `Math.sin(t)` horizontally and `Math.sin(2*t)` vertically. Inspect the knockout edge after the plates shift.

## The frame test

Pause any frame. It must pass for a scan of a real riso print: paper visible somewhere, every colour one ink, a tint of one ink, or inks on top of each other, dots or grain you can see at full size, edges that are slightly uneven, and at least one place where the plates do not quite line up. A frame that looks like flat vector art with a texture laid over it fails. So does a frame that is mostly empty paper by accident: a riso sheet is designed to its edges, like the stills in `references/`.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f4eee2` | Warm uncoated stock. The fourth colour: highlights, clouds, windows, gaps between shapes. Never pure white. |
| `--ink-key` | `#0078bf` | Plate 1, blue. Carries every silhouette and most type on its own. |
| `--ink-accent` | `#ff48b0` | Plate 2, fluorescent pink. The accent: the one word, the one bar, the sun. |
| `--ink-light` | `#ffe800` | Plate 3, yellow. Grounds, skies, light, highlighter strokes. |

Overprints (recipes in `kit/riso.js` `R`): key + accent = deep violet, key + light = green, accent + light = orange-red, all three = near-black. Use them on purpose, as colours of their own: green hills, a violet shadow, an orange sunset band.

Other ink sets that mix well are in `INK_SETS` (`harbour`, `orchard`, `meadow`, `dusk`). A film uses one set throughout; change the three `--ink-*` tokens in `kit/theme.css` and nothing else.

## The medium, and how the kit makes it

A scene draws ink densities, not colours. `press()` gives each scene a plate canvas whose red, green and blue channels hold plates 1, 2 and 3 (0 = paper, 1 = solid). A WebGL2 shader prints the plates onto paper every frame:

- **Recipes.** Every fill is a recipe `[key, accent, light]`: `R.key`, `R.keyLight`, `tint(R.accent, 0.5)`. Drawing a recipe normally knocks out what is under it (the shape is printed alone). Drawing inside `P.over()` adds ink instead: that is an overprint.
- **Dots.** Tints print as amplitude halftone: each plate on its own screen angle (15°, 75°, 0°), 6.5 px period at 1080p. Dots on two plates form rosettes.
- **Grain.** Anything drawn inside `P.grain()` prints as a stochastic grain screen instead of dots: skies, glows, shadows, smoke and skin. Grain gradients are riso's own; the dots of two plates on top of each other are not smooth enough for a face.
- **Ink.** Solid areas are never flat: density mottles, rollers leave faint streaks, ink gains at edges, and small clusters of the paper show through where the drum ran dry. Paper has fibre and the odd inclusion.
- **Registration.** Plates 2 and 3 sit 1–3 px off plate 1 and turn by a hair; each scene seeds its own offsets. `kicks` jolt them apart on an accent and they settle in a quarter second. A figure drawn with `person()` gets a paper halo (trap) so the offset reads as print, not as a bug.
- **Type is ink too.** HTML text sits in `.ink`, which multiplies with the sheet, so blue type over a yellow shape prints green. `.printed` gives it the same uneven density and starved specks as the plates. `typeOn()` moves type with its plate's registration and rolls it in with that plate.
- **The press runs.** Plates arrive one after another from the left, the order a printer runs them (light, accent, key), each as a roller edge crossing the sheet (`inking()`). They lift off in reverse at the exit, key first.

## Shapes, line and light

- Flat filled shapes with no outlines. Lines exist only as things: a path, a mast, a rope, a rail, a horizon rule.
- At most one tint per area. A shape is a solid, two or three solids overprinted, or one solid with one tint. Two tints on one area moiré into mud.
- Light is paper. A lit window, a cloud, a path, the shine on water are knocked out to paper. Glow is a grain gradient of the light ink, overprinted (`glow()`), and only for real light: the sun, a lamp.
- Shadow is more key: `shadeInk()` or an overprint of a key tint on the side away from the light.
- Depth comes from tint: far things in lighter tints of fewer plates, near things in solids and overprints.

## People, places and things

- **People** are small and act: walk, carry, point, wave, sit. Build them with `person()`: tapered limbs, a shaped torso, hair styles, skin in grain (`SKIN`), clothes from `CLOTH`. A figure stands 9–17 vmin tall in a landscape and gets eyes and blush from 6.5 vmin up. They are original people, never a known character.
- **Places** are wide and layered: a grain sky, far hills or a skyline in a light key overprint, a middle ground (a town in terraces with `street()`, trees, a field with `hills()`), and a foreground (a quay, flowers, a pier) that is the darkest and most solid. Far houses use `detail: 0.4`: plain windows, no crosses.
- **Things** are simple and bold: boats, lamps, crates, a tram, a phone, a cup. A hero object gets 3–5 details in paper and overprint, nothing finer than 0.3 vmin.
- **Print furniture** belongs to the sheet: registration marks, crop marks around a printed panel, a colour bar. One or two per frame, at the edges.

## Type and labels

- Archivo (bundled, OFL), set expanded and heavy: headlines 860 weight at 122–125 % width, statements 800 at 112 %, kickers 760 at 118 % with 0.16 em tracking in capitals.
- Sizes: title up to 16 vmin, statement 9–10.5 vmin, captions 6–7.5 vmin, labels 3–4.4 vmin, the smallest text (sources, units) 2 vmin. Everything readable at 1080p.
- Type is key ink, emphasis (`*word*`) is accent. Big lines get a **double hit**: a second print in the accent, offset 0.5–1.2 vmin, so the overlap goes violet and a pink edge shows.
- Type over a picture sits on paper: a pasted label (`knockout()` or a paper rect with an offset light-ink shadow) or a signpost board. Never put small type on a halftone.
- A highlighter is a stroke of the light ink under an accent word, drawn on after the type has printed.

## Motion

- The camera moves on ones: slow drifts and pushes (at most 1–2 % of the frame per second), layers at different depths for parallax (`P.camera({depth})`).
- Characters, birds, flags, water and smoke act on twos (`twos(time)`, 12 drawings a second), like printed animation.
- The medium moves: plates roll in with a visible roller edge, kick out of register on an accent (`kicks`), drift a little in long holds (`drift`), and lift off at the exit. Water reflects the plates above it with each plate swaying on its own phase (`print({water})`).
- Entrances are the press inking the sheet; exits are the plates lifting off. No fades of the whole frame, no slides of whole layouts.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state carried between frames. Grain and boil change 12 times a second, seeded by the time rounded to that step.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a zine cover, title double-hit beside (16:9) or above a printed picture | `kicker`, `title`, `out` |
| `blocks/statement.html` | One key sentence, very big, overprinting a striped sun of the light ink | `kicker`, `text`, `out` |
| `blocks/number.html` | One number counting up, double-hit, beside a dial that fills; a ten-step scale | `value`, `decimals`, `prefix`, `suffix`, `label`, `source`, `dial`, `out` |
| `blocks/steps.html` | A process: a walker climbs a path, each signpost flips up its step | `caption`, `step1`–`step4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Up to eight values as bars on a key band, labels reversed out, a sun behind the highlight | `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `out` |
| `blocks/overlap.html` | Signature: two things as discs of two inks; where they meet, the overprint holds the point | `caption`, `left`, `right`, `both`, `meet`, `out` |
| `blocks/place.html` | A place, fully dressed: harbour town, water, boats, people on the quay, a drifting camera | `name`, `detail`, `out` |
| `blocks/outro.html` | The back cover: the closing line double-hit over a printed sunset panel | `line`, `sign`, `out` |

`out` is the second at which the plates lift off (0 holds to the cut). Set it a little before the clip ends. Copy a block into `scenes/` and change it freely: its picture is an example of the medium, not a template to repeat.

## Kit

| File | What it holds |
| --- | --- |
| `kit/riso.js` | The press: `press()`, recipes `R`, `tint`, `shadeInk`, `steps`, `INK_SETS`; drawing `rect`, `rrect`, `circle`, `ellipse`, `poly`, `blob`, `line`, `curve`, `bands`, `reach`; `P.over`, `P.grain`, `P.layer`, `P.camera`, `P.print`; motion `twos`, `kickAt`, `inking`; type `inkGrain`, `typeOn`, `roll`, `doubleHit`, `knockout` |
| `kit/motifs.js` | Builders that draw into a press and return their box: `sky`, `glow`, `sun`, `cloud`, `birds`, `hills`, `mountains`, `rows`, `tree`, `plant`, `flowers`, `bee`, `house`, `street`, `skyline`, `lighthouse`, `water`, `pier`, `boat`, `tram`, `car`, `streetLamp`, `person` (with `SKIN`, `HAIR`, `CLOTH`), `table`, `laptop`, `cup`, `books`, `lamp`, `phone`, `coin`, `globe`, `gear`, `parcel`, `bars`, `dotField`, `regMark`, `cropMarks`, `colorBar` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `between`, `ease`, `splitWords` (keeps punctuation on its word), `fitText`, `count`, `markup` |
| `kit/theme.css` | Ink and paper tokens, Archivo, `.ink`, `.printed`, `.headline`, `.statement`, `.kicker`, `.label`, `.small` |

A new scene: `const P = press(canvas, {width, height, seed})` once; every frame `P.begin()`, draw, `P.print({time, sweep, gate, kicks})`, then `typeOn()` for each text. Give every scene its own `seed`.

## Don't

- No colour that is not one of the three inks, a tint of one, or their overprints. No black, no grey, no pure white.
- No CSS gradients, shadows, blurs or opacity fades on pictures. Softness is grain.
- No outlines around shapes, no strokes on type.
- No two tints on one area; no small type on dots or grain.
- No perfectly registered frame and no registration so loose that shapes double. 1–3 px, kicks to about 11 px.
- No smooth 60 fps character motion; act on twos.
- No real people, logos, brands or known characters; no copies of real posters or prints.

## Pitfalls

- `fitText` measured `scrollWidth` (a whole number) against a fractional width and shrank every line to its minimum. The kit's version allows a pixel; keep it if you copy the kit.
- A comma after an accent word wrapped to the next line on its own. `splitWords` now glues punctuation to the word before it.
- A grain glow on bare paper reads as dust. Use glows over a printed area, or not at all.
- Step labels on the green hill were unreadable: blue type multiplied into the halftone. Labels now sit on paper boards.
- Skin in dots looked like a rash and skin in two-plate grain looked like confetti. Skin prints in grain with the plates' grain cells correlated.
- Halftone frames compress badly: a 1280 px JPEG of the harbour was 535 KB at quality 92. Preview and reference stills are softened by under a pixel before encoding.
- Houses at the far side of a harbour drawn at full scale dwarfed the people on the quay. Scale terraces down with distance (0.3–0.5).

## Lineage

Inspired by the Risograph style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/riso.js` adapt its MIT code.
