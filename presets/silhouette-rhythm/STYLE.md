# silhouette-rhythm: art direction

Posters of black silhouettes on flat, bright colour fields, and a film that keeps a beat. Two or three fields meet at hard edges (a sky in two bands, a frame split down the middle, a black ground), and everything that stands in them is a solid black shape: a runner, a climber, a head in profile, a town, a bridge, a crane. The beat is 120 a minute, and everything lands on it: the fields cut to the next pair of colours on a bar, people move pose to pose so that every move arrives on a beat, and the words are cut in on the beat, never faded. Distance is a darker shade of the field behind, never a gradient, and a quick move leaves its earlier poses behind as echoes printed in that shade. For films with a pulse: sport and training, health and movement, music, teams and events, and any explainer that should move to a beat.

It is flat ink and a beat. Spy titles (`spy-titles`) lay cut paper of several colours with grain and gate weave on a coloured ground and move it like a rostrum film to swinging jazz; the shadow play (`shadow-puppet`) is coloured hide glowing on a lit cloth; Swiss motion (`swiss-motion`) and Bauhaus shapes (`bauhaus-shapes`) are posters of type and geometry without people. Here every figure is a clean black silhouette of a body in motion, on bright fields with no paper, no grain and no light, and the cuts, the poses and the words keep one tempo.

This file is the look contract: palette, medium, shapes, things, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must read as a poster printed in flat inks: two or three fields of bright colour meeting at straight, hard edges; every figure one solid black shape with a clean outline and nothing drawn inside it; what is far away a darker shade of the field behind it, flat; type black on the fields or cream on the black, wide and heavy, the word that matters reversed out of a black slab. A frame fails if anything has a gradient, texture, grain, glow or highlight; if two fields meet in a soft edge; if a figure is grey, coloured, outlined or has a face, eyes or the folds of its clothes drawn in; if a pose is broken (a knee bent the wrong way, an arm through the chest, a foot sliding on the ground); if a figure is cut off anywhere but at the edge of the frame or behind the black; or if the smallest word cannot be read at 1080p.

## Palette

The fields, the black and the shades live in `kit/rhythm.js`; the type's colours in `kit/theme.css`.

| Token | Value | Role |
| --- | --- | --- |
| `INK` / `--ink` | `#0d0c10` | Every silhouette, the ground, the slab behind a marked word, type on the fields; the background in `video.json`. |
| `CREAM` / `--cream` | `#fff3e0` | Type on the black ground (`.light`), the labels under a chart. |
| `FIELD.lemon`, `.tangerine`, `.coral`, `.rose`, `.lilac` | `#ffd23f`, `#ff7a3c`, `#ff8a70`, `#ff5e8a`, `#b79fff` | The warm half of the fields. |
| `FIELD.sky`, `.mint`, `.lime`, `.cream`, `.peach` | `#5cc5ff`, `#3fd6a0`, `#c3ec4c`, `#fff0d8`, `#ffb27d` | The cool and light half. Every field is light enough for a black figure and black type to stand on it. |
| `PALETTES` | six pairs `{ top, low }` | The order the cuts go through: lemon over tangerine, rose over lilac, mint over sky, cream over coral, lime over mint, peach over rose. |
| `shade(field, depth)` | the field mixed toward `INK` | Distance and echoes: a far town at about 0.34, lamps and cranes nearer at about 0.62, an echo at 0.22 to 0.4. Always the shade of the field the thing stands in front of. |
| (slab letters) | `--slab-text` | The letters of a marked word: the colour of the field behind it, set per frame. On black the slab turns cream and its letters black. |

There is no other colour and no tint: one pair of fields at a time, black, cream for type on black, and shades of the fields. A scene's pair changes on a cut, never by fading from one to the next.

## The medium, and how the kit makes it

