# telestrator: art direction

A match analysis as television does it at half-time, with a match of our own. A floodlit stadium stands at night: a striped pitch of 105 × 68 m, LED boards round it, two tiers of stands full of people under roofs lined with lamps. Two invented teams play one move, a counter-attack of thirteen seconds in which Weiß lose the ball in midfield and Blau score at the near post. The broadcast cameras film it from where they always stand: high on the halfway line, high behind the goal, on a tall tactical gantry, tight on one player, straight down. Then the analyst takes over. The picture freezes and drains of colour, the camera pushes in, a spotlight lifts the key player out in full colour, and a glowing pen draws on the grass in perspective: a ring round his feet, his run, the lane the ball will take, the gap between two defenders with its width in metres. Every mark is built in metres on the pitch, so it lies under the players' feet and stays put when the camera moves. The film's facts become the analysis: a sentence is the analyst's strap over a frozen frame, a number is a distance measured on the grass, steps are the stations of the move on a tactics board, a comparison is a shot map or the final card.

Beside its neighbours: `visual-investigation` reconstructs an event from evidence and pins times and places to it; here nothing is evidence, it is a game explained by the people who broadcast it, and the marks are coaching ink, not proof. `whiteboard` and `tablet-sketch` draw a picture from nothing while you watch; here the picture exists and moves, and the pen writes on top of it, in its perspective. `hologram-hud` builds glowing objects out of light in a dark room; the glow here is only the ink's, laid flat on real grass under real floodlight. `editorial-data` tells a data story on paper; this preset's charts are the broadcast's own, a shot map on the pitch and a result card on the picture.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame of a live football broadcast: there is a pitch in it, seen through a camera that a stadium could really have (or straight down on the tactics board); the picture says what state it is in (the camera's name when live, STANDBILD when frozen, ZEITLUPE in slow motion); every mark of ink lies on the grass in the camera's perspective, under the players, in the one colour that belongs to its meaning; the words sit on a strap, a chip, a card or a shaded side, never loose on the grass; and the figures are measured on the pitch or come from the brief. A mark that floats in screen space, a word on bare grass or an ink colour used for two meanings is a defect.

The reference style fell short in ways this one must not repeat. It worked over filmed matches of real clubs, with their crests, kits, sponsors on the boards and a real club's name in the score bug. Its highlights were drawn on the screen and not on the ground: a soft blob behind a player and arcs that bent through the air and slid when the picture moved. Its split screens drew different arrows in each half, so the two views did not show one moment. Its labels mixed languages and styles from frame to frame. It had one kind of ink, with no measures, no distances and no numbers taken from the pitch. Test every frame against that list.

## Palette

Tokens in `kit/theme.css` (and `INK` in `kit/ink.js`, `TEAMS` in `kit/match.js` for the canvas):

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#070b10` | Outside the picture: the gutter of a split screen, the surround of the boards; the film's `background`. |
| `--panel` | `#0b1219` | Straps, chips, cards, the bug's team chips, at 85–93 %. |
| `--panel-2` | `#142030` | A raised strip: the bug's clock. |
| `--text` | `#f4f7fa` | Words and figures; the score's light block; the measuring ink. |
| `--mute` | `#93a1b0` | Second lines, units, roles, the key to the ink. |
| `--faint` | `#4b5866` | Steps still to come, hairlines. |
| `--run` | `#ffe03a` | Ink for the key player: his ring, his run, his tag; the `*word*`; kickers and the strap's edge; goals on the shot map. |
| `--ball` | `#3ee6ff` | Ink for the ball: passes, lanes, shots. Also the ZEITLUPE tag. |
| `--fault` | `#ff3d5a` | Ink for what the defence got wrong: the gap, a lost ball, a blocked shot. |
| Blau | `#2456e8` shirt and socks, white trim, `#f3f5f8` shorts; keeper `#8b5cf6` | The team that attacks to the right (+x). |
| Weiß | `#eef0ec` shirt and socks, `#18213a` trim and shorts; keeper `#24272e` | The team that defends. |

The pitch's own colours are worked out in the shader: two greens for the mowing (`#1e5322`, `#2a672b`), worn patches toward olive in the goalmouths, chalk lines at about `#dbe6db`, a night haze of `#1c242e` with distance, a sky from `#12171f` at the horizon to `#030509` overhead. The crowd is coats in greys and browns, a third of it in Blau's blue, an away block in white and navy.

Ink is always one of the four ink colours, glowing (a halo in its colour, a core mixed 55 % toward white). The team colours never become ink, and the ink colours never dress a team.

## The medium, and how the kit makes it

Four layers, made fresh every frame from the clip's time:

1. **The stadium** (`kit/arena.js`, WebGL2): the pitch is one quad whose grass is computed per pixel (stripes every 5.25 m along and 5.67 m across, noise in three sizes faded out where it would flicker, wear, a floodlight pool) and whose markings are signed distances, anti-aliased at any range. LED boards 0.95 m high play three abstract patterns (sliding chevrons, a sweeping bar, two tones), changing every 7 s, never a name or a mark. Two tiers of stands each side, roofs with lamp strips, corners closed in dark. The crowd is painted once into a 4096 × 1024 texture (rows of seats 0.47 m wide, people with heads, coats and scarves) and sampled with mipmaps and a little softness, as a long lens sees what is behind the focus.
2. **The ink** (`kit/ink.js`), on its own canvas, under the players: every mark is a polygon in metres on the grass projected through the view's camera, so it shrinks with distance, bends with the perspective and is clipped to its view.
3. **The players, the ball and the goals** (`kit/figures.js`): each player is a skeleton in metres (hips, knees, ankles, toes, spine, shoulders, elbows, wrists, head) posed by his stride, a kick, a keeper's dive or a celebration, projected joint by joint and drawn as round capsules, far limbs darker, with a highlight along each limb and a number on the back. Each casts four faint shadows away from the four corners of the roof and a contact shadow. Posts, bar and net panels are sorted with the players by depth.
4. **The graphics** (HTML over the canvas): bug, camera tag, straps, tags, labels, cards.

The match (`kit/match.js`) is a table: the move's key players follow keyed paths, the others keep their team's shape around the ball with a delay of about 0.8 s, the ball is carried, passed, cut out and shot by events, and everything is sampled at 30 Hz once, so any frame is a lookup and seeking is exact.

The freeze is a filter on the composed picture (colour to 12 %, light to 70 %, a touch of contrast), drawn under fresh ink; the players in the spotlight are drawn again on top in full colour with a soft warm halo, so they stand out of the grey like a lifted cut-out. Blurred backdrops (statement, outro) are the same picture through a blur and a darkening.

## Shapes, line and light

- **The ring**: 1.2 m round the feet, 0.17 m wide, drawn clockwise from the left in 0.4 s, a faint fill inside once closed.
- **The run**: a band 0.36 m wide that tapers in from its start, with an arrowhead 1.7 m long lying flat on the grass; always the player's real path between two moments of the move.
- **The pass**: dashes 1.1 m long along the ball's real path; a lofted ball also leaves a faint line on the grass; a small ring where it arrives.
- **The lane**: a corridor 3.2–3.6 m wide from the passer to where the ball will be met, brighter edges, fill rising toward the end.
- **The gap**: a measure between two defenders, with ticks and arrowheads at both ends, and a red band of open space behind them toward the goal; its width in metres on a label.
- **The tape**: a white line 0.14 m wide along a run with a tick every 5 m and the metres beside each tick.
- **The pen**: wherever ink is still being laid, a white-hot dot with a halo in the ink's colour; its size follows the distance but never grows past about 1 vmin.
- **The spotlight**: a cone of soft white light from 16 m up onto a disc round the player, added to the picture, only while frozen.

Light comes from the floodlights: an even field, the four shadows under every player, the haze toward the stands. Nothing else glows but ink, the lamp strips and the LED boards.

## People, places and things

- **Players**: twenty-two of our own, by team and number only (no names), heights from 1.74 to 1.91 m, six skin tones, hair in three cuts, boots in five colours, keepers in their own kits with gloves. They are not caricatures: proportions are an athlete's, faces are not drawn.
- **Teams**: Blau and Weiß, named after their kits. The names can be changed with `teams`, the kits cannot: never dress them as a real club, never give them a crest.
- **The ground**: our own stadium; its name in the place block is invented (default "Stadion am Kanal"). No sponsor, no brand, no league, no competition anywhere: boards and roofs carry only abstract light.
- **Roles**: the analyst's words for positions by number (Sechser, Zehner, Linksaußen, Mittelstürmer, Innenverteidiger …), from `ROLES` in `kit/match.js`, set in condensed capitals on the tags.
- **Data**: every number either comes from the pitch (a gap, a run) or is example data that the brief supplies; the shot map and the final card always carry a source line that says so.

## Type

Saira, from one variable font at two widths (SIL OFL 1.1, `kit/fonts/`):

- **Saira Condensed** (width 75, weights 700–800, capitals with 0.08–0.14 em of tracking) is the broadcast's voice: the score bug, the camera tag, kickers, the player tags, labels, view names, the key to the ink, figures. Figures are tabular and set at 15–17 vmin in the number block, 7–9 vmin in totals.
- **Saira** (normal width, weights 500–800) is the analyst's voice: titles and sentences at 700, captions and second lines at 500–600. A title is 8–10 vmin, a strap's sentence 4–6 vmin, fitted to two or three lines with balanced breaks.

