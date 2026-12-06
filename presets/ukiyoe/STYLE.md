# ukiyoe: art direction

A colour woodblock print on washi. A carved keyblock lays the black lines; then one block after another lays a single water colour, thin and transparent, so the colours mix on the paper as they overlap (blue over yellow is green, red over yellow is fire). Every impression shows its wood: the colour thins along the grain and where the baren pressed lightly, it sits a hair off register, and a block may be wiped before printing so its colour fades along a line: a Prussian blue band at the top of the sky, the dark crest of a range, a sea that pales towards the shore. Titles stand in cartouches, the printer's seal sits beside them, and a printed border keeps a margin of paper round the picture. For calm, crafted films: travel and places, history and tradition, a process explained step by step.

It is printed, never painted or screened. A silkscreen poster (`silkscreen-poster`) lays flat, opaque inks through a mesh in a few bold shapes, with no line and no wood; a woodcut (`woodcut`) is a single black block cut with gouges, its light carved out of the dark; an ink-wash painting (`ink-wash`) is one brush and sumi on absorbent paper, wet edges and empty space. Here the line comes first and is thin and even, the colour is a flat transparent wash inside it, the paper shows through everything, and the whole picture could be cut into eight or ten blocks.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a real colour woodblock print, flat on a table in daylight: warm washi with its fibres showing in every bare patch and through every colour, an even black keyline round every shape, a handful of flat transparent colours where two of them overlapping make a third, at least one colour wiped to a soft fade, the grain of the wood running through the large areas of colour, a little misregister at the edges, and a printed border with a margin of paper outside it. The picture reads as a landscape in layers, far to near, with something in the near corner (a pine, a headland, a branch) and a band of mist or a sky's fade to set the distance. A frame fails if a colour is opaque or glossy, if anything is shaded with a gradient that a printer could not wipe onto a block, if a colour bleeds through something standing in front of it, if a line is sketchy or varies like a brush, if there is a glow, a shadow or a highlight, if the type sits loose on the picture instead of in a cartouche or on bare sky, or if the smallest word cannot be read at 1080p.

## Palette

The print's colours live in `PAL` (`kit/woodblock.js`); the type's in `kit/theme.css`.

| Token | Value | Role |
| --- | --- | --- |
| `paper` / `--paper` | `#f1e6cd` | Washi, a little toned: the ground of every scene and the background in `video.json`. |
| `sumi` / `--sumi` | `#221d1e` | The keyblock: every line and every letter. |
| `bero` / `--bero` | `#22528f` | Prussian blue: skies wiped dark at the top, the sea, far ranges. |
| `beroDeep` | `#183a68` | Night skies, a night range. |
| `ai` | `#334a6b` | Indigo: robes, night water, far shores at night. |
| `sora` | `#9bbbd6` | A pale sky blue for spring and noon. |
| `beni` / `--beni` | `#cf4c5a` (`#b8323f` in type) | Safflower red: the sun, a seal, the marked word. |
| `usubeni` | `#f0b2a3` | Pale pink: dawn, mist bands, blossoms, the cartouche band. |
| `shu` | `#d95b34` | Vermilion: an evening sky, a lantern's flame. |
| `kihada` | `#ecc35a` | Yellow: the cartouche, the glow of a horizon, lit windows. |
| `odo` | `#bf8a3e` | Ochre: rock, earth, wood. |
| `kusa` | `#7f9a52` | Grass green: hills, banks, the tops of headlands. |
| `matsu` | `#3e5d40` | Pine green: needles, a dark shore. |
| `nezumi` | `#8f8a84` | Grey: roof tiles, stones, a quay. |
| `cha` | `#86573a` | Brown: bark, hulls, the shade on a cliff. |
| `gofun` | `#fbf6ea` | White pigment, printed last: foam, the ring on a banner, the diamonds on a cartouche band, the seal's mark. |

A scene uses six to nine of these. Colours are printed at full strength or wiped to a fade, and mix only by overprinting: there are no tints mixed on the screen. The time of day is the sky's wipe: pink and yellow rising from the horizon for dawn, `sora` for noon, yellow and vermilion under Prussian blue for evening, indigo paling round the moon for night.

## The medium, and how the kit makes it