- **The stage.** `stage(canvas, {width, height})` in `kit/rhythm.js` holds one scene's canvas: `st.F` is the format (`wide` 16:9, `tall` 9:16, `square` 1:1), `st.u` one vmin in px. Every render starts with `st.fill(INK)`, so no pixel of the frame before survives; then the fields as `st.rect()` (they meet on whole pixels: hard edges), and the silhouettes from the back to the front with `st.ink(path, colour)`. `st.within(box, draw)` clips what `draw` lays to a panel.
- **The beat.** `BEAT` is half a second (120 a minute), a bar four beats. `slot()` says which bar or beat a moment is in; `paletteAt(time, PALETTES, {every, first, until})` gives the pair of fields for that moment, cutting every `every` beats; `hit(time, {every})` is a kick on every beat (up in 0.06 s, dying away over a third of a second) for a nod or a bounce; `pulse()` a sharper one; `snap(b, move)` turns a count of beats into pose-to-pose timing, holding each pose and moving only in the last part of the beat so that the move arrives on it; `freeze(time, at, hold)` stops a scene's clock for a held frame.
- **People.** `person(pose, {x, y, h, flip, hair})` in `kit/figures.js` is a body in profile, 100 units tall, as one Path2D of one winding: limbs with real widths along them (calf, thigh, forearm), round joints, a head with brow, nose, lips and chin, a ponytail, short hair or a bun, shoes. `x`, `y` is the ground under the hips; the lowest shoe stands on it, `air` lifts it. `bust({x, y, size, nod, sway, hair})` is a head and shoulders in profile for a portrait, the head turning on the neck without a seam.
- **Poses and moves.** A pose is a set of angles (`lean`, `neck`, `head`, `sh`/`el` for the arms, `hip`/`kn`/`an` for the legs, `air`, `tail` for the ponytail). `POSE` holds the ones to hold (`stand`, `ready`, `arms` up in a V, `marks`, `set`, `drive`, `leap`, `crouch`, `tuck`, `land`, `hands`); `blend(a, b, t)` goes between two. `stride(f, 'sprint' | 'jog' | 'walk')` is a running or walking cycle (one cycle is two steps; the near foot lands at 0), `strideLength(kind)` how far the ground moves per cycle so the feet never slide; `leap(s)` a running leap that starts and ends in a sprint, `hop(s)` a standing hop from a crouch to a landing.
- **Echoes.** A quick move can leave its earlier poses behind: draw `person(pose(t_earlier))` where it happened, before the figure, in `shade(field, 0.22–0.4)`, clipped to each field so it takes that field's shade. Two to four echoes, and only once the figure has moved clear of them.
- **The world.** `skyline()` is a row of buildings with spires, water tanks, chimneys and now and then a tower crane, the same row however far it slides; `lamp()`, `crane()` (a container crane whose box lifts), `bridge()` (a tied arch with hangers and piers), `bird()` (a gull seen from ahead, wings from down to up), `grass()`, `tree()` and `floodlight()`. All are Path2Ds in px, filled in black when near and in a shade of their field when far.
- **Type** is HTML over the canvas. `setLines()` sets a text in lines (a marked word in its slab), fitted to a width and a number of lines; `punch(el, time, {at, step, by, out})` cuts the lines (or words) in on the beat, each with a short kick (a little larger, settling in 0.14 s), and cuts them away again at `out`, the last first. `at()`, `capTopIn()` and `metrics()` place type by its cap height.

## Shapes, line and light

