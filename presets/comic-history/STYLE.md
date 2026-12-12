# comic-history: art direction

A history cartoon made of paper and filmed from straight above a table. A printed map fills the frame: a pale blue sea with fine water lines along every coast, the countries in five soft paper colours, the ones the story is about in strong side colours with their names in cream capitals. On the map lies what a teacher with scissors would bring: cream cards with a double rule for dates and titles, white speech bubbles, tags on red push pins, torn slips of paper, strips of tape and a rubber stamp in red ink. Two jointed paper puppets play the parts. Hugo is short and round: a big bald head with a fringe of brown hair round the back, heavy brows, a walrus moustache, a round rosy nose, a barrel of a coat and short legs in tall black boots. Ida is tall and thin: a long neck, an oval face with a long pointed nose, arched brows and red lips, chestnut hair swept to one side and a long braid tied with a red ribbon, a gold earring, a fitted coat that flares to the knee. Either of them plays any country: the coat takes the country's side colour, and the hat says what it is in this story. The preset's own trick is the map as the plot: when a territory changes hands it is torn out of the map, pulled away, and a new piece in the taker's colour is slapped into the hole and taped down. For history and geopolitics (borders, wars, treaties, unions), and for market-share stories told as sides on a map.

Beside its neighbours this one is a cartoon with a cast, played on one map. `vintage-collage` is a scrapbook of the age of steam, with engravings cut out and tinted, newsprint, music, stamps and luggage tags swinging on brass fasteners; here there is no engraving and no found picture, one printed map is the whole stage, the pieces that move are the countries themselves, and two drawn puppets act the story out. The map is flat paper seen from above, with no globe and no relief, and the camera only leans in; every border is a real outline, and a border changes by being torn.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## Staging a sequence

Build the map using `mapOf()` in `kit/geo.js`. Pass the same camera to `drawMap()`, `labels()` and `project()` when positioning a paper piece. The engraved sea and paper bevel belong to the coast. Give a lifted piece depth by separating its shadow, then close that gap as the pin bites. Use `tween()` for the return pan and verify the pin lands on the original shoreline.

## The frame test

Pause any frame. It must pass for a still from a paper-cut history cartoon: a printed map seen from straight above, fine water lines along its coasts and the tooth of paper over everything; the countries of the story in their side colours and named; Hugo or Ida in the coat and hat of the side they play, the face big enough to read on a phone; every word in a bubble, on a card, a tag, a slip or a stamp, or printed by the map itself; a shadow under everything that lies on the map, falling down and to the right. A frame fails if it shows a globe, relief or a tilted map, a gradient, a glow or light in the round (the glossy head of a push pin excepted), a flag, a coat of arms, an emblem or a logo, a ball or blob with a face standing in for a country, a character from a known studio or a look-alike, the likeness of a real person, a word floating on the picture, a tail, stamp or card running into a head or a hat, a name of the map half hidden under a puppet, or a word of the story too small to read on a phone.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--sea` | `#9dbfc4` | The sea, the ground under everything; the background in `video.json`. |
| `--sea-line` | `#5f8f99` | The water lines along the coasts, the dashed graticule, the names of the seas (a shade darker). |
| `--ink` | `#2b2622` | The lettering, the rules of the cards, the compass rose, the scale bar, the pins of the thread. |
| `--cream` | `#f3e8cf` | Cards for titles, dates and numbers, tags, the names printed on a side colour, the second exit sheet. |
| `--paper` | `#fbf6ea` | Speech bubbles, slips, the white fibres of every torn edge. |
| `--kraft` | `#8f6a46` | The board that shows through the hole where a piece was torn out. |
| `--skin` | `#f1c7a1` | Hugo's face and hands. |
| `--cheek` | `#e8907c` | The cheeks of the cast. |
| `--brass` | `#e2b23f` | Crowns, buttons, braid, epaulettes, buckles. |
| `--red` | `#c4473a` | A side of the story; the `*word*`, pins, the stamp's ink, the thread, the kicker strip, the first exit sheet. |
| `--blue` `--green` `--gold` `--purple` `--orange` `--slate` `--teal` `--pink` `--brown` | `#3f6fa5` `#4d8a4e` `#d8a33a` `#7c5aa3` `#d97a3c` `#5a6470` `#2f8c8a` `#d9708f` `#9a6a43` | The other sides a country can take, by name in `roles` (English or German: `blau`, `grün`, `gelb`, `lila`, `grau`, `petrol`, `rosa`, `braun`). |
| `--land-0` … `--land-4` | `#ead2a0` `#cfd8a8` `#ebc3aa` `#d7cadb` `#e6deba` | The paper colours of the countries outside the story; no two neighbours share one. |
| `--accent` | `#c4473a` | The `*word*`: red on cream, paper and white; gold on a dark ground (`.light`). |
| the cast | `kit/cast.js` | Ida's skin `#e9b892`, hair `#7a3b22`; Hugo's hair `#5b3a26`; trousers `#3a3c46` and `#33313b`; boots `#221e1c` and `#2a2120`; the inside of a mouth `#4a1c16` with a tongue `#e07a68`; black hats and belts `#25211f`. |

