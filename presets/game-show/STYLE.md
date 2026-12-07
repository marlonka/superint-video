# game-show: art direction

A studio quiz of our own, recorded in front of an audience. The set is dark and deep: a glossy floor with a round stage ringed in light, an LED wall at the back framed by chasing bulbs, two LED columns, a truss of six moving heads whose beams cut through haze, and three rows of audience in silhouette at the front. Three contestants of our own design stand behind podiums whose LED fronts carry their names and scores; the host stands at a lectern on the left with question cards. The film's facts become the show's material: a sentence goes up on a plate in front of the wall, a number counts up in bulbs, the steps of a story are rounds struck onto keycap tiles, a comparison is the scoreboard, a question is a buzzer round, and the year ends with a report card. Everything is drawn in code, and everything keeps time with one beat: 120 BPM by default, the tempo of the show's music.

Beside its neighbours: `microgame` is a party game played by one toon hero in flat shapes, five seconds a game; here a cast competes on a lit set seen through a studio camera, and the game is a quiz with questions, answers, scores and a verdict. `pop-art` prints a comic panel in Ben-Day dots on white; nothing here is printed, everything is light: LEDs, bulbs, beams and a glowing wall. `neon-tubes` bends glass on brick at night; the light here is a stage rig of moving heads and LED panels, and every light keeps the beat. `text-flash-cuts` cuts words on cards to the beat; here words land on plates inside a set, and the set keeps playing behind them.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame of a live studio show: the set is lit by its own rig (beams visible in the haze, the wall glowing, the floor reflecting it); something on screen is a mechanic of the game (a score, a timer, a buzzer, a tile, a grade, a stamp); every contestant is known by one colour, the same on podium, strap, bar, tag and buzzer; the words sit on a plate, a tile or a card, never loose on the set; and the beat can be seen (a bulb chase, the ring's pulse, the audience's hands). A frame of words on a flat colour, or a contestant without a colour, is a defect.

The reference style fell short in ways this one must not repeat: its stage was a flat purple field with wide empty areas and no light, depth or set; its contestants were round mascot blobs labelled with the names of real products, and their name tags crowded into each other; it never showed the game, with no score, no clock, no buzzer and no answer locked in; its audience was a row of dark discs and its confetti lay scattered at random; and it set everything in one rounded typeface, with a tilted shout as the only emphasis. Test every frame against that list.

## Palette

Tokens in `kit/theme.css` (and `C` and `PLAYERS` in `kit/stage.js` for the canvas):

| Token | Value | Role |
| --- | --- | --- |
| `--night` | `#0a0618` | The ground: the studio in the dark; the film's `background`. |
| `--stage` | `#160e33` | The set's violet: panels and the frame round the wall. |
| `--plate` | `#1d1342` | Raised plates: the statement plate, straps, tags, the scoreboard. |
| `--ink` | `#fff7ec` | Words and figures. |
| `--mute` | `#b8aedb` | Second lines, units, labels. |
| `--faint` | `#6f6596` | Rules, unlit LEDs, what is out of play. |
| `--gold` | `#ffd23f` | The show's one highlight: the `*word*`, the kicker and its tab, the round in play, the leader and the crown, the points that fly. Bulbs burn a warmer `#ffd8a0`. |
| `--right`, `--wrong` | `#39e07a`, `#ff3b30` | Only in a reveal. Red also marks the timer's last three beats. |
| `--p1` … `--p4` | `#ff4f81` pink, `#22c7f0` cyan, `#ff8a2b` orange, `#8f6bff` violet | The contestants, in podium order. A contestant keeps one colour on podium front, clothes, strap, bar, tag, buzzer dome and the timer they stop. |

The rig has four colours of its own: magenta `#ff2d8a`, cyan `#1fd6ff`, amber `#ffb21e`, violet `#8a5cff`. The beams, the LED columns, the floor's ring and the audience's rim light take them in turn and move on by one every bar. From the moment a contestant buzzes, the wall and the beams take that contestant's colour.

The report card is the one piece of paper on the set: cream `#fbf4e4`, ink `#2a1f3d`, a violet band `#2a1a5e`, red stamp ink `#c4171d`.