- Every thing is a filled shape. A thin thing (a cable, a hanger, a hoist line, a lamp's arm) is a narrow filled band, never a stroke. Nothing has an outline, a highlight or a drawn detail inside it.
- Silhouettes are clean and smooth: limbs taper, joints are round, a face in profile has a brow, a nose, lips and a chin, hands are fists or open, shoes have a heel and a toe. At the sizes the blocks use (a figure from a tenth to half the frame high, a close-up of the legs or the head) the outline holds without facets.
- Depth is only order and shade: the far town in a light shade, lamps and cranes nearer in a darker one, the people and the ground in black. No perspective, no scale toward a horizon, no blur.
- No light at all: no sun, no glow, no rim light, no shadow on the ground. The fields are flat ink from edge to edge.
- Fields are rectangles split straight across or straight down, with the ground in black under them; a panel of a strip is the same poster in a box with a thin black gutter.

## People, places and things

- **People** are athletes and everyday movers seen exactly side on: runners, a climber on steps, someone on top of a column, joggers on a bridge, a head in profile. They wear nothing that shows (the outline is the body and the shoes), have a ponytail, short hair or a bun (`hair: 'tail' | 'short' | 'bun'`), and carry nothing in their ears or hands. Never a dancer posing on a single neon field, never earphones or a cord, never a celebrity's pose, a team's kit, a number on a vest or a logo.
- **Moves** are sport moves with a clear shape at each beat: a sprint, a jog slowing to a walk, a leap at full split, a hop with knees tucked, a crouch, arms thrown up in a V on arrival. Choose a pose for each beat and let the kit move between them; never a pose that is only halfway.
- **Places** are a town as a row of roofs (a shade), a river with a bridge, a quay with cranes, lamps along a road, grass on the ground. One place per scene, seen from the side, across the frame.
- **Things** are few and large: stairs, columns, the figures of a number standing on the ground like buildings. A scene has one figure that matters (or a small group, each its own size) and the world behind it in shades.

## Type

- Unbounded (bundled in `kit/fonts/`, SIL OFL 1.1) in 800: wide, heavy and round-cornered, for titles, sentences, numbers and the values of a chart. Figtree (bundled, SIL OFL 1.1) in 500 and 700: a clean geometric sans for text, labels and spaced capitals.
- `.title` at 8.6 vmin, fitted to its box between 5 and 16 vmin: titles, a place's name, the closing line. `.headline` at 5.4 vmin: a sentence, a caption. `.text` at 3.3 vmin, Figtree 500: what a number means, the steps, details. `.caps` in spaced capitals at 2.3 vmin, Figtree 700: kickers, sources, labels. A big number is drawn in Unbounded on the canvas so that it stands on the ground as a silhouette.
- Type is black on the fields and cream (`.light`) on the black ground; `*word*` is reversed out of a black slab, its letters the colour of the field behind (a cream slab with black letters on the black). Type sits on open field or on the ground, never over a figure or the far town.
- Three sizes in a frame at most, all flush left.

## Motion

- Everything keeps `BEAT`. Words are cut in on beats (a line or a word per beat, half a beat when there are many), the fields cut on bars (or every two bars where there is reading to do), a column, a step or a figure of a number rises in the quarter of a second before its beat and stops on it, a hop or a leap lands on a beat, arms go up on the beat after the last thing arrives. Start and cut clips on whole beats (multiples of 15 frames at 30 fps), so the beat runs on across cuts.
- People move pose to pose: hold, then move in the last part of the beat. Running is the exception: the stride runs continuously at two cycles a second, so a foot lands on every beat and every off-beat, and the ground, the lamps and the far town slide under it at their own speeds.
- A leap can be frozen at its top for a beat (`freeze()`), with its echoes printed behind it; the strip in the signature prints one moment of a slow leap on each beat.
- Cuts, not dissolves: a field changes colour in one frame, a panel lights up in one frame, a word appears in one frame with a small kick. Nothing fades, blurs or slides in from the side, except figures that run or hop in and out.
- Exits take about a second: at `out` the words are cut away, the last first, a quarter of a beat apart; half a beat later the things that rose sink again in reverse order, and a runner hops or runs out of the frame. The outro cuts the fields to black and leaves its line in cream.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames (the caches hold measured metrics, set lines and stride lengths, which depend only on the props and the size). Every render starts by filling the whole canvas. A second rendered after any other second, in either order, gives the identical frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a runner sprints past a far town and its lamps, the camera running along; the fields cut after the first bar; at 3 s she is at the top of a leap and freezes there for a beat, three echoes behind her, on a third pair of fields; the title is cut in word by word beside her (above her in 9:16) | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence beside a big head in profile: the frame split down the middle (across in 9:16), the head nodding on the strong beats, the ponytail following; the lines cut in one per beat, the source after them; the fields cut every bar | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One number whose figures stand on the black ground like buildings, rising one per beat; a runner rides the first one up and hops to the top of each next one as it arrives, then throws her arms up; the unit and what it means in cream on the ground under it | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Four steps of a stair rising out of the ground, one a bar, each numbered; a climber hops onto each as it arrives and strikes a pose there (ready, pushing off, running, arms up), leaving that pose on the step in a shade; the four steps listed beside (above in 9:16 and 1:1), each landing with the climber | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Up to six values as black towers on the ground, rising one per beat with their values reversed out of their tops; a figure rides the one that matters up and throws its arms up when the last has landed; the labels in cream under them | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A river town: the far roofs in a shade, two container cranes lifting a box on every bar, a tied-arch bridge in black over a river in the colour of the sky, joggers crossing both ways, three gulls where the sky is free; the place's name word by word, a line about it; the fields cut every two bars | `kicker`, `name`, `detail`, `out` |
| `blocks/outro.html` | The last runner comes in at a sprint, eases off over a bar, leaving echoes, stops and throws both arms up, and the fields cut on each of the next four beats; the closing line word by word, a small line under it; at `out` the fields cut to black and the line turns cream | `kicker`, `line`, `sign`, `out` |
| `blocks/beatcut.html` | Signature: one runner, cut on the beat. Bar one: a new framing and new fields on every beat (wide, the legs, the head and arms, from the other side). Bar two: a slow leap, and each beat prints its moment into the next panel of a strip of four (2 by 2 in 9:16 and 1:1); the caption cut in word by word on the black under it | `kicker`, `caption`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.8 s before the clip ends, 1 s for the outro so the black holds a moment. Give the title 5 to 6 s (the leap freezes at 3 s, the echoes go at 4.6 s); the statement 6 to 8 s (one line a beat from 0.5 s); the number 5 to 6 s (its figures arrive on beats from 1 s, the unit with the last, the label and the arms a beat later); the steps 9 to 12 s (a step a bar from 1 s, the climber on the fourth at 7.5 s); the chart 5 to 6 s (a column a beat from 1 s); the place 6 to 8 s; the outro 6 to 7 s (the arms go up at 3.5 s); the signature 6 s (the strip is complete at 4 s). Keep a block's words short enough to land in its first few beats.

## Kit

| File | What it holds |
| --- | --- |
| `kit/rhythm.js` | The medium: the beat (`BEAT`, `slot`, `pulse`, `hit`, `snap`, `freeze`, `ramp`, `E`), the colours (`INK`, `CREAM`, `FIELD`, `PALETTES`, `paletteAt`, `shade`, `mix`, `hexRgb`), `stage()` (`fill`, `rect`, `poly`, `disc`, `ink`, `within`, `ctx`, `F`, `u`), the type (`setLines`, `punch`, `at`, `capTopIn`, `baselineIn`, `metrics`) and small helpers (`frame`, `hash`, `seedOf`, `noise1`, `lcg`, `lerp`, `clamp`, `TAU`) |
| `kit/figures.js` | What stands in the fields: `person()`, `bust()`, `joints()`, `BODY`, `POSE`, `blend()`, `stride()`, `strideLength()`, `leap()`, `hop()`; the world (`skyline`, `lamp`, `crane`, `bridge`, `bird`, `grass`, `tree`, `floodlight`); the shape helpers (`shapes`, `smooth`, `curve`, `circle`, `ellipse`, `ribbon`) |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `splitWords`, `markup`, `fitText`, `count`, `between`, `ease`, `interpolate`, `random` |
| `kit/theme.css` | The black and the cream as tokens, Unbounded and Figtree, `.stage`, `.type`, the type classes, the slab of a marked word, `.light` for type on black, the lines `.ln`, words `.word` and runs `.run` that `punch()` cuts in |
| `kit/fonts/` | Unbounded 800 and Figtree 500 and 700, latin and latin-ext, with their licences |

A new scene: in `once()`, `const st = stage(canvas, {width, height})` and a layout for `st.F.wide`, `st.F.tall` and the square; in `render`, `st.fill(INK)` first, the pair of fields from `paletteAt()`, the far things in `shade()` of their field, the ground, then the people in black from `person()` with poses from `POSE`, `stride()`, `leap()` or `hop()`, timed by `BEAT` so that every move arrives on a beat. Set the words with `setLines()` and cut them in with `punch()`; return the main figure and the main type as actors.

## Don't

- No gradient, texture, grain, paper, glow, sun, sunset, reflection on water, haze or blur; no shadow on the ground. The fields are flat ink.
- No outlines and no strokes; no detail drawn inside a silhouette (no eyes, no mouth line, no folds, no seams, no number on a vest).
- No dancers posing alone on a single neon field, no earphones or cords, nothing that recalls a known advertising campaign, a sports brand, a club, a team kit, a mascot or a famous athlete's pose.
- No flock of birds moving as one on the beat and no long-legged wading birds: birds are a few gulls on their own wingbeats, far away.
- No pieces of coloured paper on a coloured ground (that is `spy-titles`), no glowing coloured figures on a lit cloth (that is `shadow-puppet`).
- No fade, dissolve, wipe or slide between fields or for words: cuts only, on the beat.
- No pose held halfway between two poses, no foot sliding on the ground, no limb cut off in the middle of the field.
- Not more than one pair of fields at a time, except in the panels of the signature's strip.

## Pitfalls actually hit

- The fields were laid at fractional pixel edges, so their anti-aliased seam was blended over whatever the frame before had left there, and a frame changed with the order of rendering. `rect()` now meets on whole pixels and every render starts with `st.fill(INK)`.
- The torso took its front side the way a limb does, but its axis points up where a limb's points down, so the chest stood out of the back. The torso turns that side round.
- The ends of the upper arms poked out of the shoulder as small steps, visible in close-ups. The arms now start at the joint and the shoulder cap is a touch larger.
- A ponytail drawn as a thin curve pointing back read as a horn. It is now a thick tapered bundle that leaves the tie backwards and falls toward the neck.
- Shorts drawn over the hips looked like a holster. The silhouette is the body and the shoes only.
- The far town picked a crane's direction with its sequential random generator only for buildings in view, so the cranes turned round as the town slid. Every choice is now taken from a hash of the building's index.
- `punch()` wraps an element's children into one run when it has no lines, which collapsed the steps' number-and-text grid into one narrow column. Each step now carries its own `.ln`.
- A chart value was drawn for a column that had not risen, because the overshooting easing is not exactly 0 at its start. Columns are skipped until their rise begins.
- A sinking step took its number down inside the step below it. The number is clipped to its own step's face.
- Gulls flew across the place's name in 9:16 and 1:1. They glide where the sky is free, beside the type or under it, found from the type's layout (its transformed box moves with the kick).
- Echoes printed right behind a runner who had hardly moved read as a smear. An echo appears only once the runner is clear of it.
- The strip of four panels as rows in 9:16 made the runner tiny. Tall and square formats set the panels two by two.

## Lineage

Inspired by the Silhouette Rhythm style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