- **The press.** `press(canvas, {width, height, seed})` in `kit/woodblock.js` sets up one scene. `P.begin(time, {zoom, pan})` lays the sheet: washi with long kozo fibres, a few bark specks and the faint cloud of handmade paper, a little darker towards its edges, under a camera that drifts by a per cent or two (zoom ≥ 1, so the sheet always fills the frame).
- **Blocks.** A frame's shapes are collected on plates (`plates()`): `pl.add(colour, path, {fade, a, round, alpha, clip})` puts a shape on the block of that colour, flat or wiped along `fade` (`bokashi`) or round a point (`round`); carved lines go into `pl.key`, white pigment into `pl.white`. `printPlates(P, pl, timing)` prints the colour blocks from the lightest to the darkest, then the keyblock, then the white, each with `P.print()`: filled on a scratch sheet, thinned by the block's loss (the wood's grain in long wavering lines, the baren's soft blotches, a few specks where the block missed), shifted off register by a seeded fraction of a vmin, and multiplied onto the sheet.
- **In front.** `pl.front(path)` clears every block, line and white printed so far from behind a shape, the way a carver cuts the sea's block back from a boat; headlands, houses, banners, blossoms, the moon and the cartouches stand in front this way, so nothing behind them bleeds through. `pl.within(clip, build)` keeps a whole little picture inside a fan, a disc or a frame.
- **Lines.** `carve(p, pts, w, {taper, jitter})` cuts a line as a ribbon that swells and thins a little where the knife went and tapers at its ends. Every cut, polygon and shape is turned clockwise (`carve`, `poly`, `shape`), so lines that cross never cancel; `hole()` cuts out.
- **Printing in and out.** A scene prints itself: with `printing(time, {out})` the keyblock stands on the sheet from the first frame and the colours come up one after another, each under a baren that sweeps the sheet from the top left in a ragged diagonal front (`reveal`); at `out` they lift again, the last printed first, the keyblock last. The title takes two seconds over it, the blocks about one; the steps and the proofs print their small sheets in turn (`area` keeps the sweep to one of them).
- **Type** is HTML over the canvas, fixed to the sheet with `P.attach()`, which also masks it with the same wood grain as the blocks. It is multiplied like the keyblock and printed in with `inkIn()`, a soft mask that comes up from the left.

## Shapes, line and light

- One line weight family: the keyline is even and fine (0.1–0.3 vmin), heavier only on a border, a cartouche's outer rule and a near headland. Lines are clean and closed; detail is cut, not sketched.
- Colour is flat inside the lines, or wiped: skies and mountains are always wiped, a hill or a robe may be flat. The wipe runs one way, along a straight line, as a cloth wipes a block.
- Distance is layered, not blurred: sky, far range, mist band, hills, water, a near object. Bands of mist (`mist()`) are blank paper with a pink edge that cut across ranges and suns.
- There is no light source in the picture, only colour: no glow, no shadow, no highlight. A sun is a red disc, a moon a pale yellow disc with a line round it, a lit lantern vermilion with a flat yellow halo that stands in front of the night, lit windows yellow.
- Overprints are welcome where real printers used them: a green hill as blue over yellow, an orange sun as red over a yellow sky.

## People, places and things

- **People** are small figures of the road (`figure()`): a straw hat or an umbrella, a robe, a staff, a load, a stride; never larger than a sixth of the frame, never with a face. Boatmen stand at the stern of their boats.
- **Places** are bays and coasts, rivers and harbour towns: ranges with crags and, on the highest summits, snow left as paper (`mountains()`, `ridgeLine()`), headlands with rock planes, grass and foam at their feet (`headland()`), water with rows of small ripples (`water()`), far woods (`treeRow()`), houses and white storehouses on a quay (`house()`, `kura()`), a pagoda on a hill (`pagoda()`), an arched bridge (`bridge()`).
- **Things** are of the same world: pines with flat cushions of needles (`pine()`), round trees (`tree()`), cherry branches in blossom and petals on the wind (`blossom()`, `petals()`), boats under sail or with lanterns (`boat()`, `lantern()`), festival banners (`banner()`), geese (`geese()`), rain and snow (`rain()`, `snow()`), the cartouche and the seal (`cartouche()`, `seal()`).
- A scene has one subject, a near object in one corner and room for the cartouche; landmarks are generic, never a real place's.

## Type

