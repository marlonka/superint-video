# vintage-collage: art direction

A tactile cut-out collage assembled on aged scrapbook paper: finely hatched line engravings cut out with scissors (leaving a white paper margin) and softly hand-tinted, layered over torn scraps of newsprint, ledgers, sheet music and maps, joined with brass paper fasteners, masking tape, luggage tags, typewritten strips and rubber stamps. Pieces swing on their fasteners and animate on twos like classic cut-out cinema.

**Adapting to any topic:** This preset defines the *engraved cut-out collage medium* (`kit/paper.js`, `kit/engrave.js` `cutout()` / `hatch()` / `flow()`, brass fasteners, ransom-cut headlines, typed strips, tags, stamps) — not only 19th-century steam curiosities. While `kit/plates.js` ships classic demo objects (`balloon`, `gear`, `watch`, `key`, `bulb`, `bird`, `flyer`), use `cutout()` and the `G` graver to engrave **any topic's real subjects** (modern science, economics, software, biology, history of any era, products, cultural essays) in the same hatched line-engraving craft.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Layer the engravings by distance

Set one horizon on the backing paper. Build `mountains` and `town` with distinct cache keys and fixed seeds. Use `S.sprite` to move the roofs twice as far as the snowy ridge. Keep the foreground engraving on a visible pivot so its basket lags the envelope. Carry a contour into the next page, such as a mountain crest becoming a torn edge. Reserve the postmark for a supplied place or date.

## The frame test

Pause any frame. It must pass for a scrapbook page photographed flat: pictures engraved in lines, cut out with a margin of white paper and laid a little above the page with a soft shadow, scraps torn by hand, brass fasteners where something can turn, and every word made by hand from print, a typewriter or a rubber stamp. Tone is hatching, colour is a faded wash laid over the lines; there is no flat vector fill, no gradient, no glow. It reads at a glance: one big cut-out, one line of words, one idea. A frame fails if it turns into a case file on a dark desk with fine newsprint dots, index cards and red string (that is `halftone-dossier`), if pieces lose their engraved hatching and look like flat vector shapes, if a picture is a photograph or a copy of a real engraving, or if it shows a real person, brand, logo or character.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#e8dcbf` | The ground: the yellowed page everything is glued on |
| `--page` | `#f2ead6` | Book pages and plates, strips, the paper margin of every cut-out |
| `--news` | `#ddd3bb` | Newsprint scraps, cut-out letters, a bar |
| `--kraft` | `#b8956a` | Brown paper under headings, wood, wicker, a bar |
| `--ink` | `#2a2119` | Engraved lines, type, silhouettes, cut-out letters on black |
| `--sepia` | `#6b4a2e` | Twine, ribs and quills, secondary lines |
| `--stamp` | `#a23b2c` | The marked word, red pencil, postmarks, rubber stamps, the marked bar |
| `--rose` | `#c2756a` | Hand tint: balloon stripes, a rudder, pink papers |
| `--ochre` | `#c89c4f` | Hand tint: silk, a sun, gilt frames, ochre papers |
| `--sage` | `#8b9670` | Hand tint: hills, trees, a stamp, a bar |
| `--prussian` | `#3e5a78` | Ruled skies (mixed with page), water, feathers, blue papers |
| `--brass` | `#b38b45` | Paper fasteners, eyelets, the chart's ruler |

The page is warm and faded: papers in cream, newsprint and brown, lines in sepia-black, tints that look as if they had been in a drawer for a hundred years. Red is the only loud colour and belongs to the marked word, the pencil, the postmark and the stamp. Tints are mixed with page (`mix()`) rather than used pure; nothing is brighter than the tokens.

## The medium, and how the kit makes it