## The medium, and how the kit makes it

A scene is a picture canvas (`#cv`) with the lettering in HTML over it (`#type`). `stage()` in `kit/craft.js` gives `S`: `S.begin(time)` clears to the sea, `S.draw(fn)` draws, and `S.end({ wipe })` lays the exit's sheets when `wipe` is given and last the tooth of the paper: one cached canvas of soft mottle, fine grain and a few fibres laid over the whole frame in `soft-light`, so every colour takes the paper, the same on every frame. The map is `kit/geo.js`. `mapFor(map, S, box)` in `kit/show.js` lays a view out in a box of the frame: a named view (`Europa`, `Skandinavien`, `Mitteleuropa`, `Balkan`, `Mittelmeer`, `Nahost`, `Afrika`, `Asien`, `Amerika`, `Welt` and more, in English too), a list of countries to frame, or `lon0, lat0, lon1, lat1`. `drawMap()` prints it: the sea; a dashed graticule every 10 degrees (5 when close); three rings of water line along every coast, 1.9, 1.2 and 0.6 vmin out, fainter the further they go; the land as one sheet laid on the sea with a hair of shadow; each country in its paper colour or its side colour; a thin warm border. `labels()` names the countries and the seas. The projection is equirectangular, its longitudes shortened by the cosine of the view's middle latitude, so the north looks right at the latitude of the story; a camera `{ lon, lat, z }` leans in. `pieceOf()` and `piece()` take a territory out of it: the outline is torn with a white fibrous rim (`jag()` in `kit/craft.js`, seeded along the edge, so a piece tears the same way at any size), it lifts with a shadow that grows softer and further off as it rises, and `hole()` shows the kraft board behind it. Cards, tags, bubbles, tape, stamps and the squared paper of the chart are in `kit/world.js`, pins and cards cut with scissors in `kit/craft.js`, the puppets in `kit/cast.js`, posed by `kit/rig.js`; `kit/show.js` holds what the blocks share. Everything is drawn in the canvas and seeded by the drawing number, so `render()` returns a finished picture for any time.

## Shapes, line and light

Everything is a flat piece of paper or card. Shapes are cut with scissors: card corners a hair off square, edges a little uneven, torn edges ragged with a white rim of fibres. No piece of card has an outline: a piece is told from the one under it by its colour and the hair of shadow it throws. Lines are few, and they are printed or drawn on the paper: the map's borders, thin and warm (`#4a3524` at half strength, 0.13 vmin); the water lines and the graticule; the double rule of a card; the ink round a speech bubble (0.5 vmin, ink at 70 %); the red thread; the features of the faces. Light comes from the top left and never models anything: the only shading is the shadow of paper lying on paper, always down and to the right. A puppet's pieces throw a hair of hard shadow on the piece under them, the whole puppet a soft one on the map (blur 1.1, offset 1.1 by 1.5 units of its size). Cards and the sheet of the chart lie a little turned, never square to the frame. Colour is flat; texture comes only from the paper's tooth over the frame. The push pins are the one thing on the table that is not paper: a glossy plastic head, red or ink, with a white highlight and a shadow that falls further off while the pin is lifted.

