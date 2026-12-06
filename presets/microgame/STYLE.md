# microgame: art direction

A run of five-second games, one after another and faster and faster, drawn as a bright party game in flat toon shapes: every solid has one even ink line round its outside and one hard shadow pushed down to the right, the ground is a single strong colour with a sunburst turning behind the game and a halftone that thickens toward the edges. Each scene is one game with one shouted command ("Fang!", "Hau drauf!", "Spring!"): the command slams in over a yellow burst and shrinks into a tag at the top, a fuse burns down along the foot on the beat, and an orange hero with a flying cobalt headband catches, smashes, jumps, stacks and searches until a stamp says the game is won. The level badge and the hearts sit in the top corners, an iris of ink opens each game and closes on the hero, and the last game is a boss: a robot with a name plate and three bars of health. The topic is carried by the games: a sentence is caught word by word, a number is hit up a strongman's scale, steps are islands to jump, a chart is stacks of crates, a place is a level to search. For onboarding, trailers, social clips, quizzes and any explainer that should play like a game.

It is not `game-show`. A game show is a studio: contestants on podiums, a host, buzzers, a score board under stage lights. Here there is no studio and nobody presents: the game fills the whole frame and the HUD sits on top of it. It is not `pixel-rpg` either: that is pixel art at a low resolution with tile maps and dialogue boxes, a slow game of talking and walking; here everything is smooth vector toon with a thick ink line, and every scene is a game of a few seconds. It is not `pop-art`: there the Ben-Day dots cover the picture and words come in speech balloons and sound words; here dots only fade in at the edges of the sunburst, and the words are a game's HUD. And it is not `flat-explainer`, whose shapes have no outline and are lit in three tones with a rim light: here every shape has an ink line and one flat hard shadow, no shading on the figures.

This file is the look contract: palette, medium, shapes, cast, type, the rules of a microgame and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still of a finished party game: a ground of one saturated colour with rays and edge dots, every solid outlined in ink at one weight (6 px at 1080p) with its hard shadow down and to the right, nothing shaded, glossed only by a white highlight on round things. One game is going on and you can tell what it is: who plays (the hero), what to do (the command or its tag at the top), how long is left (the fuse), how it went (the stamp, the tick). The level badge stands top left and the hearts top right in every game but the title and the end. Words are shouted (white display type with an ink line and a coloured copy behind) or written in ink on paper cards and pills. A frame fails if a shape has no line or a line of another weight, if a shadow is soft, grey or falls another way, if the ground is a gradient or a photo, if two shouted words compete, if the HUD covers the game's words or the game covers the HUD, if a heart, the badge, the tag and its tick touch, or if the smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ink` | `#1b1035` | Every line, the hard shadows of cards and pills, the iris between games |
| `--paper` | `#fff8ec` | Cards, value boxes, the level badge, label pills |
| `--ground` | `#5a26d9` | The title's violet: the film's ground colour |
| `--hot` | `#ff2e7e` | The `*accent*` word in cards, the copy behind the command and the title |
| `--sun` | `#ffd21f` | The burst behind the command, stickers and pills, the accent word in titles, stars |
| `--good` | `#1fc46a` | The copy behind the win stamp, the tick |
| `--bad` | `#ff3b3b` | Hearts, the boss's health and its weak spot |
| `--cobalt` | `#2b4dff` | The hero's headband and shoes, the level number, the score |
| `--line`, `--drop` | `.55vmin`, `.8vmin` | The ink edge of cards and pills, and their hard shadow |

The games take their colours from `C` in `kit/toon.js`: ink, paper, white, hot, sun, orange `#ff7a2f`, cobalt, aqua `#22d3ee`, lime `#8be04e`, mint `#2fe0b0`, violet, red, good, sky `#2fa8ff`, pink `#ff9ac4`, lilac `#b79bff`, tan `#f2b36b`, wood `#c9783e`, grey `#c9c2d9`, cream `#ffe7b8` and night `#24104f`. Each game has its own ground in `LOOKS` (ground, rays a step lighter, dots a step lighter again): title violet `#5a26d9`, catch sky `#2fa8ff`, smash magenta `#ff3d7f`, jump teal `#10bfa0`, stack lime `#7fd23f`, find pale sky `#8fd8ff`, boss night `#24104f`, outro gold `#ffc21f`. One ground per game; the change of colour at every cut is part of the rhythm. The hard shadow is the ground mixed 42 % toward ink, so it always belongs to the game it falls in.