- **The sheet.** One 2D canvas per scene (`sheet()` in `kit/paper.js`), drawn in world units with y down and the origin at the centre; the camera `{x, y, z}` puts a world point at the frame's centre. `S.fw` and `S.fh` are the frame's size in world units (1920 × 1080, 1080 × 1920 or 1080 × 1080), `S.F` tells the format (`wide`, `tall`, `square`); each format gets its own composition, not a crop.
- **The ground and the scraps.** `S.ground()` lays the aged paper: grain, a few soft stains, a broken coffee ring and clusters of foxing. `S.torn(x0, y0, x1, y1, {color, tex, ruled, torn})` lays a scrap with rough, torn edges: `tex` prints newsprint columns, ledger rules, staves of music or map contours faintly on it, `ruled` turns it into an engraved sky of horizontal lines, heavier at the top. Scraps go down first and run off the frame.
- **Engraving.** `cutout(key, {box, draw})` in `kit/engrave.js` engraves a picture once into an offscreen canvas with a graver `G`: `G.paper(path)` lays the paper, `G.wash(path, colour)` the hand tint (multiplied, slightly off register, pooled at the edge), `G.hatch(path, {tone, angle})` hatching whose lines swell where the tone field is dark, with a cross pass and a third pass for the deepest shadow, `G.flow(curves, {tone})` lines that follow the form, `G.line(path)` the outline, heavier on the shadow side. Tone fields (`TONE.sphere`, `cyl`, `revolve`, `revolveX`, `lin` …) shade a form lit from the upper left with a little light thrown back from below.
- **Cut out with scissors.** Every cut-out gets a margin of paper round its outline, cut a little unevenly, with the paper's grain on it; holes (the windows of a wheel) are punched afterwards. On the sheet it lies a few units above the page with a soft shadow (`S.lifted()`), so pieces overlap like real paper.
- **Pictures on pins.** `figure(S, name, x, y, {fit, t, pose})` in `kit/plates.js` draws a thing from `THINGS` as several cut-outs joined by brass paper fasteners: each part turns on its pin (`pose` sets its angle, `t` runs its idle motion), and the fasteners are drawn last so none hides under a later part. `hide` and `offset` leave parts off or move them off their joints, to assemble a thing on screen.
- **Landscapes.** `mountains`, `hills`, `town` and `trees` in `kit/scenery.js` are long engraved strips standing on y = 0; laid one in front of the other and drifted apart, they make a postcard view.
- **Labels and post.** `S.label()` a strip, tag, ticket or index card; `S.tag()` a luggage tag on its eyelet, pinned or hung on twine; `S.tape()` a piece of tape; `S.stamp()` a perforated postage stamp with a picture inside; `S.postmark()` a faded cancellation; `S.rubber()` a rubber-stamp word in a double frame, unevenly inked.
- **Letters.** `setRansom()` cuts a line into letters of different papers, faces and sizes and fits it to its box; `S.ransom()` pastes them one by one. `setText()` sets type, `S.type()` types it with the uneven strike of a typewriter and a red pencil line under the marked word, `S.write()` prints it.
- **The page.** `S.end()` darkens the edges a shade and fades to the paper at the exit.
- **Built once.** Engravings, letters and layouts are made once (`cutout`, `cached()`, `once()`) and drawn every frame; nothing is carried from frame to frame, so a frame rendered alone is the same as one rendered in order.
- **Words.** The letters are drawn into the canvas, so every text prop also stands in HTML at the same place in transparent ink (`proxy()`), for Studio to find.

## Shapes, line and light

- Every picture is made of lines. Light areas get a single pass of thin lines, shadows a cross pass, the deepest a third; the lines follow the form where they can (the gores of a balloon, the length of a feather, the curve of a hull).
- Light comes from the upper left. Shadows stay open, with reflected light at their rim; only silhouettes are solid black.
- Colour is a thin wash of one faded tint over the lines, never a flat fill and never on everything: a balloon's stripes, a wing, a rudder, a copper boiler. Uncoloured plates are as welcome as coloured ones.
- Cut-outs keep their paper margin and their shadow; scraps keep their torn edges. Nothing is cut with a vector-perfect edge except the ruled frames of plates and postcards.
- Pasted things sit at small tilts (1–4°); a page never looks laid out on a grid, but it is balanced: one large cut-out, the words, two or three scraps.
- Keep about 5 % clear at every edge except where a scrap or the sky runs off the frame.

## People, places and things

- **People** appear only as silhouettes in oval gilt frames (`bust`, `lady`): black paper cut in profile, the jaw on its own pin so it can talk (`talk()`). No faces with likenesses, no famous people, no characters.
- **Things** are engraved plates in `kit/plates.js`: balloon, bird (a swallow), butterfly, gear, watch, hand (a pointing hand), key, bulb, airship, cloud, sun, bust, lady and flyer, all in `THINGS`. Each is a set of parts with a box, a pivot, a joint and a drawing made with the graver, plus an idle motion. Build new topic-specific objects with the same `cutout()` graver recipe — even contemporary subjects work seamlessly when rendered as finely hatched engravings on aged paper.
- **Places** are picture postcards built in layers (`place.html`): a ruled sky with a sun and clouds, mountains, hills, a lake of broken lines, a town with a church spire and a factory chimney, a row of trees in front, a stamp on the corner.
- **Inventions** are machines that can be put together part by part (`invention.html`): the flying machine's wings, propeller, boiler and rudder each come in on their own fastener.

