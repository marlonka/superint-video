# silent-film: art direction

An explainer made as a film of about 1925 and seen from a worn print. Every frame is black-and-white silver: a black that is deep but still holds the set, whites that roll off into warm silver and glow into the dark round them, heavy grain that boils in the greys. The picture weaves a hair in the gate, the exposure breathes, the projector's aperture rounds the corners, and the reel carries dust, a hair that trembles at the edge for a second, a scratch that runs down for a few seconds. Everything moves at sixteen frames a second, with the jerk of a hand-cranked camera. The scenes are played on painted studio sets built in forced perspective: a crooked alley under a gas lamp, a stairwell with a tall window's light thrown across the wall. People are drawn figures, small in the set, a long coat and a flat cap, never a face. The film speaks in title cards, white serif words on a black card inside an ornamental border, and from the newsreel it takes a special edition that spins up to the camera, a picture palace's sign that spells a number in light bulbs, a world map where a dotted route crosses the sea, and a printed card of picture statistics. For history and anniversaries, inventions and first times, stories told with a twinkle, and anything that deserves the drama of the early cinema.

It is not `rubber-hose`, the cartoon of the early 1930s: two characters with hose limbs dance to a jazz band in sepia and every word is painted on something inside their world. Here nothing dances, the figures are silhouettes on a lit set, and the words stand on cards between the scenes. It is not `double-exposure`, which shares the silver print (its print pass is this one's ancestor) but lays a landscape inside a figure, slowly, with no card and no ornament; here every picture is a single exposure on a stage, lit like a theatre. It is not `kino-montage`, the poster montage in black and one red, set on the diagonal and cut on the beat; here there is no colour but one tint over the whole print, the compositions are frontal and centred like a proscenium, and time passes in fades and irises. It is not `city-symphony`, which watches a modern city with no cast and no card; here there is always a story with people in it, told through cards. And it is not `art-deco`, whose ornament is gold and brass on lacquer and marble, lit by a raking lamp; here the ornament is a white line drawn on a black card, and only the print makes it glow.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Stage the light before the actor

Use the lamp returned by `alley` to place the reflection. Call `rain(g, W, H, t, { u, lamp })` from `kit/stage.js` after the walker and before the intertitle. Illuminate windows from far to near as the actor crosses the light. On a newsreel map, `liner(g, head, t, u)` takes a non-null `head` returned by `route`. Use it for sea passages. On a land route set the map block’s `ship` to 0.

## The frame test

Pause any frame. It must pass for a frame of a film print from the 1920s, projected: silver greys (or one tint over the whole frame), grain in every grey that changes from frame to frame, a black that is deep but never empty, whites that are warm and bloom into the dark round them, darker edges and rounded corners from the gate; a set lit like a stage, by one lamp, one window or one spot, with its light and shadows painted on the walls in hard shapes; a frontal, centred composition; words on a title card in a border, in the newsreel's world (a headline, a sign of bulbs, a name on a map) or nowhere. A frame fails if it has colour beyond one tint, a clean digital black, white or gradient, grain that stands still, a face, a modern typeface, a word floating over a scene with nothing to stand on, a lower third or a logo, or if it could be a slide: a frame that holds without grain, weave and flicker is a still, not a film.

## Palette

Tokens in `kit/theme.css` (for HTML). The scenes draw in greys only (`grey(v, a)` in `kit/film.js`, 0 black to 1 white); the print turns them into silver or sepia and lays the tint over them.

| Token | Hex | Role |
| --- | --- | --- |
| `--black` | `#0f0e0d` | The print's black: cards, the night, the sea on the map |
| `--silver` | `#87857f` | The middle grey where the grain is strongest |
| `--white` | `#ede7db` | The brightest the print gets: warm silver, never a screen's white |
| `--amber` | `#e9c27a` | The amber tint: lamplight, interiors, day |
| `--night` | `#7f9cc4` | The blue tint: night outside |
| `--sepia` | `#8f6d4c` | The sepia tone of a print gone brown |

- **Silver by default.** Every block takes `tint`: `none` (silver), `amber`, `blue`, `rose`, `green` or `sepia`. A tint is a dye over the whole frame, chosen by what the scene is: amber for lamplight and rooms, blue for night outside, rose for fire, love or alarm, green for the country. Change it from scene to scene the way release prints did, or leave the film silver; never two tints in one frame.
- **Tone is light, not colour.** A lamp's flame, a lit window, a bulb and a white letter are the brightest things in the frame and the only ones that glow; walls, streets and cards stay in the lower half of the scale.

## The medium, and how the kit makes it

- **A frame drawn in greys, then printed** (`Film` in `kit/film.js`): a scene draws its set, figures, cards and words on a 2D canvas (`film.g`) and calls `film.print()` once. One WebGL2 pass makes the positive: the gate weave shifts and turns the picture by a hair per frame, the lens softens it a little, light spreads from bright parts into the dark (halation from blurred levels of the frame above a threshold `halT`), the exposure flickers, a print curve (`con`, `gam`) keeps the black deep and rolls off the whites, grain clumps a little larger than a pixel and lives in the middle tones, the lens darkens the edges, the greys are toned silver (or sepia), the tint is laid over everything but the blacks, and the aperture rounds the corners. The print pass follows the one in this project's `double-exposure`.
- **The worn reel** (`film.dust`, run by `print`): specks of dust, mostly pale, some dark, a fibre now and then; a hair caught in the gate near an edge for about a second; one or two scratches running down the reel for a few seconds, wandering a little. All of it is seeded by the film frame, so it is the same on every render.
- **Sixteen frames a second** (`FPS`, `filmTime`, `film.begin`): `begin(time)` returns the film frame's own time, stepped to the camera's rate; every movement, the grain, the weave and the dust run on it, so motion jerks a little at any output frame rate.
- **Fades and irises**: `print({ black, white })` fades the print to black or white; `film.iris(cx, cy, r)` closes a soft circle round a point, the way an iris in front of the lens did.
- **Halation is chosen per scene**: on a black card the threshold is low (`halT` 0.15), so thin white letters and the border glow; on a set it is about 0.5, so only the lamp and the windows bloom; the sign of bulbs takes 0.26 and a strong glow (`hal` 1.2), so every bulb is a small sun.
- **Sets are painted once**: the alley, the stairwell, the brick wall and the cards are drawn into canvases when the format or a shaping prop changes (`bySize`), and only what moves is drawn each frame.

## Shapes, line and light

- Sets are built like a studio set of the time, not like a real street: walls lean, houses crowd in and tilt, windows end in points, the alley runs to a vanishing point in the middle of the frame. Their surfaces are flat greys streaked with a brush (`brush`) the way painted flats are.
- Light and shadow are painted onto the set in hard shapes, as the set painters did: the tall window's light thrown across the wall with its bars, the rail's shadow in stripes over each flight, rays round a lamp's pool on the cobbles. One key light per scene: a gas lamp, a window, a follow spot.
- Ornament is a white line on black, drawn with the ruler and compass: stepped corners, quarter fans and a crest of rays for `deco`; vines, buds and whiplash curves for `nouveau`; a rule with a diamond under a kicker; a cartouche with pointed ends; a flourish under the last word.
- Newsreel graphics are flat and printed: pale land on a black sea ruled with fine lines, dashed borders, a dotted route with an arrow head, rings that pulse; the newspaper's text greyed into columns, its picture in a coarse halftone.
- Picture statistics are one plain figure per count, set in rows, the last one cut where the number ends; never a bar or a pie.

## People, places and things

- **People are drawn figures** (`walker`): a silhouette in a long coat and a flat cap, from the side, small in the set, walking, climbing or standing, his shadow thrown by the scene's lamp. No face, no likeness, no real person. Never the tramp with bowler hat, cane and moustache, never a man hanging from a clock, never a house front falling round someone, and no other famous scene or comedian's look.
- **Places** are invented and built as sets: a night alley with a lit square at its end and the moon over it in a tall frame (`alley`, `crossing`), a stairwell on a painted wall, a brick wall with a picture palace's sign, a dark table under a lamp. Real places appear only as names on the newsreel's map (`kit/map.js`).
- **Things**: a gas lamp at the kerb and its pool of light (`lamp`, `glowAt`, `lightPool`), lit windows (`window_`), light bulbs (`kit/lights.js`), newspapers (`kit/news.js`), and the chart's figures (`picto`: person, house, bulb, car, factory, ship, tree, picked by a German or English name).
- **Newspapers are invented**: the masthead is a plain word such as "Extrablatt", the dateline a made-up number and price. Never the name, masthead or typeface of a real paper, never the name or title card of a real newsreel or studio, never a real cinema's name on the sign.

## Type

Two faces, both OFL and shipped in `kit/fonts/` (latin and latin-ext):

- **Sorts Mill Goudy** (regular and italic), an old-style serif of the period's books and title cards: every card, title, caption, place line and label. Its italic marks the word that matters.
- **League Gothic**, a condensed grotesque in the manner of the wood type the papers and posters used: the headline and masthead, the unit and the letter board under the sign of bulbs, the tags on the map.

Sizes in vmin (`u` in the kit, a hundredth of the short side):

| Role | Size (vmin) | Notes |
| --- | --- | --- |
| Title | 6.8 to 8.4, fitted down to 3.6 | Goudy in white on the cartouche, two lines (three in 9:16) |
| Title card | 7.6 to 8.8, fitted down to 4.2 | Goudy, centred; up to four lines in 16:9, six in 1:1, ten in 9:16 |
| Headline | fitted to the page | League Gothic capitals; the marked word reversed out of a black bar |
| Number | 24 to 29 tall | Lit bulbs on a board of sockets, the glyphs of League Gothic |
| Last word | 16 to 19, fitted | Goudy on the end card |
| Caption, place line | 4.4 to 5.4 | Goudy |
| Step name | 2.4 to 4.4 | Goudy on a plaque |
| Row name, value, tag | 2.8 to 4.6 | League Gothic capitals at a chart row's ends, on a map's plate |
| Kicker, sign-off, country name | 1.9 to 3.4 | Goudy; kickers in capitals spaced 0.3 em, in silver |

- A word between asterisks in a prop (`*wuchs*`) is set in italic; in a headline it is reversed white out of a black bar.
- Numbers in the film's locale (German by default: "1.250"), real umlauts and ß (words set in capitals turn ß into "SS").
- Words are drawn into the frame and printed with it, so they glow, weave and carry grain like everything else. Every text prop also stands in transparent HTML over its letters (`proxy()`), so Studio can find and retype it.
- A title card holds one thought in at most about twenty-five words. The narration does not read it out word for word.

## Motion

- **Everything steps at sixteen frames a second.** The grain, the weave, the dust and every movement change only when the film frame does.
- **The title is complete at frame 0**: the alley, the lamp, the cartouche and the title. Then life goes on in it: the man crosses the lamp's light, the flame flickers, a window lights at 2.4 s.
- **Cards fade up out of the black** in 0.4 to 0.7 s and fade down at `out` in 0.6 s, the way a title card was printed between two shots.
- **The newspaper spins up** from a speck to the full page in 1.35 s, three and a half turns with the shutter smearing it, stops dead, and the camera leans in; at `out` it spins away.
- **The sign of bulbs** switches on bulb by bulb round the frame, then chases; the figure counts up between 0.35 and 2.05 s; at `out` the lights go out row by row.
- **The iris** opens on the figure at the start of the steps, closes on the walker at the title's `out` and on the last word at the end of the outro. It is the film's transition; nothing slides, pushes or wipes like a slideshow.
- **The map**: the route runs out dash by dash from 0.6 to 2.8 s, rings pulse where it arrives, the tag appears, the camera leans in.
- **The chart**: figures are set one by one, 0.085 s apart from 0.5 s, all rows at once, so the long rows finish last.
- Every value comes from `time`; layouts are cached by frame size and the props that shape them, never by time.

## Blocks

Copy a block into `scenes/` under a meaningful name, then change its props or its code. Every block works at 16:9, 9:16 and 1:1, takes `tint` and `out` (the second it leaves, 0 to hold to the cut) and reports its main things as actors.

| Block | Use for | Key props |
| --- | --- | --- |
| `scenes/title.html` | Title over a night alley built as a painted set: crooked houses in forced perspective, a lit square at the end, a gas lamp, a man in a long coat crossing its light, the title on a cartouche over the roofs; the iris closes on the man at `out` | `kicker`, `title` |
| `blocks/intertitle.html` | The signature: a title card, white serif words on black inside an ornamental border, fading up and down, glowing in the print | `kicker`, `text`, `frame` (`deco` or `nouveau`) |
| `blocks/statement.html` | One sentence as the headline of a special edition: the paper spins up out of the dark and stops, masthead, dateline, headline, deck, columns and a picture | `masthead`, `dateline`, `text`, `deck` |
| `blocks/number.html` | A figure in light bulbs on a picture palace's sign on a brick wall: chaser bulbs, the count, the unit in smaller bulbs, a kicker, the meaning on a letter board under the sign | `value`, `decimals`, `unit`, `kicker`, `label` |
| `blocks/steps.html` | A stairwell on a painted set: a landing for each step with a plaque and a Roman numeral; the iris opens on the man at the foot, he climbs, each plaque lights as he reaches it | `caption`, `steps` (2 to 6, `;` or new lines), `stepSeconds` |
| `blocks/chart.html` | Picture statistics on a printed card: one figure per `each`, rows that fill figure by figure, the names and values, a key; the row to look at in solid black with a pointer | `caption`, `values`, `labels`, `unit`, `each`, `icon`, `highlight`, `decimals` |
| `blocks/place.html` | A place on the newsreel's world map: the countries named, a dotted route from the start, rings and a tag where it arrives, a black band with the line that says what happened; without `from`, just the place | `kicker`, `text`, `name`, `lon`, `lat`, `from`, `fromLon`, `fromLat`, `ship`, `tint`, `out` |
| `blocks/outro.html` | The end card: the last word big in a `nouveau` border, a flourish, a line of thanks, the next film announced; the iris closes on the word | `text`, `line`, `sign`, `out` (default 5) |

## Kit

| File | What it holds |
| --- | --- |
| `kit/film.js` | The medium: `Film` (`begin`, `iris`, `dust`, `print`), `TINTS`, `tintProp`, `tintOf`, the camera's rate (`FPS`, `frameOf`, `filmTime`), `grey`, `canvas`, easing (`E`, `ramp`, `smooth`, `lerp`, `clamp`), seeded `rng`, `R`, `wobble` |
| `kit/type.js` | The faces and their metrics (`SERIF`, `GOTHIC`, `METRIC`, `fontOf`), `*word*` runs (`runs`, `plain`), `measure`, `wrap`, `wrapEven`, `fit`, lettering (`letter`, `block`), the HTML stand-ins (`proxy`, `hide`) |
| `kit/ornament.js` | `cardFrame` (`deco`, `nouveau`), `rule`, `emblem`, `cartouche`, `flourish` |
| `kit/stage.js` | Sets and figures: `brush`, `nightSky`, `moon`, `cloud`, `house`, `window_`, `street`, `lightPool`, `lamp`, `glowAt`, `smoke`, `rain`, `walker`, `town`, `alley` (the forced-perspective street, with `S` to place things in it), `crossing` (a man walking through it, his shadow cast from the lamp) |
| `kit/news.js` | `page` (a special edition with masthead, dateline, headline, deck, columns, halftone picture and fold), `headline` |
| `kit/lights.js` | Light bulbs: `bulb`, `drawBulb`, `matrix` (any string as a board of sockets and lit bulbs), `around` (chaser positions round a box), `letterBoard` |
| `kit/picto.js` | `picto` figures for the chart, `KINDS`, `kindOf` (German or English name to figure) |
| `kit/map.js` | The newsreel's world map: `countries`, `nameOf`, `viewOf`, `lean`, `project`, `drawWorld`, `countryNames`, `route`, `liner`, `arcAt`, `ring`, `tag`; decoding and projection follow `comic-history`'s `kit/geo.js` |
| `kit/atlas.js` | Country outlines from Natural Earth by way of world-atlas, simplified and packed (licence in its head) |
| `kit/kit.js` | `fontsReady`, `bySize`, `count` (numbers in the locale), `clamp01` |
| `kit/theme.css` | Tokens, the two faces, the film canvas and the transparent word layer (`.words`) |

## Don't

- Colour beyond one tint over the whole frame; a clean digital black, white or gradient; grain, weave or flicker switched off; motion at the full frame rate.
- A face drawn, photographed or generated; a real person; the tramp with bowler hat and cane, a man hanging from a clock's hands, a house front falling round a man, or any other famous scene or comedian.
- The name, masthead or title card of a real newspaper, newsreel or studio; a real cinema's name on the sign; a logo.
- Words over a scene with nothing to stand on, a lower third, a modern sans-serif.
- Transitions that slide, push or zoom like a slideshow; a camera that glides. The film cuts, fades and irises; the camera leans in a little at most.
- A title card that says what the narration says in the same words, or one with more than about twenty-five words.

## Pitfalls

- **Letters without a glow.** At the default halation threshold (0.55) thin white strokes never reach it in the blurred levels, so a card looked printed by a laser printer. At 0.1 the whole card fogged. Cards take 0.15 with `hal` about 0.95.
- **Ornament too fine for the grain.** Lines thinner than about 0.3 vmin and small corner pieces disappear in the grain and the softness of the print; the borders need bold stepped corners (about 2 vmin) and fans of about 6 vmin.
- **A row of houses from the front** looked like a children's book. The set only read as a film set in forced perspective with the street running to the middle; a near house front must be darker than the street, and no door where a wall is very close.
- **The moon behind the title.** In 16:9 and 1:1 the cartouche hid the moon; it is drawn only in 9:16, where there is sky between the title and the roofs.
- **Text lines that read as redactions.** Greyed columns on the newspaper drawn as solid bars looked censored; they need thin, light, broken lines with gaps for paragraphs.
- **A paper that grows too fast.** With the scale on the same ease as the turn the page filled the frame in a few frames; it grows on a sine ease and turns on an ease-out, and five shutter subframes smear it while it spins.
- **Digits of bulbs that read wrong.** In 9:16 a "0" on too coarse a grid looked like a "D"; every stroke of a digit needs two or more bulbs across it (a pitch of 1.2 vmin in 9:16, 1.5 in 16:9).
- **Pictograms too small in 9:16.** Fourteen figures in one row of a tall frame were specks; rows wrap into two or three lines when that makes the figures clearly bigger.
- **Tags off the frame.** A tag beside a dot near the edge was cut; tags sit under their dot and are clamped inside the frame, country names keep 2 vmin from the edge.
- **Thumbnails lie.** With grain, flicker and weave, two frames of a contact sheet can look the same while the full frames differ (and the other way round); judge motion from full-size frames.

## Lineage

Inspired by the 1920s Silent Film and 1920s Newsreel styles of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of them is reused, and no code is adapted from them.