## People, places and things

The cast is this preset's own; no character of any studio is drawn or suggested, and nobody's likeness is: a puppet plays a country or a side, never a named person's face.

- **Hugo** (about 81 units tall without a hat): a big round head with a fringe of brown hair round the back, heavy brows, a round rosy nose, a bushy walrus moustache; a barrel of a coat; short legs in tall black boots. At rest his near fist sits on his hip and his far arm hangs a little forward of the belly.
- **Ida** (about 98 units): a long neck and an oval face, a long pointed nose, thin arched brows with lashes, red lips; chestnut hair swept to one side and a long braid tied with a red ribbon; a gold earring; a long fitted coat that flares to the knee; thin legs in small boots. At rest her hands are folded in front of her waist.
- **Costume.** The coat is cut in the side colour of the country played. The hat (`crown`, `bicorne`, `tophat`, `kepi`, `cap`, `none`) brings its trim: the crown is brass with three points tipped in pearls and red and blue stones, worn with an ermine collar, cuffs, brass buttons and a gold sash; the bicorne is black, edged in brass braid with a cockade in the side colour, worn with epaulettes, a belt and a cream sash; the top hat is black with a band a shade darker than the coat, worn with lapels, a white shirt and a dark red tie; the kepi is in the coat's colour with a black band and peak and a line of braid, worn with epaulettes and a belt; the flat cap is brown cloth, worn with a mustard scarf and a patch on the coat; bare-headed means buttons.
- **Acting.** Faces are replacement pieces swapped on the drawing: `neutral`, `smile`, `happy`, `laugh`, `surprised`, `shock`, `angry`, `sad`, `worried`, `determined`, `smug`, `thinking`, `wince`, and four mouths for speech. Through `act()` (the rig's `perform()` with the puppet's resting pose, on twos) they `stand`, `walk`, `point`, `wave`, `cheer`, `shrug`, `think`, `gesture`, `nod`, `look`, `surprise`, `shock`, `take`, `laugh`, `slump`, `resolve`, `present`, `bow`, `hop`, `idea`, `pockets`, `hold` and more, and `talk` drives the mouth. Paper does not stretch: no squash and no bent limb, only turns at the pins; a take makes the eyes big, not the body.
- **Size.** The cast stands on the foot of the frame: in 16:9 Ida is about half the frame's height and Hugo a little less (k = 0.52 vmin a unit, Hugo 1.08 times that), in 9:16 about 0.3 of it, in 1:1 about 0.42. A face is never smaller than 9 vmin across.

Every block takes `map` (where the story is) and `roles` (who plays whom): countries joined by `+`, a colon, then the puppet, the hat and the side colour, the parts separated by `;`, for example `Dänemark+Norwegen: hugo, crown, red; Schweden: ida, crown, blue`. The countries of the roles take their side colours on the map and are named larger; the first part is the first player, the second the other. A prop that names who does something (`who`, `to`) takes a puppet's name or a country of the roles. Countries are found by their German or English name or their ISO number.

Things that carry words: the cream card with its double rule (titles, dates, the number, the outro), the red strip of the kicker, the white bubble with its tail to the speaker's mouth, the tag on a pin, the torn slip, the squared paper of the chart with strips of coloured paper torn to length, the red thread of the timeline with its cards, the rubber stamp. Things of the map: the compass rose and the scale bar, which measures the view in kilometres.