No contestant colour may sit near gold, green or red: player 3 is orange, not yellow, so the leader's bar can turn gold and a frozen timer can change colour for every contestant.

## The medium, and how the kit makes it

The medium is a lit studio seen through a studio camera, with the show's graphics over it.

- **One set, in metres** (`SET` in `kit/stage.js`): an LED wall 17 m wide and 5 m high at the back (z 12.5 m), framed by bulbs and flanked by dark panels with slanted ribs of light; two LED columns 8 m high at ±11.2 m; a glossy floor with a round stage 7.2 m in radius, its ring of light, and the wall mirrored in the gloss; a truss at 8.2 m with six moving heads; podiums 1.55 m wide and 1.12 m high, 3.1 m apart in 16:9, 2.6 m in 1:1, 2.2 m in 9:16; the host's lectern left of the row; three tiers of audience in front of the stage.
- **A camera of its own** (`camera` in `kit/stage.js`): a perspective camera with an eye, a target and a vertical field of view; x right, y up, z into the set. Each block takes a set-up from `shotOf` in `kit/show.js` (`wide`, `stage`, `wall`, `podiums`, `podium:i`, `host`), tuned per format, and lets it drift: a slow sideways sway with a period of 30 s and a push in over the first 12 s. The title and the place block crane down from above.
- **Light is drawn as light.** Beams are cones drawn additively, and they show only where there is haze: a soft noise field twice the width of the frame that drifts sideways and back once a minute, moving in 12 steps a second. Where a beam meets the floor it leaves a pool. The wall and the beams get a soft glow from a tenth-size copy, blurred. A vignette darkens the corners by up to 60 %.
- **The wall is a picture, never text.** The block paints it every frame (`kit/wall.js`): a sunburst whose rings leave the centre on every beat (`burst`), diagonal bands that slide a step per beat (`bands`), a field in one contestant's colour (`colourField`), or big dot figures (`figure`). A grid of 340 × 100 LEDs lies over it. Words that must be read never go on the wall.
- **LEDs and bulbs** (`kit/led.js`): figures are 5 × 7 dot-matrix glyphs with the unlit dots faintly visible; bulbs have a hot core and a halo. The podium fronts, the number panel and the timer are made of them.
- **Graphics** (`kit/gfx.js`) sit on a second canvas over the stage: marquee bulbs round a plate, the tab plate, keycap tiles, the beat timer, glows, rays and stamps. Every word is HTML on top.
- **One beat** (`beatOf` in `kit/beat.js`): beat, bar, the fraction of the beat and a pulse that is 1 on the beat and decays (e^−5.5·frac). Every block takes `bpm` (60–180).

## Shapes, line and light