German numbers throughout (14 m, 1,31 xG, 41 800), units after a thin space, minutes as "62. Min.". `*Word*` turns yellow; one per sentence. Uppercase is CSS, so ß becomes SS in tags (WEISS, LINKSAUSSEN), as broadcast graphics write it.

## Motion

The picture never stops unless the analyst stops it, and the graphics never move unless they come or go.

- **Live**: the match at its own speed; the camera follows the ball smoothed over the last 1.2 s, leading it by 4 m toward the attack. No cuts inside a block; a camera change is a block change.
- **Freeze**: colour drains in 0.45 s (out-cubic) while the camera pushes in over 1.2 s (in-out cubic) to frame every mark; the clock in the bug stops; the tag turns to STANDBILD. Colour returns in 0.35 s.
- **Slow motion**: 0.25–0.6 × match speed, the tag ZEITLUPE in cyan.
- **Ink order** in a freeze: spotlight and ring (0.3–0.75 s after the freeze), the run (0.8 s), the lane (0.5 s), the gap (0.6 s) with its label after it. On the tactics board, ink is laid with the play itself: a pass is drawn while the ball travels.
- **Graphics in**: a strap, chip or card wipes open from its coloured edge in 0.3 s (out-cubic); its words slide in from the left 0.04–0.07 s apart. The bug and camera tag are on from the first frame of a block, because the broadcast is already running; only the title wipes them in.
- **Hold**: graphics are still. The picture keeps moving or holds frozen.
- **Out** (`out` prop): graphics wipe shut over their words in 0.3 s (in-out cubic), ink fades in 0.2 s, the picture stays for the cut.

No flash, no shake, no zoom punch, no whip pan. The only bright change is a freeze's colour leaving and coming back.

## Blocks

Every block has `out` (second at which its graphics leave; 0 = they hold to the cut). Player ids are `B11` or `W4`, or a bare number for Blau. Play seconds refer to the move: 0 is a pass in midfield that Blau's 6 cuts out at 0.6, the goal goes in at 7.05, the move ends at 13.

| Block | What it shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The match live from the main camera, the bottom shaded; bug and camera tag wipe in, then the kicker, the title word by word, a yellow rule drawn under it, the subtitle. | `kicker`, `title`, `sub`, `start` (play second), `camera`, `teams` |
| `blocks/freeze.html` | **Signature.** Live play, then the freeze: colour drains, the camera pushes in, the key player is lifted out in a spotlight with his tag, ring and run; the lane from the passer, the gap between two defenders with its width; the strap. From `resume` the play goes on in slow motion and the player runs along his own ink. | `kicker`, `text`, `player`, `passer`, `gap` (two ids), `freezeAt`, `lead` (live seconds before), `resume` (0 = stay frozen), `camera`, `teams` |
| `blocks/statement.html` | One sentence beside one player: the player camera in deep slow motion, everything but him blurred and darkened, his ring and tag; the sentence large on the other side. | `kicker`, `text`, `player`, `at`, `speed` |
| `blocks/number.html` | A figure measured on the pitch. A run: slow motion, a tape with 5 m ticks follows the player, the metres count in the panel. A gap (`to` set): the picture holds half drained, the tape opens between the two players. `value` replaces the measured figure. | `kicker`, `caption`, `from`, `to`, `at`, `until`, `value`, `unit`, `decimals`, `camera`, `teams` |
| `blocks/steps.html` | The move station by station on the tactics board from straight above (attack upward in 9:16): each step plays its stretch while the pen draws it, leaves a numbered badge, lights its line in the list; earlier steps stay, fainter. | `kicker`, `title`, `steps` ("B6: what he does \| …", 2–5), `every` (seconds a step) |
| `blocks/chart.html` | The shot map: half the pitch from above, goal at the top; each shot's line drawn to where it went, then its mark sized by xG (goal, save, miss, block); totals count up; key and source line. | `kicker`, `title`, `shots` ("metres out, metres sideways, xG, Tor/gehalten/vorbei/geblockt \| …"), `source` |
| `blocks/split.html` | One moment, two cameras side by side (stacked in 9:16 and 1:1), frozen; the pen draws once and the ink appears in both in their own perspective; then both go on together in slow motion. | `kicker`, `text`, `player`, `passer`, `at`, `resume`, `left`, `right` |
| `blocks/place.html` | The ground at night from a camera high in a corner under the roof, turning slowly; a pin rises from the centre spot and the place strap hangs from it. | `kicker`, `name`, `sub`, `turn` |
| `blocks/outro.html` | The final card over the celebration, blurred: the score between the teams, the goals by minute and number, two-sided bars that meet where the match split, the credit. | `kicker`, `teams`, `score`, `goals` ("B9 62 \| W10 54 \| …"), `stats` ("Ballbesitz: 58, 42, % \| …"), `credit` |