The map is today's map. Outlines are Natural Earth's admin-0 countries at 1:50m (public domain), simplified; a historical territory is played by the modern countries that stand for it, joined with `+`, and a date card says when. Do not claim a historical border the outlines cannot show.

## Type

Two faces. Fraunces (bundled with the runtime, 600 and 900) is the old-style serif of a printed atlas: titles in black (`.title`, up to 7.6 vmin in 16:9 and 1:1, 9.4 in 9:16, three lines at most); dates, numbers and values in black, tight (`.year`, sized to their card: 58 % of a date card's height, 40 % of the number card's); names, kickers, the unit, the tag and the chart's labels in semibold capitals spaced 0.22 em (`.label`); slips, the number's meaning and the outro's line in semibold (`.note`, 3.6 to 6.3 vmin); the outro's last word is a title of 13 to 16 vmin. The map prints its own names in canvas, in Fraunces semibold capitals spaced 0.3 em: the countries of the story 2.1 to 3.4 vmin (1.55 where the land is narrow), cream on their colour; the others 1.2 to 2.4 vmin in ink at 62 %, with a cream halo where a name spills over a small country; the seas 1.7 vmin in a darker sea blue, in upper and lower case, only on open water. The stamp is Fraunces black in capitals, spaced 0.08 em, in red ink in a double frame, broken where the rubber did not touch. Comic Neue Bold (SIL OFL 1.1, shipped as WOFF2 in latin, umlauts and ß included) is the hand of the bubbles (`.say`): capitals, 4.3 to 7.4 vmin, line height 1.08. The `*word*` is red everywhere, gold on a dark ground. Lines are broken as evenly as their widths allow and measured with the font (`kit/letter.js`); `fitBox()` shrinks a text until it fits its card, slip or tag, and a bubble or a slip is cut round the words it carries, never the other way round.

## Motion

Timing, written down:

- **Twos.** The puppets are shot on twos, 12 drawings a second. Every move goes in over 0.17 s and out over 0.17 s, two drawings each way; reactions and faces switch on the drawing. Mouths and blinks change on threes, 8 a second; a mouth reads the letters at the speed of the line. On every drawing each joint sits a hair differently, as it does when an animator's hands move the pieces under the camera: shoulders up to 0.9 degrees, elbows 1.2, the head 0.7, the body 0.35.
- **Laid down.** Paper arrives the way a cut-out is put down under the camera (`laid()`): nothing, then one drawing still in the hand (4 to 10 % big, turned 0.02 to 0.06 rad), one drawing nearly down, then down; 0.084 s a drawing. Cards, tags, the chart's sheet and bubbles all land like this; bubbles pop out of their tail 0.17 s before the first word, one drawing 10 % big.
- **Slides.** A slip slides in across the table over 0.42 s, eased out, on twos (`slide()`): from below, or from the right where the steps run down the side.
- **Talking.** The words of a bubble come as they are said, 14 letters a second (an answer 11), each word there once its first letter is due. The speaker's far hand beats time; the listener reacts 0.15 s after the last letter.
- **The pin.** It shows two drawings early, held 2.5 vmin above its spot with its shadow further off, is pushed in, and sits; a tag is pinned beside it 0.25 s later.
- **Walking.** A walk is a stride cycle on twos with the feet planted while the body moves exactly as fast as the stride carries it (`walkSpeed()`): Hugo steps 18 units every 0.4 s, Ida 26 units every 0.48 s. A walker comes in from the near side of the frame and stops on the mark before acting.
- **The tear** (the signature). The taker says the line from 0.4 s and points at the piece. When about 70 % of the line is said (never before 1.4 s) the piece is torn round over 0.75 s, the white edge running along the outline; 0.08 s later it lifts for 0.25 s, then is pulled away toward the loser's side and off the frame over 0.5 s, turning as it goes. A quarter second after it starts away the new piece, in the taker's colour, comes in from the taker's side over 0.58 s, hangs over the hole for 0.25 s and is slapped down: lines fly out for two drawings, then three strips of tape go on at the far ends of the piece, one every 0.17 s, each pressed on with one drawing 12 % big. The stamp goes on 0.7 s after the slap, the answer 0.9 s after it. The taker cheers with the arms in a V for 1.1 s; the loser starts at the tear and slumps when the piece is down.
- **The count.** The number counts from 0.45 s to 1.35 s, eased out, while one player points at it; the pin goes in at 1.45 s and the other player does a take 0.08 s later: eyes like saucers, arms flung up, a shake for half a second, held 1.5 s.
- **Steps.** One step every `gap` (1.6 s), the first at 0.35 s: a date card hung on the thread with a red pin, its slip sliding in 0.17 s later; the player points at each 0.1 s before it lands.
- **The chart.** The sheet is laid at 0.15 s; the strips tear out to their length one after the other from 0.55 s, every 0.4 s, each over 0.5 s, the value set when the strip is out; the player points at the longest about 0.2 s after the last strip is out.
- **The lean.** The place block's camera leans in from 0.3 s to 1.6 s, eased in and out; nothing else moves the camera, and nothing rotates it.
- **Entrances and exits.** The title is complete on its first frame and its tape is pressed on again at 0.42 s; the players greet from 0.6 s. Blocks open on their map. The exit (`out`, 0 = hold to the cut): two torn sheets, red then cream, slide in from the right over 0.7 s on twos, each with a white torn edge and a soft shadow; the lettering is clipped to what is still uncovered and hidden 0.8 s after `out`.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening, whole from the first frame: the story's map with its sides in colour, the title on a taped cream card, the kicker on a red strip, the compass rose and the scale bar; the first player waves, the other nods | `kicker`, `title`, `map`, `roles`, `out` |
| `blocks/statement.html` | One sentence said in a bubble by a player, the words coming as they are said, an optional date on a card; the other player reacts when it is done | `text`, `who`, `face`, `react`, `date`, `map`, `roles`, `out` |
| `blocks/number.html` | A number on a pinned cream card with its unit and what it means: it counts up, the pin goes in, one player points and the other does a take | `number`, `unit`, `label`, `who`, `map`, `roles`, `out` |
| `blocks/steps.html` | Two to four dated steps as cards on a red thread pinned over the map (across in 16:9, down the side in 9:16 and 1:1), a torn slip with each; a player points at each in turn | `step1`–`step4` ("date: what happened"), `who`, `gap`, `map`, `roles`, `out` |
| `blocks/place.html` | A real place: the camera leans in over the map, a pin goes in, a tag with the name, a slip with what happened there, an optional date; a player walks in, looks up and points at it | `place`, `lon`, `lat`, `zoom`, `text`, `date`, `who`, `map`, `roles`, `out` |
| `blocks/chart.html` | Up to five values as strips of coloured paper torn to length on squared paper, pinned over the map; a country of the roles keeps its colour; a player points at the longest | `title`, `items` ("name=value; …"), `who`, `map`, `roles`, `out` |
| `blocks/annex.html` | Signature: a territory changes hands. The taker claims it in a bubble, the piece is torn out and pulled away, a new piece in the taker's colour is slapped into the hole and taped, a stamp seals the seam, the loser answers. A small piece brings the camera closer by itself | `piece`, `to`, `say`, `reply`, `date`, `stamp`, `zoom`, `map`, `roles`, `out` |
| `blocks/outro.html` | The sign-off: the last word on a taped card with a line under it and an optional stamp; the players bow one after the other, then wave | `title`, `text`, `stamp`, `map`, `roles`, `out` |

## Kit