## Type

- Three bundled faces, all OFL, all at 400:
  - **Superint Fatface** (Abril Fatface by TypeTogether, renamed because its licence reserves that name for the unmodified font), a fat poster face with hairline serifs: headings printed on brown paper, the place name on a postcard, many of the cut-out letters.
  - **Old Standard TT**, a book face of the period, roman and italic: plate numbers in Roman numerals, sources in italic, cut-out letters.
  - **Courier Prime**, the typewriter: everything typed, the kicker, a sentence, steps, tags, units, labels, the line under the outro.
- Each kind of text has its own treatment:
  - **Titles, numbers, the invention's caption, the closing line**: cut-out letters, every letter on its own scrap of paper (page, newsprint, black, ochre, prussian, kraft), the marked word on rose or red paper.
  - **Sentences**: typed on strips of page, one strip a line, the marked word in red with a red pencil line under it.
  - **Headings of steps and charts**: Superint Fatface printed on a strip of brown paper, the marked word in red.
  - **Labels**: typed on luggage tags, tickets and strips; the source of a quotation in Old Standard italic on a slip.
- `*word*` marks one word: cut from red paper, printed in red, or underlined in red pencil when typed.
- Sizes in world units (about pixels at 1080p): cut-out titles 96–140, numbers 230–330, closing lines 110–140, place names 90–120, headings 46–64, typed sentences 60–76, strips and tags 26–46. Nothing below 26.
- Words never sit straight on a busy scrap: they go on a strip, a tag or their own cut-out letters.

## Motion

- Things are pasted, not faded: a piece lands with a short hop (`paste()`), cut-out letters land one after another (15–18 a second, digits 7), strips land a beat after the words they carry.
- Hinged pieces swing on their fasteners and settle (`swing()`): plates, tags, a basket, a jaw, the parts of an invention as they are pinned on.
- Drawn things move in steps, twelve drawings a second (`stepped()`): wings beat, propellers and wheels turn, clouds and swallows travel, smoke puffs grow and shrink away. No smooth tweening of a cut-out's shape.
- Typing runs at about thirty characters a second while the strip waits; a rubber stamp comes down with a thump after the last word.
- The layers of a postcard drift past each other a little; a balloon rises out of the outro. The camera pushes in slowly (at most 4 % over a scene); it never shakes or turns.
- `out` fades the page to the paper colour in 0.5–0.6 s.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames. Jitter is seeded (`hash()`).

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening as the first page of a scrapbook: a hand-coloured engraving (a balloon unless `thing` says otherwise) over torn scraps of map, newsprint and music on a ruled sky, its basket swinging, swallows passing; the title pasted in cut-out letters, the kicker on a taped strip, a stamp cancelled with a thump | `title`, `kicker`, `thing`, `mark`, `date`, `out` |
| `blocks/statement.html` | One sentence typed onto strips laid over a ledger page, the marked word underlined in red pencil, while a silhouette in an oval frame talks; a big quotation mark cut from rose paper, the source in italic on a slip | `text`, `source`, `speaker`, `out` |
| `blocks/number.html` | One number in cut-out digits pasted down one by one while engraved gear wheels turn behind them; the unit typed on a luggage tag swinging on a fastener, the meaning typed on a strip | `value`, `decimals`, `unit`, `label`, `out` |
| `blocks/steps.html` | Four steps as plates torn out of a book, each swinging in on a fastener at its corner: a ruled frame, an engraving, a Roman numeral, the step typed on a strip across its foot; the caption printed on brown paper | `caption`, `step1`–`step4`, `plate1`–`plate4`, `stepSeconds`, `out` |
| `blocks/chart.html` | Bars as torn strips of different papers growing in jerks over a brass ruler on a ledger page; each figure on a luggage tag hung on twine, the marked bar red with a pointing hand at it, the labels typed | `caption`, `unit`, `values`, `labels`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A place as an old picture postcard built in layers of engravings: ruled sky, sun, clouds, mountains, hills, a lake, the town with spire and chimney, trees; the name printed across the sky, the stamp cancelled, the detail typed on a strip | `name`, `detail`, `mark`, `date`, `out` |
| `blocks/invention.html` | Signature: an invention put together on the page. The bare balloon and boat of a flying machine wait on a scrap of sky; wings, propeller, boiler and rudder come in one after another and are pinned on with brass fasteners, each named on a luggage tag tied to it with twine; then the wings beat, the propeller turns, the boiler puffs smoke and the machine lifts off, pulling its strings. For what something is made of and how it works | `caption`, `part1`–`part4`, `stepSeconds`, `out` |
| `blocks/outro.html` | The last page: the closing line pasted in cut-out letters across a ruled sky while the balloon drifts up and away over a distant town, swallows passing; the line under it typed on a strip, a rubber stamp coming down on the corner | `line`, `sub`, `stamp`, `thing`, `out` |