- **Plates** are dark violet at 94 % with corners of 1.6–2.4 vmin and a soft drop shadow. A block's plate carries a gold bar along its top and a gold tab 4.2–4.6 vmin high at its top left, which holds the kicker. Plates unfold from the left.
- **Marquees** are bulbs of 0.45–0.5 vmin radius, one every 2.3–2.4 vmin round a plate's inner edge. Every third bulb burns; the lit ones step on one place every half beat; on a downbeat all of them flare.
- **Keycaps** are arcade keys: a coloured top with a lighter upper edge over a darker lip of 1.2–1.3 vmin, corners of 1.4–1.6 vmin. A strike pushes the top down by three quarters of the lip; a lit key glows in its colour; a key out of play dims towards grey.
- **The beat timer** is a ring of bulbs, one per beat, going out one each beat, with the beats left in dot figures inside. The last three beats burn red. A buzz freezes it in the buzzing contestant's colour.
- **Stamps** are red ink rings or a boxed word, slammed down from 1.7–2 × their size in a fifth of a beat, turned 7–9°, multiplied into the paper.
- **The crown** that drops onto the leader is our own: a gold band with three points and a magenta jewel on each.
- **Flashes:** each block has at most one, on its big moment (the title's downbeat, the number landing, the reveal, the verdict): warm white `#fff4e6` added over the whole frame at up to 30 %, falling to a fifth of that within half a beat. Never two within a second, never a strobe.

## People, places and things

- **The contestants** are our own: drawn flat with cel shading, upper body only, lit by a warm key from the front and a rim in the colour of the light behind them. Four looks in `CAST` (`kit/people.js`): curly hair and glasses in a blazer; short fair hair and a beard in a sweater; a bun and earrings in a jacket; long red hair in a sweater. Their clothes take their contestant colour. Names come from the `players` prop; the looks have no names.
- They act: moods `idle`, `happy`, `shock`, `think`, `sad`, `talk`; arms `down`, `buzz`, `cheer`, `think`, `card`, `point`. They blink for 0.13 s every 3 to 4.6 s, each on their own clock, turn towards the middle of the stage, face the camera when they buzz, and slam the buzzer with the flat of the hand.
- **The host** wears a dark suit and a gold tie, holds question cards at a narrow lectern with a gold seam of light, talks, and points at whoever is called.
- **The audience** is three tiers of near-black silhouettes, heads and shoulders, each with a thin arc of rim light in the bar's rig colour. Half of them clap on the beat; on a big moment seven in ten throw their arms up and wave.
- **Confetti** comes from two cannons at the stage's front corners on the downbeat: paper flakes in gold, magenta, cyan, white, violet and orange fly on real paths, with drag, gravity, a fall speed of their own, flutter and spin, for up to 9 s.
- **The place** is a studio of our own; its name and city come from props (`Studio 3 · Leipzig` by default). No real programme, broadcaster, host, contestant, format, set, logo, sound or catchphrase. The questions and data are examples, and every source line says so (`Beispieldaten`).

## Type

- **Bungee** is the show's voice. The title in capitals at 8.2 vmin in 16:9, 11 in 9:16, 8.8 in 1:1, warm white with a stacked violet extrusion (`#8a5cff`, `#5b37b8`, `#3a2380` at 0.04 em steps), a dark drop and a soft magenta glow; the `*word*` in gold. Kickers are spaced Bungee capitals in gold (tracking 0.16 em, 1.9–2.6 vmin). Bungee also sets the answer letters A–D, the bar figures, the flying points, the grades and the overall grade.
- **Lexend** carries everything read at length. Headlines in Lexend 800 (tracking −0.02 em, line height 1.06): a statement at 6.6 / 8.6 / 7.2 vmin (16:9 / 9:16 / 1:1), block titles at 5.2–5.4 / 7 / 5.6, the question at 4.8 / 5.8 / 4.6, the number's caption at 5 / 6.4 / 4.6. The `*word*` in gold.
- Answers in Lexend 600 at 3.6 / 4.3 / 3.5 vmin; round titles on tiles in Lexend 700 at 3.3 / 4.1 / 3.2 vmin with their line in 400 mute; names on straps, tags and scoreboard rows in Lexend 700; second lines in Lexend 400 mute. The source line is Lexend 400 at 1.6 vmin (2 vmin in 9:16 and 1:1) on a dark pill, bottom left.
- Figures on the canvas are dot-matrix LEDs. German numbers throughout: `1.248`, `2,3`, minus as `−`. Podium fronts show plain digits (`1240`), as a four-digit display does; every graphic writes separators.
- Margins are 5.5 vmin (60 px at 1080p). At most one headline per frame; no paragraphs on screen.

## Motion

- **One beat clock times every entrance.** Words land one per half beat, each rising 0.35 em and growing from 90 % with a small overshoot (0.22 s). Tiles and answers fall onto the stage in the quarter beat before their beat and land with a press. Bars grow a step per beat, each step in a quarter beat, the figures counting with them. Grades are stamped one per beat. Contestants are called one every two beats.
- **The set keeps time.** Bulbs chase by half beats and flare on downbeats; the moving heads swing to a new target every two beats, moving in the first two thirds of a beat; the floor's ring and the columns pulse on every beat and change colour every bar; the wall's rings leave the centre on every beat; half the audience claps on it. The columns' light bars run up continuously, and the haze drifts in 12 steps a second.
- **The camera** sways slowly (a 30 s period) and pushes in over the first 12 s; it cranes down over 8 beats in the title and 4.5 beats in the place block.
- **Beams** swing onto what matters: onto the wall behind a statement in two beats, onto the leader's podium, onto a contestant who buzzes or is called.
- **Big moments** stack on one downbeat: the flash, every bulb flaring, rays turning behind, confetti, the audience's arms up, the contestants cheering. One per block.
- **Every block has an exit** through its `out` prop, by the same paths it came, in reverse: in one beat (title, statement, number, place), a beat and a half (outro) or two beats (steps, chart, buzzer). Words drop and fade, plates fold to the left, tiles drop away the last first, answers lift off, the card drops opaque. Scores on the podiums hold.
- Every animated value comes from the clip's `time`. No CSS animations, no `Math.random()`, no state carried between frames.

## Blocks

Copy a block into `scenes/` under a meaningful name and set its props. Every block works at 16:9, 9:16 and 1:1 and takes `bpm` and `out`. Lists are separated by `|`. Contestants (`players`) are named in podium order and take the colours in that order.

| Block | Use for | Key props |
| --- | --- | --- |
| `scenes/title.html` | Opening: the studio wakes, the show's name lands in a marquee, the downbeat hits with the flash, confetti and cheers | `kicker`, `title`, `sub`, `players` |
| `blocks/statement.html` | One sentence said by the show, on a plate before the wall, every beam swung onto it | `kicker`, `text`, `sub` |
| `blocks/number.html` | One number counting up in LED dots inside a marquee and landing on the downbeat, a caption after it | `kicker`, `value`, `decimals`, `prefix`, `unit`, `caption`, `source`, `beats`, `players` |
| `blocks/steps.html` | A rundown: rounds or steps struck onto keycap tiles, the one in play lit gold; with `current` 0 a light walks the tiles | `kicker`, `title`, `items` (`Name: line \| …`), `current` |
| `blocks/chart.html` | A comparison as the scoreboard: bars growing on the beat, the leader turning gold under a crown; with `contestants` the rows are the contestants and their podiums count along | `kicker`, `title`, `items` (`Name: value \| …`), `unit`, `contestants`, `source`, `steps` |
| `blocks/place.html` | Where and who: a crane into the studio, the place strap, the contestants called one by one with name tags | `place`, `line`, `players` (`Name, line \| …`) |
| `blocks/buzzer.html` | Signature: a question with two to four answers, the beat timer, the buzz, the answer locked in, the reveal, the points flying to the podium | `kicker`, `question`, `options`, `answer`, `players`, `scores`, `who` (0 = time runs out), `pick`, `points`, `timer`, `buzz` |
| `blocks/outro.html` | The verdict: a report card with the subjects, a grade stamped on every beat, the overall grade worked out from them, the verdict stamp and the jury's signature | `title`, `sub`, `grades` (`Subject: grade \| …`), `totalLabel`, `verdict`, `signer`, `players` |

Grades are German school grades, 1 (best) to 6, with `+` and `−` worth 0.3. The overall grade is their mean, written with a decimal comma; without a `verdict` the card says `Versetzt!` up to 4,0 and `Nicht versetzt` above. In the buzzer, `who` and `pick` decide the round: a right pick lights green and earns `points`, a wrong one lights red and the right answer shows green beside it.

## Kit

| File | What it gives |
| --- | --- |
| `kit/stage.js` | `Stage` (the studio: `draw(g, cam, o)` with the wall picture, contestants, host, beams `sweep` / `focus` / `fan` / `still`, `focusMix`, confetti, crowd, flash, dim; returns the podium boxes), `SET`, `C`, `PLAYERS`, `camera`, `podiums`, `hostAt`, `confetti`, `hash` |
| `kit/people.js` | `person` (a contestant or the host: mood, arms, lean, turn, blink, talk, rim light), `CAST`, `HOST`, `lookOf`, `blinkAt` |
| `kit/show.js` | `frameOf` (units and margins per format), `shotOf` (camera set-ups per format), `gapOf`, `mixShot`, `headline` (words landing on the beat), `fade`, `place`, `text`, `num` and `numbers` (German), `list`, `exitOf`, `canvases`, `actor`, `boxActor` |
| `kit/gfx.js` | `marquee`, `plate`, `tabPlate`, `keycap`, `beatTimer`, `glow`, `rays`, `stampRing`, `rr`, `edgePoints` |
| `kit/led.js` | `dots` and `dotWidth` (5 × 7 LED figures), `bulb`, `bulbLine`, `ledGrid`, colour helpers `hexA`, `mixHex`, `shadeHex` |
| `kit/wall.js` | Pictures for the LED wall: `burst`, `bands`, `colourField`, `figure` |
| `kit/beat.js` | `beatOf` (the beat clock), `pop` (a landing with overshoot), `onBeats` |
| `kit/kit.js` | The style-neutral helpers every preset shares; `fontsReady` waits for Bungee and Lexend |
| `kit/theme.css` | Tokens, faces, and the display, kicker, headline, pill, strap, tile, answer, scoreboard, tag, source, card and stamp styles |

To stage a scene of your own, build a `Stage` once, make a camera from `shotOf`, and call `stage.draw` every frame with the beat; put graphics on a second canvas and words in HTML. A new wall picture is a function `(g, w, h)` passed as `wall`.

## Don't

- Anything from a real game show: its format, set, logo, music cue, sound, catchphrase, host or contestants; nothing a viewer could take for a real programme or broadcaster.
- Mascots, characters, product names or brands as contestants; logos on podiums or the wall.
- Gold for anything but the highlight; green or red outside a reveal and the timer's last beats; a contestant colour near gold, green or red.
- A contestant whose colour changes between podium, strap, bar, tag and buzzer, or two contestants in one colour.
- Words on the LED wall or loose on the set; a headline without a plate in front of a bright wall.
- Motion off the beat: an entrance, chase, count or stamp that does not land on a beat or half beat.
- More than one flash in a block, two flashes within a second, or a strobe.
- Random confetti or a random crowd: everything comes from `hash` and time.
- Mocking a contestant: a wrong answer gets a red tile and a sad face, never laughter at them.

## Pitfalls

- **A mirrored studio:** the camera built its right vector as `cross(fwd, up)`, which points left, so the podiums came out in reverse order and their text mirrored. Right is `cross([0, 1, 0], fwd)`, up is `cross(fwd, right)`.
- **Upside-down podium fronts:** the LED quad was handed over bottom first. Quads go top left, top right, bottom right, bottom left.
- **Beams into the void:** the fan pattern aimed above the frame and nothing showed. Fanned beams aim out over the audience, crossing in the air.
- **A truss out of shot and a host off the edge:** the wide shot is aimed up to 3.75 m so the truss shows, the podiums close up in narrow formats (`gapOf`), and the host stands beside the row wherever it is (`hostAt`).
- **The audience as headphones:** a full rim round each head read as headphones, and the front tier covered the podiums. The tiers sit lower, draw from the stage outwards, and keep only a thin arc of rim.
- **Words over the bright wall:** a subtitle in white vanished over the sunburst. Lines over the wall sit on a dark pill.
- **Busy number:** echoing the count in big dots on the wall behind the panel fought the panel. The wall shows a burst, and the rays fade to 30 % after the landing.
- **Empty lower halves:** in 9:16 and 1:1 the number and statement left the bottom of the frame to the floor. The number shows the contestants there; the statement plate sits lower.
- **Source line on a head:** a centred source line sat on a contestant. Source lines go bottom left.
- **Tiles:** keycaps sized to a fixed height stood half empty, and their exit lifted them over the title. Tiles fit their words, and drop away on the exit.
- **Draining scores:** on the chart's exit the podium scores counted back to zero with the bars. Podium scores hold; only the bars drain.
- **A red timer after the buzz:** a buzz at the last beats left the frozen timer red. A buzz freezes the timer in the contestant's colour.
- **The verdict over the grades:** the stamp first covered the grades, then the overall grade. It sits at the card's lower left, over the signature, as a real stamp would; the card leaves opaque, never as a ghost.
- **A character range:** `[+-−]` in the grade pattern is a range, not three signs. Write `[+\-−]`.
- **Yellow next to gold:** player 3 began yellow, so the leader's gold and a frozen timer were invisible when that contestant led or buzzed. Player 3 is orange.

## Lineage

Inspired by the Rhythm Game Show style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