| File | What it holds |
| --- | --- |
| `kit/craft.js` | The medium: `PAL`, `SIDES`, `sideColour`, `stage()` (`S.begin`, `S.draw`, `S.end` with the wipe and the tooth of the paper), `jag` (torn edges), `shadowed`, `pin`, `card`, `cutRect`, `wipeOf`, `uncovered`; helpers `path`, `poly`, `circle`, `oval`, `rounded`, `rgb`, `rgba`, `mix`, `shade`, `tint`, `rng`, `canvas`, `cached`, `at` |
| `kit/geo.js` | The map: `VIEWS`, `viewBox`, `mapOf`, `home`, `tween`, `scaleOf`, `project`, `unproject`, `countries`, `find`, `nameOf`, `norm`, `mainBox`, `drawMap`, `labels`, `printName`, `landOf`, `compass`, `roseBox`, `scaleBar`, `barBox`; the torn pieces: `pieceOf`, `piece`, `hole`, `pieceAt`, `edgeOf`, `seamOf`, `covers`, `nameSpot` |
| `kit/atlas.js` | The country outlines (`ARCS`, `COUNTRIES`, `Q`): Natural Earth 1:50m by way of world-atlas, simplified and packed; its licence in its head |
| `kit/rig.js` | The skeleton and the acting: `perform`, `ACTIONS`, `FACE`, `REST`, `BUILD`, `skeleton`, `reach`, `aim`, `mixPose`, `blinkAt`, `speech`, `speechLength`, `walkSpeed`, `strutSpeed`, `held`, `drawingAt`, `E`, `ramp`, `hash`, `noise1` |
| `kit/cast.js` | The puppets: `CAST` (hugo, ida: builds, heads, colours, resting poses), `castOf`, `buildOf`, `HATS`, `heightOf`, `hatHeight`, `drawPuppet`, `faceOf` (where the face and mouth are, for tails), `tipOf` |
| `kit/world.js` | The things on the table: `bubble`, `tailEnd`, `dateCard`, `tag`, `tapeStrip`, `slap`, `stamp`, `stampBox`, `graphSheet`, `tornBar` |
| `kit/show.js` | What every block shares: `filmOf`, `OUT`, `MAP`, `ROLES`, `LANG`, `rolesOf`, `playerOf`, `mapFor`, `act`, `tipLength`, `standBox`, `restFace`, `laid`, `slide`, `fitBox`, `ride`, `writeOn`, `speak`, `sayBox`, `bubbleRoom`, `dateTag`, `exitWipe`, `lettering` |
| `kit/letter.js` | The lettering: `words`, `balance`, `breakLines`, `setLines`, `setDisplay`, `wordTimes`, `setText`, `capOf`, `BOLD` |
| `kit/kit.js` | The shared scene helpers: `fontsReady` (Fraunces 600 and 900, Comic Neue 700), `once`, `count` and the rest of the common set |
| `kit/theme.css` | The tokens, Comic Neue, `.film`, `.type`, `.say`, `.title`, `.year`, `.label`, `.note`, `.light` |
| `kit/fonts/` | Comic Neue Bold (latin) and its licence |

When a scene needs the map, keep the names clear of what lies on it: pass every box a puppet (`standBox()`), a bubble with its tail (`bubbleRoom()`), a card, the rose (`roseBox()`) and the scale bar (`barBox()`) take to `labels()` as `avoid`. Set a bubble by the speaker's face at rest (`restFace()`), so it stays put while the speaker acts.

## Don't

- No globe, no relief, no tilted or 3D map, no routes drawn as schematic lines; the map is flat paper seen from above.
- No gradients, glows, rim light or modelling; the only shading is the shadow of paper on paper, down and to the right, and the only gloss is on the heads of the push pins.
- No flags, coats of arms, emblems, party symbols, logos or brands on the map, the cards or the costumes; a side is a plain colour from the palette, a crown is just a crown.
- No balls, blobs or flag-faced heads standing in for countries, no characters of any studio and no look-alikes (no thirties mouse, cat or sailor, no mug for a head); new characters are as much their own as Hugo and Ida.
- No likeness of a real person: a puppet plays a country or a side, and a bubble may quote, but the face stays Hugo's or Ida's.
- No historical borders drawn by hand into the modern outlines; join today's countries with `+` and put the date on a card.
- No word floating on the picture: speech in bubbles, dates on cards, names on the map, a tag or a slip.
- No stamp, tag, card, tail or map name on a head, a hat, a bubble or a hand.
- No stretch, squash or curve in a limb: paper turns at its pins.
- No smooth motion on ones: paper moves on twos and is put down with one drawing over.
- No `Math.random`, clocks or CSS animations, and no CSS filters: the tooth of the paper, the torn edges and the jitter come from the drawing number.

