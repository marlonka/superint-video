# rubber-hose: art direction

A cartoon short of the early 1930s, printed on film and toned sepia. Two original characters play every block: Lumi, a light bulb who stands on her screw base, and Radi, a cathedral radio on legs. Their arms and legs are hoses that bend in one curve with no elbow and no knee; their hands are white gloves, their shoes are big and round with a shine, their eyes are pie-cut. Everything in the picture keeps time with the band: the cast bounces on every beat, the houses squash one after another, trees sway, the radio's needle swings, the rays behind a number turn a step, the plaque with the title breathes. The words belong to the cartoon's world: a plaque on two ropes, a ribbon, a signpost, a crate label, an easel card, a board that drops in from above, the lyric on the curtain with a ball bouncing over it. Over all of it lies the print: grain that changes every frame, dust, hairs, a scratch running down the reel, flicker, a weaving gate, burnt corners, and the iris that closes at the exit. For food and the household, the history of things and inventions, retro adverts, children's topics, music, and any explainer that should swing.

Beside its neighbours this one is drawn and it dances. `vintage-collage` is paper: engravings cut out with scissors, scraps, stamps and fasteners on a scrapbook page, moved like a cut-out film; here nothing is cut or glued, everything is inked on cels or painted, and it moves in full animation on twos, in time with the music. `silent-film` is the photographed film of the 1920s: live action and newsreel in silver black and white, intertitle cards with ornamental borders between the shots; here the film is a cartoon in sepia, the music is a hot-jazz band, and a word never stands alone on a card between shots: it hangs, stands or is painted on something inside the scene, where the cast can point at it, ride it or sing it.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Give the set one reaction to the performer. Let a foot land flat, then pass the same `time` and `bpm` to `house()` in `kit/world.js`. Use `ph` to offset the next house. The roof flexes and shutters hinge, while the sill stays planted through the squash. During a spoken line, quiet the set and keep an unbroken wedge of paper around each glove and mouth.

## The frame test

Pause any frame. It must pass for a still from a 1930s cartoon print: only the eight sepia tones from paper to film black; the cast as cels with one heavy ink line, rubber-hose limbs, white gloves, round shoes and pie-cut eyes, standing on a soft shadow; grain and burnt corners over everything, the lettering included; something squashing or swaying on the beat; every word on a thing in the scene. A frame fails if any other hue appears, if a limb shows an elbow or a knee, if a figure recalls a famous studio mascot (a mouse, a cat, a sailor, a cup or mug for a head, buttons on shorts), if a word floats on the picture without a thing to carry it or sits on a black card with an ornamental border, if a face is too small to read its expression on a phone in 9:16 and 1:1, or if the smallest word cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f3e8cf` | The brightest the print gets: highlights, gloves, the bulb's glass, sign faces; the background in `video.json`. |
| `--cream` | `#e4d4b2` | Light washes: skies, cards and boards, the radio's cloth, the light rays of a sunburst, the lyric. |
| `--wash` | `#c8b28b` | The middle of the painted backgrounds, the dark rays of the title's sunburst, the block shadow under the title's letters. |
| `--mid` | `#9a8262` | Shadows in the paint, metal, doors, the trap's rim, the sunburst's darkest rays. |
| `--dusk` | `#6b5841` | Deep paint: wood, roofs, curtains in shade, the radio's side. |
| `--deep` | `#45362a` | The darkest paint (the stage's back, the radio's cabinet) and the softer line of the scenery. |
| `--ink` | `#21170e` | The cel line, limbs, pupils, shoes and the lettering. |
| `--black` | `#100a05` | The film's black: the iris, the burnt corners, the flicker. |
| `--accent` | `#21170e` | The `*word*`: set in the black weight in paper inside an ink outline with an ink block shadow, never a colour. |
| the print | `S.end()` in `kit/film.js` | Grain, dust, hairs, a scratch, flicker, burnt corners and the gate weave, over picture and lettering alike. |

## The medium, and how the kit makes it

A scene has three layers: the picture canvas (`#cv`), the lettering in HTML (`#type`) and the print canvas (`#fx`) over both. `stage()` in `kit/film.js` gives `S` with `S.begin(time)` (clear to paper), `S.plate(key, w, h, paint)` (a painted background cached per size), `S.draw(fn)` and `S.end({ iris })`, which prints the film: a radial burn into the corners, a flicker of the exposure every frame with a stronger dip on every eleventh, one of four grain tiles per frame offset by a few pixels, a handful of dust specks and now and then a hair, a scratch held for 2.6-second spans of the reel, the iris as a black field with a round hole, and the weave of the gate, a translation of a pixel or two that moves the picture and the lettering together. The print changes 24 times a second, seeded by the frame, never by a clock. The cast (`kit/toon.js`) is drawn on the rig of `kit/rig.js`; places, the stage and every thing that carries a word are in `kit/world.js`; `kit/show.js` holds what every block shares (drops, pops, hops, fitting words to their sign, the exit).