Cameras (`camera`, `left`, `right`): `main` (the default), `end` (the default in 9:16), `high`; `auto` picks per format.

Use the move as the topic's material. A process in stations is the steps block; its turning point is the freeze; a key figure is a gap or a run; the decisive actor is the statement's player. When the topic is not football, say so in the words and let the pitch stand as the metaphor; never invent a real match, club or player to fit it.

## Kit

| File | What it does |
| --- | --- |
| `kit/theme.css` | Tokens, the two Saira widths, and the graphics: bug, camera tag, strap, tag, label, big figure, steps list, card and stat bars, totals, key. |
| `kit/kit.js` | Style-neutral helpers: fonts ready, springs and easing, words split for reveals, text fitting, check camera props. |
| `kit/m.js` | Small maths: clamps and easing, 3-vectors, 4 × 4 matrices, Catmull-Rom keys, a sine hash, colour mixing. |
| `kit/match.js` | The pitch's size, the two teams and their kits, roles, the move `KONTER` (keys, events, poses) and `Match`: positions, speeds, headings, strides, kicks and the ball at any time; paths, passes, clock and score. |
| `kit/arena.js` | `Arena`: the stadium in WebGL2 (grass and markings per pixel, boards, stands, roofs, crowd texture, sky, haze), any number of views into one canvas. |
| `kit/cams.js` | `camera()` (projection for 2D, matrices for WebGL, ground picking), `shot()` for the broadcast set-ups, `mixCam()` for push-ins. |
| `kit/figures.js` | Players as posed skeletons, shadows, the ball, the goals; `drawPitchLife()` draws them all by depth; `playerBox()` for tags and actors. |
| `kit/ink.js` | `Ink`: ring, run, pass, lane, measure, gap, tape, line, zone, spotlight and the pen, all on the grass. |
| `kit/board.js` | The tactics board: a camera straight down on an area, players as discs with numbers and a facing notch, the ball, goals and step badges from above. |
| `kit/tv.js` | The frame and its margins, `Picture` (stadium, ink, players, freeze and lifted players), camera choice and framing (`follow`, `frameOn`), bug, camera tag, tags, labels, wipes and word slides. |

## Don't

- No real club, national team, league, competition, stadium, player, kit, crest, sponsor or broadcaster, and nothing a viewer would take for one: no lookalike kits, no real stadium's roof, no channel's graphics.
- No names or marks on the boards, the roofs or the shirts; only abstract patterns and numbers.
- No ink in screen space: no circles drawn round a head, no arrows across the stands. Ink lies on the grass or it is not ink.
- No new ink colours and no ink colour for a second meaning: yellow is the key player, cyan the ball, red the defence's fault, white a measure.
- No more than three marks before a viewer has read the first; build them in order.
- No words on bare grass: straps, chips, cards, or a shaded side.
- No invented figures shown as measured: a figure is measured on the pitch, or `value` comes from the brief and the source line says "Beispieldaten".
- No flashes, no strobing boards, no camera shake.

## Pitfalls

- **A pen like a lamp.** The pen's head scales with distance, so on the player camera it once became a yellow blob larger than the player. It is capped at about 1 vmin; keep it that way when you add marks.
- **An empty strap.** Words that fade on their own while the panel wipes shut leave a dark empty box for a few frames. Words inside a panel leave with the panel (`slideWords(…, {panel: true})`).
- **The camera inside the stand.** The end camera first stood 26 m behind the goal line, inside the end stand, and a wide shot filled its foot with seats. It stands 18 m back now, over the front of the stand.
- **A mirrored board.** A camera straight down needs a hair of offset to know which way is up; on the wrong side, the board shows the pitch rotated by half a turn and Blau attack to the left. `boardCam()` places it; do not build top cameras by hand.
- **Ink over the players.** Drawn after the players, a ring sits on top of the feet and a run crosses a body. Ink goes on its own canvas under the players; only what is in the air (none so far) may go over.
- **A blank beat between steps** in 1:1, where the list shows one step at a time: a step must replace the last without fading in from nothing.
- **A strap over the key player.** In stacked split screens, a strap at the foot covers the second camera's subject; it sits across the seam.
- **The stand behind the goal.** A tall shot map widened its view about its middle and showed the dark stand above the goal; the goal line stays near the top and the view grows toward midfield.
- **The unit twice.** "14 m" with a caption that starts "Meter …" reads double; captions say what was measured, not its unit.
- **A measure in the key player's colour.** The rings at both ends of a measured gap are white like the tape; yellow would say one of them is the key player.

## Lineage

Inspired by the Sports Telestrator style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