## The medium, and how the kit makes it

- **One stage per scene.** `stage(canvas, w, h)` in `kit/toon.js` gives `S`: the 2D context, `u` (1 vmin), `lw` (the ink line, 0.55 vmin), `drop` (the shadow's offset, 0.85 vmin) and `wide`/`tall` for the layout. Build it with `bySize()` so it is made once per frame size.
- **The ink line.** `shape(S, path, fill)` strokes the path in ink at twice the line width and fills it after, so only the outer half of the stroke shows: one even line on the outside of every solid, whatever lies on top. `line()` draws open ink strokes (limbs, ropes), `tube()` an outlined stroke with a colour inside (poles, handles, the fuse), `cluster()` several circles as one outlined shape (clouds, crowns of trees, smoke). `flat()` draws accents without line or shadow: gloss, blush, the darker side of the hero, printed bars.
- **The hard shadow.** `dropped(S, draw, k)` draws a figure twice: first flat in the shadow colour, pushed down and right by `drop × k`, then in colour. Things on the ground take `k` 0.5–1, things in the air up to 2, so a jump lifts the figure off its shadow.
- **The ground.** `backdrop(S, look, t, {cx, cy, rays, spin})` fills the ground, turns 16–22 rays slowly (0.03–0.06 rad a second) round the game's hot spot and lays a halftone of dots on a 3.4 vmin grid that grows from nothing in the middle to 0.28 of the grid at the far corner. Put its centre where the action is: the bell, the lighthouse, the boss.
- **Effects.** `burst()` is the spiky star behind a command, a hit or a bell; `confetti()` throws seeded paper bits under gravity; `puff()` is a cloud of smoke or dust; `speedLines()` streak across the frame for the speed-up. All of them are pure functions of time and a seed.
- **The HUD.** `kit/game.js` holds the rules of a microgame (below): `timing()`, `hud()` and `drawHud()` for the badge, hearts, command, tag, banner, stamp, tick and fuse; `iris()` for the cut.

## Shapes, line and light

- Round, fat, simple shapes: beans, balls, rounded boxes, stars with soft points, puffs. Corners are rounded; nothing is thin except ropes and the gull.
- One line weight for every solid (0.55 vmin); small parts take 0.45–0.9 of it: scale marks, buttons, eyes, stars, coins. Confetti, speed lines, beams and glows have no line; bursts and sparks do.
- No shading on figures except one flat darker side on the hero's body; round things get a white gloss at upper left. No gradients, no blur, no textures.
- Colours are pure and saturated against a ground of another hue; neighbours never share a colour. Paper and ink carry the words.
- Everything that is not flying stands on a floor: a striped band of grass, sand, planks or stage at the foot (`meadow()`), with the fuse running over it.

## The cast, places and things

- **The hero** (`hero(S, x, y, s, o)`): an orange bean with a cobalt headband whose two tails droop at rest and fly behind when it runs or jumps, a cream belly with a yellow star, white gloves, cobalt shoes, big eyes that look where told (`look`). Poses: `idle`, `up`, `catch`, `cheer`, `point`, `swing`, `throw` (with `swing` 0–1); faces: `happy`, `focus`, `wow`, `grin`, `ouch`; `run` (a phase), `air` (tucked feet), `squash` on landing, `lean`, `dir`. `hold(handL, handR)` draws what it holds in its hands: a basket, a mallet, a magnifying glass, a star, a crate, a cup. It is the player in every game; it never speaks.
- **Fans** (`fan()`): smaller beans in aqua, lime, lilac, pink or sun with a cap or a bobble hat, hopping and waving. They are the crowd, the team, the people of a topic (give them the colours and hats of their roles).
- **The boss** (`bot()`): a grey robot on treads with a screen for a face (`angry`, `scared`, `dizzy`), a red weak spot on its chest, claws, an aerial with a blinking light. It flashes white for 0.1 s and shakes when hit and shows up to three cracks. It is a machine, never a person or a known robot.
- **Places** are levels: a meadow under clouds, floating islands, a stage, a harbour town on a quay over the sea (`sea`, `house`, `tree`, `lighthouse` with `beam`, `boat`, `gull`), an arena under spotlights. Show a place as a level the hero is playing in, in front, middle and back: the near shore, the water, the town.
- **Things**: `star`, `coin`, `crate` (of any height), `platform`, `cloud`, `flag`, `mallet`, `basket`, `trophy`, `crown`, `pin`, `magnifier`, `envelope`, `laptop`, `phone`, `podium`. A new thing is built the same way: two to five rounded shapes, one line, one gloss, one or two colours from `C`.
- **Figures are game mechanics**: the words of a sentence are filled by stars caught, a number climbs with a puck up a strongman's scale, steps are islands the hero lands on, values are stacks of crates exactly as tall as the value, a place is found with a searchlight, three points are knocked out of a boss.

## Type

- Bagel Fat One (bundled, OFL) is the shouting face: commands, titles, figures, the stamp, the speed-up banner, the level number, the score, values. It is set white (titles: one `*word*` yellow; the outro's word pink) with an ink line of 0.17 em drawn under the fill and a copy 0.12 em down and right behind it, hot pink (green behind the stamp, yellow behind the banner, cobalt behind the outro's accent).
- Baloo 2 (bundled, OFL, variable 400–800) is everything else: 800 for card texts, captions, step and move labels, pills and stickers (uppercase in pills), 600 for details.
- Cards are paper with an ink edge, rounded 2.4 vmin, with a hard ink shadow; stickers and pills are yellow or white capsules turned a few degrees. `*word*` in a card turns one word hot pink. One accent per text.
- Sizes in vmin (1 vmin = 10.8 px at 1080p): command 16 (17 in 9:16) shrinking into a tag at most 7 high; titles 12.5–14; closing line 10.5–12.5; figure 15–21; score 11; stamp 10 (8.5 in 1:1); speed-up 12–13; place names 7–9; statements 6.8–7.6; captions 6.2–7.6; values 3.6–4; move labels 3.4–4.4; step labels 3.6; details and the unit pill 3–4 (a unit beside a figure is 0.34 of it); pills 3.1–4.2; boss name 2.8–3.4; label tags 2.8–3; the badge's LEVEL 2.6, the smallest text there is.
- Keep 5–7 vmin clear at the edges. The top 13 vmin belong to the HUD in 16:9 and 1:1; in 9:16 the tag has its own row at 15 vmin, so content starts at 24–26 vmin.

## The rules of a microgame

- **Speed.** `speed` 1–4 sets the tempo: 104, 120, 138 or 156 BPM. The command holds 1.15 s at speed 1 and 0.12 s less per step; the fuse burns `beats × beat`.
- **The clock** (`timing(props, beats)`): the iris opens (0–0.42 s); with `speedup` the "faster" banner crosses first (1.15 s); the command slams in at `c0` (0.3 s, or 1.45 s after the banner) from 2.4× on a spring over its burst, and shrinks into the tag at `c1`; play starts at `p0`, 0.25 s later, and the fuse starts burning. The game's own events (a catch, a hit, a jump) fall on beats.
- **Winning.** A block decides when the game is won (`won`) and passes it to `drawHud()`: the fuse stops with a puff and fades 1.6 s later, the stamp slams down from 2.2× where the block puts it (`stampAt`), holds 1.15 s and pops away, a green tick joins the tag 0.2 s after the stamp. Games are always won; a lost game would need its own block.
- **The HUD.** The level badge (`stage`, 0 hides it) with chevrons for the speed and the hearts (`lives` of four; lost ones translucent) arrive on springs and pulse on the beat while the game is played. In 1:1 the badge and hearts are a size smaller and the tag and its tick are centred together, at most 30 vmin wide.
- **The cut.** `out` is the second at which the game ends: from 0.75 s before it the iris closes on the hero (to 13 vmin in 0.35 s, a beat of 0.25 s, shut in 0.2 s) while the words fade. Set `out` to the clip's end; the next game opens out of the ink. `out: 0` holds to the cut.

## Motion

- Everything arrives on a spring that overshoots and settles (`boing`): words slam from twice their size, cards drop in turning, pills and badges pop.
- Things move like toys: jumps are arcs with a squash on landing, falls speed up, throws spin, hits flash, shake and burst, the boss's screen face changes with each hit.
- The beat is visible: the badge, the hearts and the prompt pulse on it, the fuse has a knot on every beat, the hero bounces on it after a win.
- Life never stops: rays turn, clouds drift, gulls flap, the sea runs, bulbs chase, the hero's headband flies, fans hop.
- Sparks and chasing bulbs change on a slow step (`stepRand`, 8–14 times a second), never every frame.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames. Measure HTML only after this frame's text and size are set.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening, a title screen: the violet sunburst turns, the title slams in word by word with its pink copy, the hero jumps onto a pink podium among stars and coins and bounces on the beat, a pink prompt pulses | `kicker`, `title`, `subtitle`, `prompt`, `out` |
| `blocks/statement.html` | "Fang!" One sentence, caught: it stands pale in a card, stars fall one by one, the hero runs under each with a basket over its head and every catch fills the next words in ink | `text` + the game's props |
| `blocks/number.html` | "Hau drauf!" One number on a strongman: the hero swings a mallet onto the pad, the puck rides up the coloured scale while the figure counts with it, the bell rings and the fans cheer | `value`, `decimals`, `unit`, `label` + the game's props |
| `blocks/steps.html` | "Spring!" Up to four steps as floating islands: the hero jumps from island to island on the beat, every landing knocks out a coin and lights its step in the list, the last island holds the goal flag | `s1`–`s4`, `beats` + the game's props |
| `blocks/chart.html` | "Stapel!" Up to six values as stacks of crates the hero throws one by one, each stack exactly as tall as its value while the value over it counts; then the hero leaps onto the crowned stack | `caption`, `unit`, `values`, `labels`, `suffix`, `decimals`, `highlight` + the game's props |
| `blocks/place.html` | "Finde!" A place as a level: a harbour town on a quay over the sea with a lighthouse turning its beams; the frame goes dark, a searchlight tries the boat, a house and a tree and locks onto the place, a pin drops onto it and a card names it | `kicker`, `name`, `detail` + the game's props |
| `blocks/boss.html` | Signature: the boss stage. A robot drops into the arena under its name plate with three bars of health; three rounds on the beat (it throws a letter, the hero jumps it and throws a star at the red spot), every hit takes a bar and knocks one move out to its slot in the list; then it bursts into confetti | `boss`, `c1`–`c3` + the game's props |
| `blocks/outro.html` | The end, a results screen: the gold sunburst, the closing line slams in, the score counts up on a card with one tick per level, the hero holds up the cup on the podium among the fans, a pill says goodbye | `kicker`, `title`, `label`, `score`, `levels`, `line`, `out` |

The game's props (`gameProps()`): `command`, `stamp`, `faster`, `stage`, `lives`, `speed`, `speedup`, `out`. A game needs its won moment plus 1.6 s; at the defaults that is about 7 s for `statement`, 5 s for `number`, 7.5 s for `steps`, 7 s for `chart`, 5 s for `place` and 8.5 s for `boss`; the title wants 3 s and the outro 5 s. Raise `speed` from game to game and set `speedup` on the game where it rises: the film gets faster as it goes, and the boss comes last. Copy a block into `scenes/` and change it freely: a new game starts from its verb (catch, hit, jump, stack, find, dodge, sort, pump, balance), its one command, and the thing of the topic that is played with.

## Kit

| File | What it holds |
| --- | --- |
| `kit/toon.js` | `C`, `LOOKS`, `mix`, `stage`, `shape`, `line`, `tube`, `flat`, `dropped`, `P` (circle, ellipse, rect, poly, star, blob, heart), `cluster`, `gloss`, `backdrop`, `halftone`, `burst`, `confetti`, `puff`, `speedLines`, the cast (`hero`, `fan`, `bot`), the things, and the easings `boing`, `outBack`, `inOut`, `smooth`, `stepRand` |
| `kit/game.js` | `gameProps`, `timing`, `pulse`, `hud`, `drawHud`, `fuse`, `exitOf`, `iris` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `bySize`, `markup`, `splitWords`, `fitText`, `count`, `between`, `ease`, `spring` |
| `kit/theme.css` | Tokens, Bagel Fat One and Baloo 2, `.stage`, `.ui`, the shouted faces (`.cmd`, `.title`, `.figure`, `.stamp`, `.speedup`), `.card`, `.pill`, `.text`, `.label`, `.badge`, `.tick` |

A new game: `const world = bySize(ctx => stage(canvas, ctx.width, ctx.height))`; every frame `const S = world(ctx), T = timing(props, beats), H = hud(ui)`; `backdrop(S, LOOKS.catch, time, {cx, cy})`, the floor, the game drawn through `dropped(S, () => …)` with its events on `T.p0 + k × T.beat`; then `drawHud(S, H, T, time, props, {won, at, stampAt})` and `iris(root, time, props, W, H, [heroX, heroY])`. Lay the words out first and give the game the room they leave. Return the words, the hero and the game's hero object as `{ actors: [{ id, x, y, w, h }] }`.

## Don't

- No shape without its ink line, no second line weight, no soft, grey or sideways shadow, no gradient, no texture, no photo.
- No studio, host, buzzer or TV frame: the game is the picture.
- No pixels or tiles, no Ben-Day dots over the figures, no speech balloons.
- No two shouted words at once, no command longer than two words, no text in the HUD's rows.
- No game without its clock: the command, the fuse and the stamp come in every game; the title and the outro have none.
- No character, robot, mascot, controller, logo, sound or game of a real company, show or studio; the hero, the fans and the boss are this preset's own. No real product on a screen.
- No flicker every frame; no camera shake except the short shake of a landing or a hit (0.35 s).

## Pitfalls

- The coloured copy behind a shouted word sits in `::before` (`content: attr(data-text)`). At an offset smaller than half the ink stroke (0.07 em against 0.085 em) the front word's line covered it; it is 0.12 em now. With `z-index: -1` it fell under the canvas until the word got `isolation: isolate`.
- blank's `fitText` compared the whole-pixel `scrollWidth` with a fractional width (W − 14 vmin is 928.8 px in 9:16), and every title and caption outside 16:9 shrank to its minimum. The kit's `fitText` allows a pixel. Titles also reset their words' slam transform before fitting, or a word still at 2.3× measures too wide when the frame size changes.
- Default paragraph margins made the cards half again as tall: `.card p { margin: 0 }`.
- Sizing the command from its number of letters failed with Bagel's wide capitals; the command and the stamp are measured and scaled into their room once per text and frame size.
- In 1:1 the badge, the tag with its tick and the hearts ran into each other in the top row; in 9:16 the tag sat on the card. The tag now has its own row in 9:16 and shares a smaller top row in 1:1.
- The stamp landed on the figure in `number` and on the hero in `chart` and `boss`: every block puts it where the game has left room after the win.
- The fans at the foot of `number` were cut by the fuse; they stand on the floor beside the hero.
- In `chart`, crates of one size drew 12 % and 5 % as the same single crate. Stacks are now exactly as tall as their values: a column holds a whole number of crates of equal height, so a small value is one flat crate. The value over the crowned stack ran into the tag when the hero stood on it: the stacks are fitted under a limit that leaves room for the hero, the crown and the value. In 16:9 the last label touched the bomb at the end of the fuse; the stacks end 12 vmin short of the right edge.
- In `place` a lighthouse on a tall cliff turned half the frame into one flat lilac slab and its pin ran into the tag; the town stands on a low quay island now, right of the tag.
- The boss's angry eyes came out as crossed bow ties (points in the wrong order); a hit flash of 0.16 s whitened the robot in too many frames and lasts 0.1 s now.
- The boss's name plate was placed from the move cards' widths before this frame had set their text and size, so the first frame differed from the rest. Text and size first, then measure.
- The headband's tails first read as the brim of a cap; they are thin tapered ribbons that droop at rest and fly when the hero moves.

## Lineage

Inspired by the Microgame Frenzy style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