## Shapes, line and light

Everything is round and soft: circles, capsules, ovals and gentle arcs, corners rounded off, no sharp perspective. The cast is outlined in ink about 0.5 units of the figure (1.6 to 5 px), filled flat, with a single soft gradient where the period used an airbrushed cel (the glass, the screw base); shines are paper arcs on glass, shoes and knobs. Scenery that moves is drawn like a character, with a line, but the line is `--deep` and thinner, so the cast stands in front of it; painted plates (sky, ground, the stage) are soft washes with dry-brush streaks. Light comes from the upper left; on stage a soft cone falls from the fly (`spot()`), the footlights glow along the apron, and a light haze rises from them. Shadows are soft ovals on the ground under every figure, shrinking as it leaves the ground.

## People, places and things

The cast is this preset's own; no character of any studio is drawn or suggested.

- **Lumi**, a light bulb: a pear of clear glass for a head with a coiled filament between two posts on her crown, lashes and arched brows, her face on the glass; a ridged screw base for a body; when she has an idea her glass glows and short rays flicker round it.
- **Radi**, a cathedral radio: the arched cabinet is head and body, his face on the cream cloth of the arch, heavy brows, three tracery windows and a tuning dial below it whose needle swings with the music, a knob at each side, a finial on top, a lighter side face when he turns.

Both have pie-cut eyes (a black pupil with a wedge cut out, eyes that shut as happy arcs or pop wide in a take), mouths for the four speech shapes A, E, O and M and for smiles, grins, laughs, a shout and a frown, white four-finger gloves with a rolled cuff and stitches (relaxed, fist, holding, pointing, open), and big shoes with a shine. They act through `perform()`: `stand`, `walk`, `bounce`, `strut`, `dance`, `hop`, `bow`, `point`, `wave`, `present`, `cheer`, `gesture`, `shrug`, `think`, `nod`, `take`, `surprise`, `shock`, `laugh`, `slump`, `resolve`, `idea`, `look`, and the faces `neutral`, `smile`, `happy`, `laugh`, `surprised`, `shock`, `angry`, `sad`, `worried`, `determined`, `smug`, `thinking`, `wince`.

Places: the vaudeville stage (backdrop with folds, boards, the proscenium with its shell and valance, curtains that open and close, footlights, a spot); a rubbery `town` of houses with smoking chimneys and trees, a `country` farm with a barn and a picket fence, a `city` of towers with water tanks, each by day under a sun with rays or at night under a moon with lit windows; a meadow with a path for the steps. Things that carry words: a scalloped plaque on two ropes, a ribbon banner with folded tails, a signpost with an arrow board, boards on ropes, an easel card, crates with paper labels and painted number badges, columns rising from traps with a medallion for the value, the curtain for the lyric. Effects in the period's hand: music notes, dizzy stars, vibration lines for a jolt, sweat drops, the rays of an idea.

## Type

One face, Fraunces (variable, SIL OFL 1.1, shipped as WOFF2 in latin and latin-ext, umlauts and ß included): its soft, bulging black for titles, numbers and the accented word; 640 for what is said on cards, boards and labels; 620 in tracked capitals for kickers on ribbons; 760 for the sing-along lyric. A title is ink with a block shadow in `--wash`, its `*word*` in paper inside an ink outline with an ink block shadow, the letters of a period title card; a number is all outlined. Lines are broken as evenly as their widths allow and measured with the font, tracking included (`kit/letter.js`); a word is never wider than the thing it is printed on, and a card is cut to the words it holds. Sizes are in vmin: titles up to 18, numbers up to 34, signs 8 to 10, cards 6.2 to 7.4, boards and captions 4.4 to 6.6, crate labels and apron labels 3.5 to 4.6. The lettering lies between the picture and the print, so it gets the grain and weaves with the gate.

## Motion

The film keeps time with its music. Timing, written down:

- **The beat.** Every block takes `bpm` (120 by default, the tempo of the music prompt) and `beat(time, bpm)` gives each beat's number and phase. The cast's base action is `bounce`: a squash of 6.5 % as the beat lands, a stretch of 2.5 % between beats, a rock of 6° that swaps sides every beat. Houses, towers and the barn squash on the beat, each a little after its neighbour; trees sway; the title plaque breathes 1.2 %; the rays of the number card turn half a ray per beat with an ease; the sun and the moon rock; the radio's needle swings.
- **Twos and threes.** The cast is drawn on twos, 12 drawings a second (`perform(..., { fps: 12 })`); blinks and mouths change on threes, 8 a second, the mouth reading the letters at 14 to 15 a second. Moving scenery is held on twos too. The print changes 24 times a second.
- **Arrivals land on beats** (`onBeat()`): a card, a board or the plaque drops from the fly in 0.24 to 0.3 s, lands squashed to 86 %, rebounds 7 % and bounces once more; labels pop with an overshoot in 0.28 s; columns shoot up past their height to 108 % in 0.22 s, drop back and settle by 0.46 s, one per beat; the title's words hop one after another on each half beat (a crouch, a quarter of their size up, a squash on landing).
- **The take.** It starts 0.1 s before the hit: a squash of 14 % on the anticipation drawing, then in 0.14 s a stretch of 20 % with the eyes popping out of the head and the arms flung up, a shake until 0.75 s, a settle with the eyes still big; vibration lines round the head for 0.9 s, then dizzy stars and sweat.
- **Walking and climbing.** A strut takes one step a beat, knees high and chest out, and its speed follows from the stride (`strutSpeed()`); a hop from crate to crate takes 0.4 s in the air after a 0.08 s crouch, and the shadow runs straight from take-off to landing.
- **The sing-along.** One word per beat (`beats` per word): the ball lands on the word's cap line as its beat begins, squashes to 72 %, hops low to the next word; at the end of a line it drops into the gap and runs back along it; the word under it lights up and grows by up to 8 % (less on a long word), the words to come wait at half strength, the cast sings the word's vowel for 70 % of the beat and closes its mouth.
- **Entrances and exits.** The first frame of every block shows its world: the title card complete with every word (the poster of the film), the stage, the street. The exit (`out`, 0 = hold to the cut): the iris closes in 0.5 s on the main character's face, and the lettering goes with it.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title card, whole from the first frame: a sunburst, the scalloped plaque with the title and the kicker on a ribbon, the cast bouncing at both sides; the words hop one after another on the half beats, then the bulb gets her idea and the radio presents the title | `kicker`, `title`, `cast`, `bpm`, `out` |
| `blocks/statement.html` | One sentence as a turn on stage: the curtain opens on the first beat, the card lands on the easel (or on ropes in the narrow frames) on the next, the speaker says it with the mouth moving and a hand on the stress, the listener reacts when it is done (take, laugh, nod, idea, cheer, shrug, present) | `text`, `who`, `face`, `listener`, `react`, `bpm`, `out` |
| `blocks/number.html` | A number that knocks the character off its feet: the rays turn, the figure counts up in outlined black letters jumping on each beat and lands with a squash, the character does the take, the board with what it counts drops in | `value`, `from`, `decimals`, `prefix`, `suffix`, `label`, `who`, `bpm`, `out` |
| `blocks/steps.html` | Two to four steps as a staircase of crates in a meadow: the character hops onto one crate per `gap`, each label is lettered as it lands, and it presents the result from the top; in the tall and square frames the crates are stacked in a zigzag | `title`, `step1`–`step4`, `who`, `gap`, `bpm`, `out` |
| `blocks/place.html` | A place: a town, a farm or a city that dances on the beat, by day or night; the name on a signpost (on a board from the fly in the narrow frames), the time or weather on a board under it; the character struts in and presents it | `place`, `detail`, `kind`, `night`, `who`, `bpm`, `out` |
| `blocks/chart.html` | Up to eight values as columns rising out of traps in the stage floor, one per beat, values on medallions, labels on the apron; the character rides the highest (or `highlight`) up and lands in a take; the caption on an easel card | `kicker`, `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `who`, `bpm`, `out` |
| `blocks/outro.html` | The end of the show: the curtain closes behind the cast, the plaque drops on its ropes, the ribbon with the next line rolls out, the cast bows on the apron and waves; the iris closes on the first of them | `title`, `sub`, `cast`, `bpm`, `out` |
| `blocks/singalong.html` | Signature: a sing-along. The line stands on the closed curtain and a ball bounces from word to word on the beat, the cast singing each word as it lands. For a slogan, a rule or a sentence the audience should be able to say along | `kicker`, `text`, `cast`, `beats`, `bpm`, `out` |

## Kit

| File | What it holds |
| --- | --- |
| `kit/film.js` | The medium: `SEP` (the tones), `stage()` (`S.begin`, `S.plate`, `S.draw`, `S.end`), `irisOf`, `beat`, the effects `notes`, `stars`, `jolt`; drawing helpers `ink`, `path`, `poly`, `circle`, `oval`, `rgb`, `rgba`, `mix`, `rng`, `canvas`, `cached`, `at`; re-exports `clamp`, `lerp`, `hash`, `TAU`, `E`, `held`, `drawingAt` |
| `kit/rig.js` | The skeleton and the acting: `perform`, `ACTIONS`, `FACE`, `REST`, `BUILD`, `skeleton`, `reach`, `aim`, `mixPose`, `blinkAt`, `speech`, `speechLength`, `walkSpeed`, `strutSpeed`, `held`, `drawingAt`, `ramp`, `E`, `hash` |
| `kit/toon.js` | The cast in this medium: `CAST` (lumi, radi), `castOf`, `buildOf`, `heightOf`, `drawToon` (with its shadow), `faceOf`, `glove` |
| `kit/world.js` | The painted world: `stageOf`, `stagePlate`, `curtain`, `footlights`, `spot`, `skyPlate`, `groundPlate`, `house`, `tree`, `tower`, `barn`, `fence`, `sun`, `cloud`, `wash`, `edge`; the things that carry words: `sunburst`, `plaque`, `banner`, `card`, `board`, `post`, `easel`, `crate`, `column`; `face` (a canvas font in the film's face) |
| `kit/show.js` | What every block shares: `filmOf`, `BPM`, `OUT`, `whoOf`, `castList`, `onBeat`, `drop`, `popIn`, `hopAt`, `fitBox`, `ride`, `exitIris`, `lettering` |
| `kit/letter.js` | The lettering: `setLines`, `setDisplay`, `words`, `balance`, `breakLines`, `wordTimes`, `setText`, `capOf` |
| `kit/kit.js` | The shared scene helpers: `fontsReady`, `once`, `count` and the rest of the common set |
| `kit/theme.css` | The tokens, Fraunces, `.film`, `.type`, `.print`, `.sign`, `.display`, `.title`, `.outlined`, `.kicker`, `.lyric`, `.ball` |
| `kit/fonts/` | Fraunces (latin, latin-ext) and its licence |

## Don't

- No hue outside the sepia tones, no clean digital gradient across a frame, no frame without the print.
- No intertitle cards: never a word alone on a black card with an ornamental border between shots. Words are on plaques, ribbons, boards, signs, crates, cards and the curtain.
- No elbows or knees on the cast, no realistic hands, no thin modern lines; one heavy, even ink line.
- Don't draw or suggest a studio mascot or its look: no mouse ears, no cats, no sailors, no cup or mug heads, no buttons on shorts, no electricity mascot with lightning limbs and a bulb nose. New characters are household things with a face, like Lumi and Radi.
- Don't animate the cast on ones or ease things in like slides; things drop, squash, hop and bounce, on the beat.
- Don't open a block on black: the first frame is the full picture. The iris only closes.
- Don't end on rings: the iris is one plain black circle closing.
- No `Math.random`, clocks or CSS animations: grain, dust, flicker and weave come from the frame number.

## Pitfalls actually hit

- With a dark side panel and a dark arch, the radio read as a girl with long hair; its side face is now lighter with straight edges, a plinth and a bevel.
- A zigzag filament read as a crown; it is a coil between two posts with a bead.
- The idea's glow, drawn after the body, washed over the far arm; it is drawn first.
- A blink in the middle of a take killed it; nobody blinks while the eyes pop.
- A pointing glove with the index finger on the far side of the hand read as a rude gesture; the index sits on the thumb side, the other fingers curled.
- The title's words dropping in from above left the first frame empty, and an opening iris made it black; the title now stands complete on frame 0 and its words hop in place.
- A word's hop measured in frame heights crossed the line above in 9:16; it is a quarter of the type's size.
- A kicker's tracking was not measured and its last letters ran off the board and out of a clip path; `letter.js` adds the letter spacing.
- A word wider than its box made the breaker add lines that did not narrow anything ("Kilowattstunden / pro / Jahr"); a line is added only when it makes the widest narrower.
- The ball drawn on the canvas vanished under the HTML lyric; it is an element over the lyric, standing on the cap line measured from the font, with a line spacing of 1.62 so it fits between the lines; it used to cross the last word of a line on its way down and now drops off the end.
- The proscenium filled the whole stage with the nonzero rule; it is filled `evenodd`.
- At 1:1 the crates were too narrow for their labels; the narrow frames stack them in a zigzag, and all labels share one height and one size.
- The rider on the highest column hit the caption in the narrow frames; the columns' scale now leaves room for the rider.
- Plaques sized by each column made small values unreadable; all share one size, and one that does not fit on a short column stands on its capital.
- Waving arms crossed in the narrow frames; there the outer arm waves.
- The sung word, grown by 8 %, ate the spaces beside a long word ("undschon"); a long word grows less.
- In the square frame the take's flung-up glove left the picture; there the character is smaller and further in, and the board hangs clear of its hands.
- Scenery inked as dark as the cast competed with it; its line is `--deep`.
- A small linear generator laid a lattice into the grain; the grain uses mulberry32.

## Lineage

Inspired by the 1930s Rubber Hose Cartoon style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
