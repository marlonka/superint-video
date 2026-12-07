# pointillism: art direction

A night painted in points of light. Every picture is a crowd of round dots on a deep indigo ground, and every dot is one pure colour: rose, ultramarine, gold, teal, violet, lemon. Nothing is mixed on a palette; the eye mixes the neighbours, so a hill reads violet because rose and blue dots sit side by side, and a meadow reads green although most of its dots are blue and yellow. The bright dots glow like fireflies and bloom a little, the dim ones stay separate points, and whatever is near the lens melts into the soft discs of lights out of focus. Pictures are nocturnes with one or two lights: a lake under a low moon, a harbour with a lighthouse, a paper lantern with moths round it, a meadow full of fireflies. Words are dots too: they gather out of a swirl of sparks, the marked word in lamplight, and the small lines beside them are real type in cream with a soft glow. Every scene starts with the dots flying in and settling, lives while they breathe and shimmer, and ends when they lift off and drift away. For light and colour, the senses and perception, art and science explainers, nature at night, festivals, evening stories and calm films for children.

This file is the look contract: palette, medium, shapes, people and places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a painting made of nothing but round dots of pure colour shining on a night ground: the sky, the water, the hills, the lamps and the letters are all crowds of dots, and between them the ground shows. No dot is a mixed colour; a dull or dark tone is two or three pure hues side by side, a little dimmer. In one area the dots share a size and a spacing, but each differs a little in size, brightness and place, so the crowd is even and never a grid. The picture has one or two lights, and they are the brightest dots in it, blooming into a halo, with a path of broken glitter under them where there is water; the dim dots of the sky stay crisp points and never turn to fog. Near things are soft discs, far things fine beads. The headline is legible from across the room, its dots cream and white, its marked word gold and orange, the ground under it quieter than the rest of the sky. A frame fails if anything is drawn with a line, a fill or a flat gradient, if a dot is brown, grey, olive or beige, if all dots are one size and one brightness (a wall of LEDs), if the sky is a bright confetti that fights the words, if the bloom turns the picture into a haze, if dots line up in visible squares, if a letter's dots run together into a white blob or are so sparse the word breaks up, or if the smallest words cannot be read at 1080p.

## Beside its neighbours

`lidar-survey` is points too, but measured ones: a survey cloud coloured by height or class, shaded by its depth, with scale bars, profiles and a flight sweeping the land. Here the points are a painter's touches, each a pure colour chosen to mix with its neighbours in the eye; there is no instrument, no measurement and no false colour ramp, only pictures of a night. `neon-tubes` draws with light too, but in continuous bent glass lines of one colour each on a wall; here there is no line anywhere, light is broken into separate points and colour comes from the neighbours. `impasto` and `watercolor` paint by daylight with brushstrokes and washes; here there is no stroke, only the dot. Take `pointillism` for colour, light, perception and calm evening stories; `lidar-survey` for the measured land; `neon-tubes` for nightlife, signs and loud slogans.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#080a19` | The night between the dots: deep indigo, never black. The film's background |
| `--cream` | `#fff2d6` | The lightest dots, the headline's main hue, the small lines |
| `--gold` | `#ffb43a` | Lamplight: the marked word, lit windows, fireflies, the lit column, the dial |
| `--rose` | `#ff6fa6` | Afterglow, rims of light on hills, the warm half of the cool mixes |
| `--ultramarine` | `#3f5cff` | The night sky's main dot, deep water, the hull of a boat |
| `--violet` | `#8c5cff` | Far hills and the sky's second dot |
| `--teal` | `#1fc2b4` | Water and leaves, the cool half of the warm mixes |
| `--accent` | `var(--gold)` | The marked word |
| `--font` | Jost | Every word, in dots or in lines |

