# double-exposure: art direction

Two photographs on one frame of black-and-white film. The camera first takes a figure against a white sky, a woman's profile, a stag, a howling wolf, cranes in flight, so the figure is a dark shape and everything around it is burnt out. Then the film is wound back and a place is taken on top: a valley with a lake, a city across a river at dusk. Light adds up on the negative, so the place prints only where the first picture left the film dark: inside the figure there is a whole landscape, outside it nothing but a faint ghost, and where the place has its own bright sky the figure's edge dissolves into it. The print is silver on warm paper, cool in the shadows, grainy in the middle tones, weaving a little in the gate, with dust and the odd hair; the only colour is light, a lit window, a low sun, a lamp. Type is a literary serif that develops on the paper like the picture does. For quiet, reflective films about memory and belonging, places and homes, nature and the seasons, migration, people and what shapes them.

It is a photograph inside a figure. The silhouettes of `silhouette-rhythm` are flat black on flat colour fields and cut on the beat; the shadow play (`shadow-puppet`) is lamp light through dyed hide on a glowing cloth. Here no figure is ever just black: it is a window onto a second, continuous-tone photograph, the whole frame is a grey-scale film print with grain and halation, nothing cuts on a beat, and pictures develop slowly out of the white. Take `double-exposure` for memory, place and mood; `silhouette-rhythm` for sport and tempo; `shadow-puppet` for told tales.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Compose both exposures together

Place the horizon in the narrow part of the neck and reserve the broad skull for sky. Set `hz`, `sun`, `sunY` and `cabin` in `valley` together. Watch the window and the landing stage as the head lifts. They should stay inside the silhouette while one bird breaks the contour. If the moving oar competes with the mouth, pass `boat: false`. Check the nose and chin at thumbnail size.

## The frame test