`thing`, `plate1`–`plate4` and `speaker` take thing names (`balloon`, `gear`, `bust` …). `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.5 s before the clip ends. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with the one big cut-out and where its words go, before any code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/paper.js` | The collage: `sheet` (`begin`, `ground`, `torn`, `sprite`, `lifted`, `group`, `clip`, `fastener`, `tape`, `label`, `tag`, `stamp`, `postmark`, `rubber`, `ransom`, `write`, `type`, `words`, `end`), `INK`, `mix`, `rgba`, `poly`, `curve`, `circle`, `ellipse`, `rectPath`, `tornPts`, `grain`, `grainShade`, `E`, `ramp`, `leave`, `stepped`, `swing`, `paste`, `hash`, `cached`; text `setText`, `setRansom`, `centre`, `drawText`, `words`, `proxy` |
| `kit/engrave.js` | The engraver: `cutout` and its graver (`paper`, `wash`, `hatch`, `flow`, `line`, `stroke`, `dot`, `text`), the tone fields `TONE`, shapes `P`, `C`, `O`, `Oe`, `R`, `ring`, `along`, `resFor`, `place` |
| `kit/plates.js` | The pictures: `figure`, `THINGS`, `THING_NAMES`, `extent`, `talk` |
| `kit/scenery.js` | Landscape strips: `mountains`, `hills`, `town`, `trees` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup`, `count`, `ease`, `interpolate` |
| `kit/theme.css` | The papers and inks as tokens, the three faces, `.collage`, the transparent word proxies `.words` |

A new scene: in `once()`, `const S = sheet(canvas, {width, height, seed})` and pick the layout for `S.F`. Every frame: `S.begin(camera)` and `S.ground()`; lay the scraps with `S.torn()`; draw the cut-outs with `figure()` or `S.sprite()`; build text layouts with `cached()`; paste the letters, strips, tags and stamps; call `S.end(time, {fade})` once. Mirror each text prop with `proxy()` and return the main pieces as `{ actors: [...] }`.

## Don't

- No flat vector pictures, gradients, glows, blur or transparency: tone is hatching, colour is a wash, a shadow is the soft lift of paper. Paper does not fade; pieces leave by being pasted over, by moving out, or by shrinking away.
- No bright or saturated colour, no colour without lines under it, no more than one loud red thing per frame besides the marked word.
- No dark desk, no case file, no index cards with red string, no fine dot screens: that is `halftone-dossier`.
- No photographs, no scans or copies of real engravings, maps, stamps or newspapers; no real people, likenesses, brands, logos or characters. Every picture is engraved in code.
- Any contemporary subject is welcome, provided it is drawn in hatched engraving lines and faded washes rather than flat digital vector graphics.
- No words straight on a busy scrap, no letters below 26 units, no more than one marked word in a line.
- No smooth drifting of a cut-out's shape and no cross-fades: things are pasted, swing on pins and move in steps.

## Pitfalls

- The paper grain showed light squares, because its mottles were wrapped round the tile's sides but not its corners. They are drawn at all nine offsets now.
- The shadow side of the balloon came out solid black. Tone fields carry light thrown back from below, and the darkest tone stays below the point where lines merge.
- The silhouettes had light seams along the jaw: the grain was multiplied in and then clipped, which lightened the edges. The grain now darkens the paper only where the paper is (`source-atop`), and the jaw has a seam drawn along it.
- Fasteners vanished under parts drawn after them. All fasteners of a figure are drawn after all its parts.
- In 1:1 the cut-out title ran off the frame, because the letters' scraps are wider than the set type. `setRansom()` measures the scraps themselves and narrows the wrap before it shrinks the size.
- The flying machine's first wing, a fan of ribs in front of the balloon, read as a boat's sail. It became a bird's wing above the envelope, every feather its own engraving, broad coverts at its root.
- Smoke that faded out looked like ghosts, because paper does not fade. The puffs are drawn behind the machine and shrink away.
- In 9:16 the number sat at the top and left the lower half empty. It sits in the middle now, with a third gear below.

## Lineage

Inspired by the Vintage Collage style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code of it is used.