The dots draw on sixteen pure hues in `HUE` (`kit/swarm.js`): white, cream, lemon, gold, orange, vermilion, rose, magenta, violet, ultramarine, cobalt, sky, cyan, teal, emerald and leaf, all at full strength. A region never takes a hue of its own: it takes a mix, a weighted list of three to six of these hues, and every dot draws one of them. `MIX` holds the ready ones: `night`, `dusk`, `moon`, `lamp`, `water`, `leaf`, `hill`, `type`, `em`, `spark`, `cool` and `warm`; `blend(a, b, w)` crosses two mixes, so a sky can run from `dusk` at the horizon to `night` at the top. Put complementary hues next to each other (blue dots among the gold of a lamp's reflection, rose among the green of a meadow): that is what makes the colour vibrate. The ground gradient (`#05060f` to `#0d0b21`) and a dim glow round the main light are the only colours not made of dots.

## The medium, and how the kit makes it

- **The night.** `lights(canvas, {width, height})` in `kit/lights.js` is a WebGL2 pass that takes the dots of one frame (`L.dot(x, y, r, rgb, k, soft, halo)` between `L.begin()` and `L.end(time, look)`) and draws them as instanced discs into a half-float light buffer, adding where they overlap. A sharp dot is a bead: a crisp edge, a brighter centre and a faint halo. A soft dot is what a lens makes of a point out of focus: a flat disc with a slightly brighter rim. Only light above a threshold is blurred into a bloom pyramid, so lamps and the moon glow while the dim dots of the sky stay points. The ground is laid underneath as a deep gradient with a glow round the main light (`glowAt`, `glowColour`); a tone curve burns the brightest cores to white while their edges keep their colour, then a vignette and a fine grain that steps twelve times a second. `LOOK` holds the defaults; a scene passes changes per frame (`expo`, `bloom`, `glow`, `haze`, `thr`, `grain`, `vign`).
- **Dots from shapes.** `sample(box, draw, {sp, jit, seed, soft})` paints a shape into a mask and puts dots on a jittered hexagonal grid of pitch `sp` inside it: even, never mechanical. With `soft`, a grey mask thins the crowd instead of dimming each dot, which is how a sky fades out towards the top. The mask's green channel marks a second region (the marked word). `along(points, {sp, jit})` lays dots along a line: a rim, a trail, a beam.
- **Swarms.** `Swarm` in `kit/swarm.js` is a list of layers, far to near. A layer (`S.add(points, opts)` or, rebuilt only when its points change, `S.put(name, points, opts)`) has a mix, a size (`r` in vmin, a number or a range), an energy `k`, a focus (`soft` and `blur` for a lens disc, `halo`), a `depth` for parallax, a life (`wander`, `breathe`, `shimmer`), a way of gathering (`at`, `dur`, `fly`, `from`, `order`, `spread`, `curl`, `trail`) and a way of leaving (`out`, `outDur`, `lift`). `S.flies(n, box)` adds fireflies that loop and blink, `S.quiet(boxes, {k, fall, amount})` dims the layers flagged `hush` round the type, `S.leave(out)` sets the exit for every layer, and `S.draw(time, cam)` hands the frame to the night.
- **Motifs.** `kit/motifs.js` paints the pictures as layers: `sky` (a gradient crowd, densest and warmest at the horizon, with an afterglow band and a few brighter stars), `moon` (cream, lemon and white with darker seas and a haze of warmer dots), `hills` (violet and blue under a broken rim of light, along a `crest`), `water` (rows of dots that widen towards us, with a path of broken glitter under every light), `tree`, `reeds`, `boat` (a dark hull with a lantern and its reflection), `house`, `town` (a shore of gables and a church, lit windows), `lighthouse` (a striped tower whose beam sweeps), `lantern` (a paper lantern with ribs and a warm core), `bokeh` (near lights out of focus) and `backdrop` (a quiet night for blocks without a place).
- **Type.** `setType()` fits a text to a box and lays it out in rows, `typeDots()` fills the letters with dots at about 6 % of the font size (the marked word on the green channel), and the layer is added like any other with `mix: 'type', emMix: 'em', em: true`. `ghost()` places the transparent HTML stand-in over the dotted letters for Studio and fills the small `.line` elements; `focus()` brings a small line in and out of focus; `typeActor()` and `roomOf()` give the actor box and the quiet room round each row.
- **The exit.** With `out`, every dot lifts off and drifts up and away in the last 1.2 s before it, flaring once as it goes and fading out; the small lines blur away 0.8 s before it. The next block gathers its dots out of the dark again.

## Shapes, dots and light

- Think in crowds. A picture is planned as regions (sky, far hills, water, a near shore, the subject, the words), each with its mix, dot size, spacing and energy. The sky's dots are small and dim, the hills a little larger, the subject's the brightest; near things get the largest dots and lose their focus.
- Spacing is even inside a region and changes between regions; a gradient is made by thinning the crowd, never by a fill. Keep the dots apart: the radius stays about a third of the pitch for sharp dots, so the ground shows between them.
- A form is filled with dots, never outlined. A hill is a crowd under a rim of brighter dots along its crest, broken into runs; a moon is a disc of light dots with a few darker seas; a lantern has ribs where its dots are dimmer.
- One main light per picture (moon, lantern, lighthouse, a lit window or two), and nothing else in the picture blooms. Its light falls as glitter on the water below it, in broken rows that widen towards us, and as a rim on the edges facing it.
- Depth is focus: the far range is fine beads, the near shore soft discs, a few big bokeh lights float in front of the lens. When the camera moves, near layers move more than far ones.
- Wherever words stand, the dots round them grow quiet (`hush`): dimmer and fewer, fading softly over a few vmin, so the letters read without a box.

## People, places and things

- Places are nocturnes with depth: a far range under a lit rim, a middle ground of water or a town, a near edge out of focus (reeds, grass, flower heads, bokeh). Lakes under a low moon, harbours with a lighthouse and lit windows, meadows with fireflies, a lantern hung in the night. Each place has a light, and every light on water gets its glitter.
- Things are whole forms filled with dots: a boat with a lantern, a gabled house with lit windows, a church tower, a striped lighthouse, a paper lantern, a poplar. Build a new thing as one or two layers: a body in its mix, a brighter part for its light, a hole in the water for its reflection.
- People are seen from afar, if at all: a small dark figure against a lit window or a lit quay, made as a gap in the crowd with a rim of warm dots. Never a face of dots, never a stick figure, never a wireframe person.
- Figures of a topic become light. A percentage is a dial of a hundred rosettes round the number, lit in gold up to its value; values are columns of dots, each in a pair of pure hues the eye mixes, the marked one in lamplight; steps are lamps on a winding path, a trail of sparks running from one to the next; how colour is made is the signature block, where the camera pulls back from two hues until the eye mixes them.

## Type

- Jost (bundled, OFL) is the only face: ExtraBold (800) for every headline, figure and name set in dots, its round bowls holding the dots well; Medium (500) for the small lines. Both follow the film's font when the user picks another one in Studio.
- Headlines, figures, captions, place names and the closing line are set in dots: the `type` mix (cream, white, a few lemon, rose and sky dots) with the marked word (`*word*`) in the `em` mix (gold, orange, vermilion, rose). The dot radius is 0.25–0.4 of the pitch, the energy about 1.1, so the letters glow without running together.
- Small lines (kickers, sources, labels, details, values, step texts) are real type in cream with a soft glow (`.line`), the kicker in spaced capitals (`.line.caps`); step numerals are dark on their lamps (`.badge`).
- Sizes in vmin: titles 11–13, place names 8.6–11, the closing line 9–11, statements 6.6–9.6, captions 6.2–9, the signature's title 8–10, figures up to 30; small lines 2.7–4.6, kickers 2.7–3.2, never under 2.1.
- Keep 5 vmin clear at the edges of the frame, and keep the type off the main light: words stand in the quiet part of the sky or on dark water, never over the moon or the lamp.

## Motion

- Dots gather. A picture arrives as its dots fly in and settle, each for 0.7–1 s, the crowd in an order: pictures at random or from one side, words from left to right, figures out from their centre, steps one lamp after the other. They come from a swirl (`from: 'swirl'`), out of a point such as a lantern (`from: [x, y]`), up from the ground (`'rise'`) or are simply there and brighten (`'here'`). In flight a dot is a cream spark with a short trail and takes its own colour as it lands; its path curls and straightens again.
- Things come first, then words: the moon and the night in the first second (gathering from before the clip starts, so the first frame already shows dots on their way), the headline from about 0.1–0.5 s, small lines focus in after it.
- Dots live. Each one breathes a little in size and brightness, shimmers on the twelve-a-second beat and wanders round its place; fireflies loop and blink; the lighthouse beam sweeps; bokeh drifts. Nothing ever freezes, and nothing jitters: life is slow and small.
- The camera drifts in by 2–4 % over a scene, with parallax between near and far; the signature block pulls back from nine times closer to the whole picture. No shakes, no cuts inside a scene.
- Dots scatter. With `out`, they lift off and drift up and away in the last 1.2 s, flaring once, in random order; the small lines blur out with them. The next block gathers again.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a lake at night under a low moon, violet hills with a lit rim, poplars on the near hill, a boat with a lantern, glitter under the moon and the lantern, reeds out of focus before the lens, fireflies; the title gathers out of a swirl of sparks | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence whose dots stream out of a paper lantern hanging in the night and settle into letters, moths round the lantern, soft discs of lights out of focus below; the source in a small line | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | A figure in dots gathering out of a swirl; with the unit `%` and a value from 0 to 100 a dial of a hundred rosettes round it lights up in gold to the value, any other unit stands under the figure | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Three or four steps as lamps on a winding path of light, each lamp gathering in turn with its numeral on it and a trail of sparks running on to the next; the steps in small lines under the lamps | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Values as columns of dots rising from a dotted baseline, each column a pair of pure hues mixed by the eye, the marked one in lamplight; values above, labels below | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place as a harbour at night: a town on the shore with a church and lit windows, a lighthouse whose beam sweeps the sky, two boats with lanterns, the glitter of every light on the water, fireflies; the name in dots over the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/mixing.html` | Signature: the camera starts nine times closer, so close that the dots are big discs of two pure colours, named in a small line (`a` + `b`); it pulls back until the eye mixes them (`mix`) and an evening sea appears, painted only in pairs of hues; the title gathers at the end | `kicker`, `a`, `b`, `mix`, `title`, `out` |
| `blocks/outro.html` | The end: a meadow at night (hills, grass with flower heads, near blades blurred before the lens), fireflies, the closing line rising out of the grass, a small line of thanks | `kicker`, `line`, `sign`, `out` |

Dots need about 2 s to gather into a picture and its headline; most blocks are complete by 2.5 s, the steps by 4–4.5 s, the signature by 6.5 s. Give a block 6–7 s (the signature 7–8 s). Set `out` to the moment the last dot should be gone, the clip's end or a little before it; the scatter takes the 1.2 s before it. With `out` 0 everything holds to the cut. Copy a block into `scenes/` and change it freely: a new picture starts as a plan of regions, each with a mix, a dot size and a depth, and one light.

## Kit

| File | What it holds |
| --- | --- |
| `kit/lights.js` | `lights()`: the night (instanced beads and lens discs in a half-float light buffer, bloom of the bright dots only, ground gradient and glow, tone curve, vignette, grain), `LOOK`, `linear`, `lin` |
| `kit/swarm.js` | Colour (`HUE`, `MIX`, `pick`, `blend`), sampling (`sample`, `along`), `camera` and `toScreen`, `Swarm` (`add`, `put`, `leave`, `flies`, `quiet`, `draw`), type (`setType`, `moveType`, `typeDots`, `ghost`, `focus`, `typeActor`, `roomOf`, `FACE`), `memo`, `fmt`, `ramp`, `E`, `rng`, `spline`, `trace`, `clamp`, `lerp`, `smooth(a, b, x)` |
| `kit/motifs.js` | Pictures (`sky`, `moon`, `hills`, `water`, `tree`, `reeds`, `boat`, `house`, `town`, `lighthouse`, `lantern`, `bokeh`, `backdrop`) and shape helpers (`crest`, `yAt`, `bbox`, `inPoly`) |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup` and the shared motion helpers (`ease`, `count`, `fitText`, …) |
| `kit/theme.css` | Tokens, Jost, `.canvas`, `.ghost` stand-ins, `.line` small lines, `.badge` numerals |
| `kit/fonts/` | Jost 500 and 800 (latin and latin-ext) and its OFL |

A new scene: `const layout = once(({ width: W, height: H }) => { const L = lights(canvas, { width: W, height: H }); const S = new Swarm(L, { seed: 'my-scene' }); sky(S, …); hills(S, …); water(S, …); return { L, S }; })`; every frame `S.put('title', dots, { mix: 'type', emMix: 'em', em: true, at: 0.3, … })` with dots from a memoised `typeDots(setType(…))`, then `S.leave(props.out)`, `S.quiet(roomOf([T], u))`, `L.begin(); S.draw(time, cam); L.end(time, look);`, place the stand-ins and small lines with `ghost()` and `focus()`, and return `{ actors }`.

## Don't

- No line, outline, stroke, fill or painted gradient in the picture: everything is dots, and only the ground under them is smooth.
- No mixed colour in a dot: no brown, grey, olive, beige or pastel dots. A muted tone is pure hues side by side, a little dimmer and further apart.
- No grid: no square rows and no dots of one size and one brightness everywhere. Only water lies in rows, because they are its perspective.
- No bright confetti sky and no bloom over everything: the sky is dim and the bloom belongs to the lights.
- No dots touching into blobs, in letters or anywhere else; no letters so sparse they break apart.
- No type over the main light, and no small line without quiet ground under it. No weight under 500, no headline under 800.
- No outlined or wireframe figures, no faces of dots, no stick people.
- No sudden jumps, no strobing and no frozen dots: dots fly, breathe, shimmer and drift, slowly.
- No recreation of a known pointillist painting or of its motif: no Sunday crowd with parasols on a river island, no bathers on a riverbank, no famous harbour, lighthouse or pine of a known painter, no circus or dancers after a known canvas, no swirling starry night. The harbour and the lake here are invented. No real brand, logo, character or building.

## Pitfalls

- The first sky was as bright and dense as the subject and read as confetti that fought the words. A sky is a dim gradient crowd, densest and warmest at the horizon, with a few brighter stars.
- Quieting the dots behind the type made hard dark rectangles. The quiet room follows each row of type with a soft fall-off and eases in.
- Letters set with large, bright dots ran together into white blobs under the bloom. Their dots are 0.25–0.4 of the pitch, and only light above a threshold blooms.
- The moon burnt into a white disc. It is dimmer, with darker seas and a haze of warm dots round it; its glitter is broken rows, not one bright column (which looked like a fir tree of lights).
- A boat on the water disappeared among the water's dots. The water leaves holes for the hull and its reflection.
- Dots streaming out of a lantern first set off from the wrong place, because the curl of their path also turned the start. The curl rises and falls back to zero over the flight.
- Bokeh read as flat balloons. Lens discs are dim, with a soft edge and a slightly brighter rim.
- A negative number raised to a power gave NaN, and the bloom spread it over the whole frame as white. Positions are clamped, and `L.dot()` drops any dot that is not a finite number.
- A year was printed as "1.886". `fmt()` groups thousands only from 10 000 up.
- Step numerals set in dots on small lamps could not be read. They are real type, dark on the lamp.
- A layer handed a new empty array every frame was rebuilt every frame. Use a constant empty array for a layer that is off.
- A mask painted white also set the green channel, so every layer counted as the marked word. `em` is off by default; type layers turn it on.
- The first frame of a block was an empty night. Pictures and headlines start gathering before the clip begins (a negative `at`), so the first frame already shows dots in flight.

## Lineage

Inspired by the Firefly Pointillism style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