Pause any frame. It must pass for a still from a black-and-white print of a film shot twice on the same negative: a pale, warm paper sky; one dark figure whose inside is a second photograph with its own depth (ranges paling into mist, a dark forest, water mirroring it, a city's windows); a faint ghost of that place on the sky around the figure; the figure's top or edge melting where the place is bright; grain alive in the middle tones, a slightly soft lens, a glow where highlights meet dark (halation), a vignette, a speck of dust. One warm light at most, small: a window, a sun, a moon's halo, a lit row of windows. Words stand on the bright sky in dark ink, set in a serif, sharp once developed. A frame fails if a figure is flat black or an outline, if a figure is so pale it vanishes, if the inside of a figure is an unrelated pattern or texture instead of a place with depth, if the grain is frozen or missing, if anything is saturated or a second colour appears, if a face has features drawn in, if words stand over a figure, or if the smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f2ebde` | The burnt-out sky of the first exposure, the print's white; type in the dark projection room |
| `--haze` | `#d9d3c8` | Far ranges and mist |
| `--silver` | `#9a9890` | The middle grey of the print |
| `--slate` | `#4b5058` | Near forest and water |
| `--ink` | `#15181d` | The print's black, the silhouette's darkest, the type |
| `--lamp` | `#f0a04b` | The only colour: light from a window, a low sun, a lamp; the warm rule under a winning figure |
| `--lamp-core` | `#ffe2b0` | The hot middle of that light |
| `--font` | Cormorant Garamond | Titles, sentences, labels, figures |
| `--label` | Jost | Kickers in spaced capitals |

Scenes draw in greys (`grey(v)`, 0 black to 1 white) and the print maps them: shadows toward `#121519`, middle grey `#7f7f7b`, highlights toward the paper. Colour survives the print only where it is warm (red above blue), so anything drawn in `--lamp` stays amber and everything else turns silver. Keep the warm light small: one window, one sun, a row of windows, never a wash.

## The medium, and how the kit makes it

- **Two exposures.** `new Film(canvas, {width, height, seed})` in `kit/film.js` holds the frame. Per frame: `film.begin(time)`, then `film.first(g => …)` draws the first exposure (a bright sky, `firstSky(g, W, H, {top, bottom})`, and the dark figure, `silhouette(g, S, {tone, fade})`), `film.second(b => …, {weight})` draws the place onto a black frame and adds it to the first with a screen blend, `1 - (1 - a)(1 - b)`: the light of both exposures adding up as on the negative. `weight` is how long the second exposure was: start at 0.7–0.8 and let it reach 1 in the first second, so the place is still printing into the figure as the scene opens. `mode: 'matte'` with a `mask` prints the place only inside a shape, for the rare picture whose ground is dark.
- **Over the exposures.** `film.over(g => …)` draws what was never on the negative: the printed type, rules, a numeral.
- **The print.** `film.print({…})` is one WebGL2 pass: the frame weaves in the gate (a slow drift plus the claw's jolt), the lens is a little soft, highlights spread into the darks around them (`hal`, halation, from mip levels of the frame), the exposure flickers by a few percent, a gamma and an S-curve roll the whites off to the paper and keep a lifted black, grain (two scales, hashed per pixel and per exposure) sits mostly in the middle tones, a vignette darkens the corners, warm colour survives, and `white` or `black` fade the print toward the paper or to black. Before the pass `dust` lays specks on the frame (mostly white, as on a print from a dirty negative), a hair caught in the gate for about a second, and now and then a fine scratch running for a few seconds. Grain, weave, flicker and dust change twelve times a second (`exposureAt(time)`).
- **Subjects.** `kit/subjects.js`: `outline(kind, {x, y, h, flip, rotate, …}, time)` returns the figure as one path built from masses and limbs, so it can breathe and move: `bust` (head and shoulders in profile, `hair: 'bun'` or `'short'`, `lift` raises the chin), `stag` (standing alert, antlers with brow, bez and trez tines and a crown, `lift` raises the head; it breathes and flicks an ear), `wolf` (sitting, `howl` 0–1 throws the head back and opens the jaw), `crane` (in flight from the side and a little below, `phase` sets the wings, the hand folding on the up-stroke). `silhouette()` paints it a touch lighter at the top where the sky wraps it; `fade` dissolves its bottom into the sky. `flock()` draws a few birds into both exposures.
- **Places.** `kit/places.js` builds places as planes with parallax, painted once per size and drawn per frame with `place.draw(g, time, {pan, rise, zoom})`: `valley(W, H, {hz, hour, sun, sunY, cabin, boat, peaks, tall})` (sky and sun, three ranges with shaded faces paling into mist, a dark spruce forest with tall trees rising out of it, a lake mirroring everything with ripples and glitter, a cabin with a lit window and smoke, a boat and its wake, reeds; `hour` is `'morning'`, `'dusk'` or `'night'` with a moon and stars) and `city(W, H, {hz, bridge, sky, scale})` (a skyline in haze, towers with window grids, a bridge with lamps and passing car lights, the river; `place.lit` 0–1 switches the windows on).
- **Type.** `kit/type.js` sets type with canvas metrics and prints it into the frame so it takes the grain and weave: `setType({text, x, top, w, max, lines, …})` fits it, `*word*` in italic; `printType(g, T, time, {at, dur, stagger, out})` develops it line by line, soft and pale first, sharpening; `setNumber(str, show, …)` sets figures in fixed slots so a count does not jitter; `ghost(el, T)` lays the transparent HTML stand-in (`.ghost`, `data-prop`) over it for Studio; `typeBox()` gives the actor; `rule()` draws a hairline.

## Shapes, light and the two exposures

- Plan every picture as two pictures. The first: what is dark, where it stands, how much bright sky is around it. The second: what the place puts where the figure is. They must be planned together, because the second only shows inside the first.
- Put the place's darks where the figure is. Inside a silhouette you see whatever the place has there: its forest, its ranges, its water, its buildings print strongly; its bright sky burns the figure away. A figure standing in front of the place's sky vanishes. Raise or lower the place's horizon (`hz`), raise its ranges (`peaks`), stand its tallest trees (`tall`) under the figure, or use a dusk or night place, until the figure reads.
- Let the place's bright parts eat the figure's top on purpose: a head that melts into a misty sky, antlers paling into the sun. It is the medium's signature, as long as the figure's outline still reads below it.
- A figure is one simple, readable shape seen side-on: a profile, a standing animal, a bird with its wings spread. Its outline carries everything; nothing is drawn inside it (no eye, no ear rim, no fur), because the inside belongs to the place.
- The light: one warm source per picture, placed inside the figure when it can be (a sun in a head, a moon in a wolf's chest, a lit window in a shoulder). The halation makes it glow.
- Depth inside the figure: far ranges pale and soft, near ones darker, a forest edge as a hard dark line, water mirroring and darkening toward us. A flat second picture makes a flat figure.
- The sky of the first exposure stays bright, about 0.86–0.95 grey: a darker first sky muddies the ghost and dulls the whole print.

## People, places and things

- People are profiles: a head and shoulders turned to the side, generic, built from the kit's outline (never traced from a photograph, never a real person, never features drawn in). Two people face each other for a comparison. A figure's hair is gathered or short; long loose strands read as wires and are left out.
- Animals stand as their own silhouettes: a stag on a pale meadow, a wolf howling on a ledge of rock, cranes crossing the sky. Each one lives: breath, an ear, a head lifting, wings beating.
- Places are landscapes with depth and a little life (mist moving along the ranges, smoke from a chimney, a boat's wake, birds, the glitter of the sun or moon on water) and a city at dusk whose windows come on. Invent every place; no known skyline, landmark or building.
- Figures of a topic become exposures. A number is set in huge figures that are windows onto a city at dusk, its windows lighting as it counts. A comparison is two faces, each carrying its own place, the figure under each. Steps are a chronophotograph: a crane crossing the plate, one more exposure of it left standing at each step. The signature block shows the trick itself: two projectors in a dark room, the figure and the place side by side, swinging together until their light adds up into one picture.

## Type

- Cormorant Garamond (bundled, OFL), weight 500, for titles, sentences, captions, labels and the closing line; its italic for the marked word (`*word*`). Figures are set from the same face's lining figures (`'Cormorant Figures'`, a renamed subset bundled with it, because the face's default figures are old style), 600–700. Kickers and step numerals of the signature are Jost 500 (bundled with the app) in spaced capitals. The main face follows the film's font when the user picks another one in Studio.
- Type is ink on the bright sky: `--ink` for titles and sentences, a slightly lighter `#2a2d31` for kickers and details; in the dark projection room `--paper`.
- Sizes in vmin: titles 7.8–11, statements 6.6–8.4, place names 8.4–9.6, captions 5.4–7.6, the closing line 7.4–9.2, figures up to 50; labels and details 3.4–4.6, kickers 2.1–2.3, never under 1.6.
- Keep 7 vmin clear at the edges, and keep words off the figure: they stand in the sky beside it, above it or under it, never over the place inside it.

## Motion

- Pictures develop. The first frame is already a picture (the second exposure at 70–80 %, a trace of the developer's white over the print) and in the first second the place prints fully into the figure and the white clears. Type arrives soft and pale and sharpens over about a second, one line after the other; titles start developing before the clip, so the first frame already shows them half there.
- Figures live slowly: a chin lifts, a stag raises its head and flicks an ear, a wolf fills its chest and howls, cranes beat their wings. Places live inside them: mist drifts, smoke rises, a boat crosses, glitter moves, birds cross both exposures.
- The camera creeps in by 2–4 % over a scene; the place inside drifts by a different amount than the figure (`pan`), so the two exposures visibly slide over each other.
- The film lives at twelve a second: grain, weave, flicker and dust change on every exposure; a hair stays for about a second, a scratch for a few.
- Leaving: with `out`, the type fades back into the paper and the print fades to its white (the outro to black). With `out` 0 everything holds to the cut.
- Every scene is a pure function of time and seed: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a woman's profile against the white sky with a valley in the morning inside it, ranges and mist in her head, the sun at her temple, a cabin with a lit window at her throat, the lake in her shoulders; a flock leaves her hair for the open sky; the title develops beside her | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence beside a stag standing on a pale meadow, a valley at dusk inside it with the low sun warm in its neck, the forest along its flank, the lake in its legs; it lifts its head as the sentence develops | `kicker`, `text`, `out` |
| `blocks/number.html` | A figure in huge serif figures that are windows onto a city at dusk; the windows light up as it counts; the unit beside it and a label under it | `value`, `decimals`, `prefix`, `suffix`, `label`, `out` |
| `blocks/steps.html` | Three or four steps as a chronophotograph: a crane flies across and every step leaves one more exposure of it standing, its wings further through the beat; a dusk forest prints inside the birds; each step's words develop under its exposure | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/compare.html` | Two values as two faces in profile looking at each other, a city at dusk inside one, a valley inside the other, their shoulders dissolving into the paper; label and counting figure under each, a warm rule under the larger | `caption`, `leftLabel`, `leftValue`, `rightLabel`, `rightValue`, `unit`, `decimals`, `out` |
| `blocks/place.html` | A place on its own, the whole frame: the valley in the morning printed at full strength, a faint profile of light laid over it like a face reflected in a window; mist, smoke, a boat, birds; the name over the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/exposure.html` | Signature: two projectors in a dark room throw the first exposure (a profile on white) and the second (the valley) side by side, labelled 1 and 2; they swing together, their light adds up, and one double exposure is left, with a caption | `labelA`, `labelB`, `caption`, `out` |
| `blocks/outro.html` | The end: a wolf on a ledge of rock lifts its head and howls, the valley at night inside it with the moon in its chest and one window lit; the closing line and a line of thanks develop beside it; the print settles a shade darker | `kicker`, `line`, `sign`, `out` |

A picture is there from the first frame and complete by about 1.5 s; the steps take one exposure every 0.9 s (complete by about 3.5 s with four steps), the signature merges between 1.2 and 3.2 s and captions at 3 s. Give a block 5–7 s, the signature 6–8 s. Copy a block into `scenes/` and change it freely: choose the figure and the place together, then check that the place's darks fall inside the figure.

## Kit

| File | What it holds |
| --- | --- |
| `kit/film.js` | `Film` (`begin`, `first`, `second`, `over`, `dust`, `print`), `firstSky`, tones (`TONE`, `grey`, `rgb`, `rgba`), time helpers (`ramp`, `E`, `exposureAt`, `wobble`, `rng`, `clamp`, `lerp`, `smooth`), `canvas`, `cached` |
| `kit/subjects.js` | `outline` (`bust`, `stag`, `wolf`, `crane`), `silhouette`, `actorBox`, `flock`, `smoothPath` |
| `kit/places.js` | `valley`, `city`, `spruce`; places are drawn with `place.draw(g, time, {pan, rise, zoom})` |
| `kit/type.js` | `setType`, `printType`, `setNumber`, `ghost`, `typeBox`, `rule`, `runs`, `plain`, faces `SERIF`, `LABEL`, `FIGURES` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `count` and the shared motion helpers |
| `kit/theme.css` | Tokens, the faces, `.film` canvas, `.ghost` stand-ins |
| `kit/fonts/` | Cormorant Garamond (variable, latin and latin-ext, italic latin), the lining-figures subset `Cormorant Figures`, and the OFL |

A new scene: in a memoised setup, `new Film($('cv'), { width, height, seed })` and the place (`valley(…)` or `city(…)`); every frame `outline(…)` for the figure, then `film.begin(time)`, `film.first(g => { firstSky(g, W, H); silhouette(g, S); })`, `film.second(b => place.draw(b, time, { pan }), { weight })`, `film.over(g => printType(g, T, time, { at }))`, `film.print({ white })`; place the stand-ins with `ghost()` and return `{ actors }`.

## Don't

- No flat black silhouette and no outlined figure: every figure carries a place inside it.
- No colour but warm light, and that small; no tinted grades, no duotone, no second accent.
- No pattern, texture or abstract fill inside a figure: only a place with depth.
- No features drawn into a face, no eyes, no real person, no known face or profile, no figure traced from a photograph.
- No recreation of a famous double-exposure image, film poster or title sequence, and no known landmark or skyline in the places; the valley and the city here are invented.
- No words over a figure, and no word under 1.6 vmin.
- No frozen grain, no clean digital print: grain, weave and flicker always run; no heavy scratches or burns either, this is a cared-for print.
- No hard cuts or flashes inside a block other than the steps' exposure flash, no shakes, no fast moves: things develop, breathe and drift.

## Pitfalls

- The first stag was a box on four posts. Animals are built as a draughtsman builds them, from the masses of chest and haunch, a neck, jointed legs with the backward point of the hock, and are checked in black on white before they go into a picture.
- Loose strands of hair drawn as tapering bands read as wires stuck to the head. Hair is gathered or short.
- Shaded mountain faces drawn as polygons down to the valley floor read as grey rain curtains. Shade is a face under the crest, parted from the lit face by a diagonal spur, fading out on the way down.
- Cranes flying in front of the place's morning sky printed as pale ghosts. The place behind them is a dusk forest whose dark trees stand where the birds fly.
- Cormorant's default figures are old style: the 1 read as a capital I and the 9 hung down into the label. Figures come from the bundled lining subset.
- The bright line of mist at the lake's waterline ran across the stag's legs like a seam. It is faint.
- The first frames were washed out by the developer's white. They start almost developed.
- Busts that stop at a straight line in mid-frame look cut out. Their shoulders dissolve into the sky (`fade`).
- A moon placed behind the far ranges never showed; a moon in a wolf's head read as a glowing eye. The moon stands above the ranges, inside the chest or neck.
- Two places side by side in one second exposure met in a visible seam on the ghost. They meet in a soft fold.
- A profile left out of a dark veil read as an uneven exposure; a profile laid on as light reads as a reflection.
- In the square title a long italic word ran into the face. The square layout gives the title less width than the kicker.

## Lineage

Inspired by the Double Exposure style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