- Shippori Mincho B1 (bundled in `kit/fonts/`, SIL OFL 1.1) in 600 and 800: a mincho whose strokes end in small pools, as if pressed from a block.
- `.title` 800 at 8 vmin: titles, places and closing lines in a cartouche. `.headline` 800 at 6 vmin: a sentence or a caption on bare sky. `.text` 600 at 3.4 vmin: what a number means, details, step names. `.caps` 600 in spaced capitals: kickers on the cartouche's band, notes, labels. `.figure` with tabular lining figures: the number, sized to its cartouche.
- Type is sumi, multiplied over the print and masked by the wood; `*word*` is safflower red. White type does not exist: on dark skies the words go into a cartouche, which stands in front of the sky.
- A cartouche is the default home of a title: a yellow box with a heavy and a fine rule, a pale pink band along its top with the kicker in it and white diamonds either side, its height fitted to the lines. A sentence or a caption may stand on bare, pale sky instead.
- Three sizes in a frame at most. A count is padded to its final width, so the unit beside it does not move.

## Motion

- Slow and printed. The colours come up block by block in the first second (the title's over two), then the picture lives quietly: water ripples drift, boats rock and sail on, banners ripple, petals fall, geese cross, the sun rises or sinks a little, the camera drifts in or out by one or two per cent over the scene.
- Type is printed after the picture's colours: the kicker, then the title or sentence, then the small lines.
- Exits take about half a second: the colours lift in reverse order, the keyblock last, and the type goes with them. `out` is the second at which it starts.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. The wood's grain and the paper are fixed to the sheet; nothing shimmers.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a bay at sunrise under a craggy range, the red sun in a saddle behind bands of mist, boats on the bay, a headland with two pines; the lines stand from the first frame, the colours print in over three seconds, the title in a cartouche with the seal beside it | `kicker`, `title`, `note`, `out` |
| `blocks/statement.html` | One sentence on a spring sky under a cherry branch in blossom, petals blowing across a wide river, far ranges cut by mist, sails | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One number in a cartouche on a moonlit night; as it counts, the moon climbs out of the sea and the fishing boats light their lanterns one by one | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Four steps as four small prints on one sheet (a folding fan, a round fan, a square, a tall print), the same bay at dawn, noon, evening and night, each printed in its turn with its label under it | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Up to six values as festival banners hoisted on a green bank, each pole as tall as its value, the value above it and the label at its foot; one banner in red | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A harbour town at dusk: houses and storehouses on a stone quay lighting their windows one by one, a pagoda on the hill, a big mountain, a beacon, boats; the name in a cartouche | `kicker`, `name`, `detail`, `out` |
| `blocks/outro.html` | Evening on the open sea: the sun sinking behind a band of mist, its light broken on the water, islands with pines, a boat sailing out; the closing line in a cartouche, and the printer's seal coming down beside it | `kicker`, `line`, `sign`, `out` |
| `blocks/proofs.html` | Signature: how parts add up to a whole. Four proofs, each pulled from one block alone (the lines, yellow, red, blue), and as each is pulled the same block is printed onto the big sheet until the picture is complete | `kicker`, `caption`, `block1`–`block4`, `out` |

`out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. Give the statement, number, chart and place 5–6 s, the title, steps and proofs 6–7 s (the steps' fourth print is done at about 3.5 s, the proofs' big sheet at about 4 s), the outro 6–7 s. Copy a block into `scenes/` and change it freely: its pictures are examples of the medium, not a template. A new scene starts from its one subject, its hour and the near object in its corner.

## Kit

| File | What it holds |
| --- | --- |
| `kit/woodblock.js` | The medium: `press()` (`P.begin`, `P.print`, `P.key`, `P.white`, `P.border`, `P.matrix`, `P.toScreen`, `P.boxToScreen`, `P.attach`), `plates()` (`pl.add`, `pl.key`, `pl.white`, `pl.front`, `pl.within`), `printPlates`, `printing`, `fill`, `bokashi`, `bokashiRound`, `carve`, `shape`, `spline`, `frame`, `PAL`, `E`, `ramp`, `lerp`, `clamp`, `sway`, `lcg`, `hexRgb`, `rgba`, `mix`; type `metrics`, `baselineIn`, `capTopIn`, `at`, `setLines`, `inkIn` |
| `kit/motifs.js` | Carved shapes: `poly`, `hole`, `oval`, `box`, `boxLine`, `stroke`; land and water `ridgeLine`, `mountains`, `headland`, `through`, `water`, `mist`; trees `pine`, `tree`, `treeRow`, `blossom`, `petals`; weather `rain`, `snow`; people and things `figure`, `boat`, `geese`, `house`, `kura`, `pagoda`, `banner`, `lantern`, `bridge`; the sheet's furniture `cartouche`, `seal` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `splitWords`, `markup`, `fitText`, `count`, `between`, `ease`, `interpolate`, `random` |
| `kit/theme.css` | The paper and the type's colours as tokens, Shippori Mincho B1, `.print`, `.type`, the type classes and the line masks `.ln`, `.li`, `.set`, `.word`, `.glue`, `.run` |
| `kit/fonts/` | Shippori Mincho B1 600 and 800, latin and latin-ext, with its licence |

A new scene: in `once()`, `const P = press(canvas, {width, height, seed})` and read `P.F` for the format (`u` is 1 vmin, `wide`, `tall`). Every frame: `P.begin(time, {zoom})`, collect the frame's shapes on `plates()` from the back to the front (calling `pl.front()` for whatever stands in front), `printPlates(P, pl, printing(time, {out}))`, `P.border()`; then `P.attach()` the type layer, set it with `setLines()` and `at()`, and print it with `inkIn()`. Return the subject and the texts as `{ actors: [...] }`. Give every scene its own seed.

## Don't

- No opaque colour, no colour mixed on the screen, no gradient a printer could not wipe, no glow, shadow, highlight, gloss or lens effect.
- No sketchy or brush-like line, no line drawn over a colour it should stand behind, no colour bleeding through something in front of it.
- No white or light type on a dark sky; no type outside a cartouche unless it stands on pale, bare sky.
- No faces, no figure larger than a sixth of the frame, no samurai, geisha or actor portraits.
- No recreation of a known print: no great wave, no red mountain, no bridge in a sudden shower, no famous view of a famous mountain; no lone cone of a mountain in the middle of the frame. No real crest, seal, signature, publisher's mark or Japanese text: the seal's mark is the house's own sun over waves, and the type is in the film's language.
- No camera shake, no parallax between the planes (it is one flat sheet), no flicker, no particles but petals, rain, snow and foam.

## Pitfalls actually hit

- Snow caps were found peak by peak and one peak buried under its neighbours' slopes made a cap across the whole range; with the caps overlapping, the nonzero fill turned inside out and filled the caps while leaving the mountain bare. Caps are found on the ridge's own summits, highest first, and a lower crag inside a cap belongs to it.
- A sun clipped with the mist bands added under even-odd showed through the mist below the ridge as a red bowl. Clips are a list, each one narrowing the last; mist is a cut, not a window.
- Lines that crossed, and twigs that met a branch, left white notches where a ribbon turned the other way and cancelled under the nonzero fill. Every cut, polygon and shape is turned clockwise, and `hole()` makes a cut-out.
- Colours printed straight through things in front of them: the sea's ripples ran across the cliff, the night through the cartouche, a far range through the near one, the sky through the banners. `pl.front()` punches every earlier block out from behind a shape; a clip with even-odd failed where the shapes of one cut overlapped, the punch (destination-out, nonzero) does not.
- The baren's pass first went down the sheet in columns of large discs and showed as vertical stripes in the half-printed frames. It is now a ragged diagonal front of small rubs.
- The paper's cloud and the block's missed specks were strong enough to read as blotches and as snow in the sky. Both were toned down until they only show in bare paper and up close.
- Houses put in front as plain boxes punched notches of bare paper into the sky above their roofs, and a big mountain put in front punched the mist band across it out to white. Houses and storehouses stand in front with their real outlines; a mountain that mist crosses is never put in front.
- A soft round glow round each lantern on the night sky printed as a muddy smear. The halo is a flat yellow disc that stands in front of the night, as a printer would cut it.
- `pl.within()` first clipped only the colours made inside it: the key lines and the white that a `pl.front()` inside it set aside (a pine on a headland inside a fan) were left unclipped. Every layer made inside `within` now carries its clip.
- The diamonds on the cartouche band changed between frames: the kicker's width was measured after `at()` had set it to the band's width. The width is reset before measuring.
- The first range of the title read as two snow-capped volcanoes side by side. Ranges have crags (`rough`), and snow only stays on summits above nine tenths of the range's height.
- A headland as one big brown slab looked like mud under the multiplied sea. It stands in front, its face is cut into planes, its top carries grass, and rocks with foam stand at its foot.
- In 1:1 the statement's sentence ran into the far range, the steps' tall print covered a label and the place's pagoda touched the cartouche; every block has its own layout per format.

## Lineage

Inspired by the Ukiyo-e style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