## Pitfalls actually hit

- Russia, which crosses the 180th meridian, drew lilac bands across the whole world map; rings that cross it are unwrapped before they are drawn.
- The first water lines were heavy and read as a fingerprint round every coast; they are three fine rings, fainter the further out.
- The kicker overflowed its red strip because it was measured in lower case; it is measured in capitals (`upper: true`).
- The names of Norway and Sweden sat level across their long, thin land; a name follows the land's long axis, and spills in ink with a cream halo when the land is too small for it. Germany lost its name when its label point lay under the place's slip; other spots along the land are tried. The name of a sea fell on Finland; seas are named only on open water.
- Names hid half under the puppets, the bubbles and their tails, and later under the scale bar: everything that lies on the map is now passed to `labels()` as room to keep clear of.
- The ends of the limbs were drawn with arcs the wrong way round and crossed over themselves; the coat's highlights looked like stains and are gone.
- The first Ida read as a man in a helmet; she has the swept hair, the braid with its ribbon, the earring and red lips.
- Mirrored puppets threw their shadows to the left; every shadow falls down and to the right on the page, whichever way the puppet faces.
- Turning the torn piece over showed a mirrored Norway that no longer fitted its hole; the old piece is pulled away and a new one in the taker's colour is pasted in.
- Svalbard, out of view, dragged the tape of a Norwegian piece to the top of the frame, and its islands kept the old colour after the paste; a piece takes only the land in view, and once it is down the whole country takes the new colour.
- The tape was too faint to read as tape; it is opaque enough to see, with an edge and a shadow.
- A bubble in 16:9 ran in one long line across the map; its room is narrower, so it breaks into two or three lines. Tails crossed crowns and faces; a tail aims at the mouth and stops short of the head and the hat.
- Hugo's crown touched the title card; the card sits higher and Hugo lower.
- A date like "17. Mai 1814" overflowed its card on the thread and the pin covered its first digit; the pin sits at the card's edge and the date breaks onto two lines.
- The stamp landed on the piece's name, then under a bubble; it seeks the middle of the seam between the piece and the taker's land, clear of the cast, the bubbles and the names, and is left out where no spot is clear.
- A small piece (Belgium) was too small to see and lay under the bubbles; the camera comes closer on its own until the piece fills about a third of the short side, and a bubble that would lie on it moves off, tested against the piece's shape (its box was too coarse for Norway).
- The piece's name jumped from the map's slant to level at the tear; the torn piece carries the name as the map printed it.
- A piece nobody played turned the loser's colour as it was torn; it is torn in its own paper colour.
- Two rows of the chart took the same colour; rows outside the roles take the colours nobody has.
- The thinking hand stopped at the collar; the fist now rises to the chin, the head tilts and the eyes go up.
- In 1:1 the slips of the steps touched Ida and the chart's sheet slid under her crown; there the slips are narrower and the sheet shorter.
- The place's slip was a big empty sheet; it is cut to its words. In 9:16 a kepi or a top hat then ran into it; it moves up clear of the player's head and hat.
- In 9:16 the taker's bubble hung far off with a long tail across the map; it sits right above the taker's head.
- Hugo walked in with his happy face, eyes shut; he walks in smiling with open eyes, looks up at the map, and the happy face comes with the point.

## Lineage

Inspired by the Comic History Cartoon style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
