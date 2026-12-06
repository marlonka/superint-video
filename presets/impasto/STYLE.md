# impasto: art direction

Oil paint with body, painted while you watch. Every picture is laid on a stretched linen canvas toned with a thin burnt-sienna ground: big brushes block in the masses, smaller ones come back only where the form turns or an edge must be sharp, and the lights go on last in the thickest paint. Each mark keeps its height: the bristles leave grooves and ridges, the knife leaves flat glossy planes with a lip where it lifted, a dab stands up like a bead, and one lamp low at the upper left rakes across it all, so every ridge shines on one side and throws a short shadow on the other. Wet colour is dragged into the next stroke, never blended smooth. The pictures are painted motifs, not diagrams: a harbour at sundown, a summer landscape with a hill town, a coast under the moon, a still life of a blue jug and fruit, small canvases on a gallery wall, a palette with paint squeezed from the tube. Titles are lettered in loaded strokes of warm white; small text is set crisp on a calm passage of paint. For art and culture, music, portraits of places and films that should feel made by hand and move.

This file is the look contract: palette, medium, shapes, people and places, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of an oil painting being made, or of the finished canvas, under one lamp: opaque paint with visible strokes everywhere, each stroke with a lit edge toward the upper left and a short shadow toward the lower right, the strokes following the forms (across a sky, along a slope, down a fold, around a fruit), dark passages thin enough to show the linen, lights thick enough to stand up, and the toned ground showing only where the painter has not been yet. The picture has one light and three values you can name (a dark mass, a middle, a light), and its focus has the sharpest edges and the strongest contrast. Words are either painted (warm white paint cut to the letters, the marked word in a cadmium colour) or set small in Young Serif on a quiet plane of paint. A frame fails if anything on screen is a flat fill, a gradient, a vector shape or a photograph, if strokes are all one size, if a stroke lies against the form it paints, if a passage is lit from another side, if paint looks transparent like a wash, if a word sits on a busy passage it cannot be read against, or if the smallest words cannot be read at 1080p.

## Beside its neighbours

`watercolor` is transparent pigment on white paper: the paper is the light, washes dry with soft edges and darker rims, nothing stands up. Here the paint is opaque and has body, the light is paint (titanium white laid on thick), the canvas is toned, and the surface is a relief the lamp reveals. `tablet-sketch` draws on a screen in layers: an ink line, flat fills dropped in, smooth shading, no texture. Here there is no outline (the umber drawing disappears under the paint) and no flat colour: every form is turned by strokes, and the surface is physical. Take `impasto` when the subject is art, music, a place or a feeling; take `watercolor` for something gentler and airier, `tablet-sketch` for a clear how-to.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#8a5532` | The toned canvas: a thin burnt-sienna imprimatura, the film's background, the colour every exit scrapes back to |
| `--linen` | `#d9ccb2` | Raw linen at a tacking margin |
| `--white` | `#f4eee0` | Warm titanium white: painted words, the lights, light HTML text |
| `--umber` | `#2b1c13` | Burnt umber with ivory: the darkest paint, umber HTML text on light passages |
| `--accent` | `#e8781f` | Cadmium orange: the marked word |
| `--gold` | `#f2b11f` | Cadmium yellow: suns, lamps, the current stage, numerals of lists |
| `--blue` | `#273a93` | Ultramarine: night, the cool shadows |
| `--font` | Young Serif | Every word, painted or set |

Paint is mixed from the pigments in `OIL` (`kit/oil.js`) with `paint('ultramarine', ['white', 0.3], ['violet', 0.1])`: titanium white (warm), naples yellow, lemon, cadmium yellow, orange and red, vermilion, alizarin crimson, rose, violet, ultramarine, cobalt, cerulean, turquoise, viridian, sap green, olive, yellow ochre, burnt sienna, burnt umber, payne's grey and ivory black. Mix from them, never from a picker: lit planes are warm (with naples or ochre), shadows cool (with ultramarine or violet), and the darkest dark is umber with ivory or ultramarine, never pure black. Each picture has one complementary pair carrying it (blue jug and orange fruit, gold sky and violet sea, red field and white figure, green wall and gilt frames).

## The medium, and how the kit makes it

- **The easel.** `easel(canvas, {width, height})` (WebGL2) paints strokes into two targets at 1.5× the frame: colour, and paint height with gloss. `E.begin()` lays the toned linen, `E.draw()` adds strokes at time `t`, `E.finish(light)` lights the relief and puts it on screen. `E.camera({x, y, zoom})` looks at the plate; a draw's `layer` moves a whole group of strokes (a word that stays put while the camera travels).
- **Strokes.** A stroke is a bent ribbon with a centre, direction, length, width, a load colour `c` and the wet colour it drags `c2` (`pick` says how much), a time `t0` and a duration over which the brush travels along it. Types: `BRUSH` (bristle lanes that carry their own load, a blob where the brush lands, grooves, ridges at the sides and dry streaks where the load runs out), `KNIFE` (a flat glossy plane with a straight edge and a lip at the lift), `DAB` (a raised bead), `RIGGER` (a thin line), `SCUMBLE` (paint caught only by the canvas tooth), `TUBE` (a round ribbon of paint straight from the tube). `hgt` is the thickness: 0.3 for a lean lay-in, 1 for a loaded brush, 2–3 for impasto lights.
- **The study.** A picture is first drawn flat with Canvas2D as a value-planned study (`Study` in `kit/study.js`): every shape with its colours and how it is to be painted (direction, brush sizes in vmin, thickness, gloss, pick-up, lights). `paintStudy()` turns it into strokes the way a painter works: the biggest brush blocks in, each smaller brush goes back only where the paint still differs from the study, and the brightest passages get thick lights last. A shape map keeps every stroke after the block-in inside its own shape, so silhouettes stay sharp; `spill` lets a shape's strokes run into the ones behind for a lost edge. `manual` shapes are filled by hand.
- **Plates.** `E.plate(strokes, box)` uploads a static picture once; while its strokes are being laid it is drawn live, afterwards from a cache.
- **Motifs.** `kit/motifs.js` holds the builders: skies, clouds, suns, seas, ridges of hills, fields, houses and hill towns, trees, quays, lighthouses, gilt frames and small paintings for the study; glints, ripples, boats, sails, walkers, gulls, smoke and grass as strokes laid every frame for things that move.
- **Words in paint.** `words()` fits a text into a box (balancing its lines), cuts a mask from the glyphs and lays strokes along the letters' stems inside it, the marked word in its own colour; `atlas()` packs several texts into one mask; `stand()` puts the transparent HTML stand-in where the paint is, so Studio can select it.
- **The light.** `LIGHT` is the lamp: from the upper left at about 37° above the canvas, warm, with a cool fill from the other side, sheen on the ridges facing it, a short shadow marched across the height field behind every ridge, occlusion in grooves and a varnish grade with a slight vignette. The linen weave shows only where paint is thin.
- **Ghosts and the exit.** A draw with `ghost` leaves only the relief of strokes painted over (pentimenti). `scrape()` is the exit: a broad knife pulls the ground colour across the canvas in diagonal passes in 0.7 s.

## Shapes, strokes and light

- Everything on screen is strokes. Shapes come from the study and keep sharp silhouettes at the focus; edges far away or in shadow may be lost.
- Strokes follow the form: across a sky and water (with vertical strokes for reflections), along the slope of a hill, down a fold toward where it hangs from, around a fruit's outline and across its middle, along a branch, straight across a wall. Never one direction for a whole picture.
- Fat over lean: darks and the first lay-in thin (the weave shows), middle tones loaded, lights thickest and last. Brush sizes run from about 5 vmin for the block-in down to 0.4 vmin for details; no picture is all one size.
- One lamp, upper left. Lit planes warm and thick, shadow planes cool and thinner, cast shadows fall to the lower right, a reflected light on the shadow side of round things. Night pictures take their light from the moon and windows, still in one direction.
- Values first: plan a dark, a middle and a light mass, and use counterchange (a lit edge against a dark, a shadow side against a lighter ground).
- Highlights are single loaded touches, not outlines: one stroke down a glazed jug, a short touch on a fruit, thick dashes of light on water.

## People, places and things

- Places are painted motifs with depth: a far coast or hills, a middle ground with a town, water or fields, a near edge (a quay, grass, a table edge). Hill towns of warm walls and terracotta roofs, lighthouses, harbours with moored boats, summer fields in strips, rivers under a stone bridge, poplars, a moonlit sea.
- People are small and painted in a few strokes (a coat, legs that step, a head, a hat), never with faces or hands; they walk, stand on a quay, row. Animals are gulls and swallows in two strokes.
- Things are painted from life: a stoneware jug, lemons, oranges and an apple, a white napkin, a walnut table, gilt frames on a gallery wall, a wooden palette with paint squeezed from tubes. Build a new thing as a study shape with its light and shadow, or by hand as a few strokes that turn its form, plus one highlight.
- Figures of a topic become paint: a count is painted, scraped and painted again; values are columns of paint from the tube; steps are small paintings in a hang; a stage of a process is a stage of a painting.

## Type

- Young Serif (bundled, OFL; its lining figures are the default in the bundled cut) is the only face. Painted words follow the film's font when the user picks another one in Studio.
- Painted words (titles, statements, place names, the closing line, block captions, the figures of a number): warm white paint, one `*word*` in cadmium orange (the place name in cadmium red, the closing words in cadmium yellow), laid on a dark or quiet passage. Sizes in vmin: titles 11.5–14, statements 8.6–10, place names 8.5–9.5, closing line 9.5–10.5, captions 6–7.2, figures up to 30–34; never under 3.6 (the signature in the outro's corner, 2.6–3.6, is the only exception).
- Set words (HTML, crisp, pressed into the paint by a lit and a shaded edge): kickers 2.4 uppercase with 0.16 em tracking, details and sources 2.9, museum cards 2.35 (their numeral 1.7), chart values 4.6 and categories 2.6, the number's unit 6.4, the signature block's caption 4.4 and stages 2.3. Light on dark passages, umber on light ones (a pale sky).
- Keep 5 vmin clear at the edges; small text never over the busiest passage of a picture.

## Motion

- A picture is painted while you watch: the block-in (first 35 % of the painting time), the smaller brushes, the lights last; within a pass from the back to the front and from the top down, its front ragged like a painter's.
- Words are lettered after the picture is laid in, stroke by stroke along each letter, in 1.2–1.6 s.
- The camera barely moves: a push of at most 2 % over a scene, or a slow travel across a plate wider than the frame (the place block). No shakes, no cuts inside a scene.
- Things live without boiling the paint: water glints step six times a second, a boat rocks on the swell, gulls flap, smoke rises, grass sways, a walker climbs the road, a sail drifts. Their strokes come from fixed seeds and move as a whole.
- The exit is the knife: `out` scrapes the canvas back to the toned ground in 0.7 s; the next scene paints on it again.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a harbour at sundown painted from the toned canvas (gold band of sky, a violet coast with a lit hill town, glitter on the sea, a quay with a moored boat, gulls), then the title lettered across the dark sky | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence over a wall of palette-knife pulls, cadmium at the top, ultramarine through the middle where the words go, viridian below; the sentence lettered in white, a source under it | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | A count in paint on a field of cadmium red: each figure painted in white, scraped back with the knife and painted over by the next, the last one standing with the earlier ones as faint relief | `value`, `decimals`, `unit`, `kicker`, `label`, `out` |
| `blocks/steps.html` | Three or four steps as small paintings in gilt frames on a green gallery wall, painting themselves one after the other, each with its museum card | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Values as columns of paint squeezed from the tube onto a beech palette, each as high as its value, the marked one in cadmium red | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place as a summer landscape (hills, a hill town with its tower, fields, a river under a bridge, a walker on the road), the camera travelling across it; the name lettered across the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/alla-prima.html` | Signature: a still life painted alla prima in six stages (toned ground, umber drawing, block-in, form, lights), then a raking light swung across it so every ridge throws its shadow; the stages listed beside it | `kicker`, `caption`, `stages`, `out` |
| `blocks/outro.html` | The end: the coast at night under a full moon with its path on the water, the closing line lettered in the sky, the canvas signed in red in the corner | `kicker`, `line`, `sign`, `out` |

A picture needs about 3 s to be painted and 1.5 s to be lettered; give a block 6–8 s (the signature 9 s, so the lamp can swing). Set `out` to the clip's end minus 0.7 s for the knife, or 0 to hold to the cut. Copy a block into `scenes/` and change it freely: a new picture starts as a study with three values and one light.

## Kit

| File | What it holds |
| --- | --- |
| `kit/oil.js` | The medium: `Strokes` and the stroke types, `OIL` and `paint()`, `LIGHT`, `easel()` (`begin`, `draw`, `plate`, `ids`, `text`, `camera`, `finish`), `along()`, `scrape()`, the lettering (`letterMask`, `letterStrokes`, `wrap`, `measure`, `words`, `atlas`, `stand`, `screenBox`, `FACE`) |
| `kit/study.js` | `Study` (shapes, lines, tints) and `paintStudy()`, the study painted coarse to fine |
| `kit/motifs.js` | Study builders (`sky`, `clouds`, `sun`, `sea`, `ridge`, `field`, `house`, `town`, `tree`, `quay`, `lighthouse`, `frame`, `miniature`) and moving strokes (`glints`, `ripples`, `boat`, `sailboat`, `figure`, `gulls`, `smoke`, `grass`) |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup`, `count`, `ease` |
| `kit/theme.css` | Tokens, Young Serif, `.label` (light or umber), `.kicker`, `.card`, `.ghost` stand-ins |
| `kit/fonts/` | Young Serif (latin, latin-ext) and its OFL |

A new scene: `const layout = once(ctx => { const E = easel(canvas, ctx); const st = new Study({w, h, u: E.u}); …shapes…; const P = paintStudy(st, {at, dur}); E.ids(P.ids, P.box); return {E, plate: E.plate(P.strokes, box)}; })`; every frame `E.begin(); E.draw(plate, {t: time}); …moving strokes…; E.finish();`, then set the HTML and return `{ actors }`.

## Don't

- No flat fills, gradients, vector shapes, photos or textures laid over the picture: everything is strokes with height.
- No transparent washes, no white of the paper, no ink outlines (the drawing disappears under the paint).
- No pure black and no grey made from black.
- No second lamp, and no light from below except while the signature's lamp swings.
- No recreation of a known painting or a famous painter's motif: no swirling starry sky, no sunflowers in a vase, no water lilies, haystacks, cathedrals or bridges of a famous series, no self-portrait; a sun's glow is laid in straight strokes, never in rings.
- No small text over a busy passage; no painted word on a light passage it cannot stand out from.
- No boiling paint: a stroke is laid once and stays; nothing jitters every frame.
- No real brand, logo, artwork or building copied.

## Pitfalls

- A sun ringed by concentric strokes read as a famous swirling night sky. Its glow is a radial tint in the study, the disk laid in horizontal strokes.
- The sea's glow, an ellipse round the sun's reflection, reached up into the sky and darkened a column above the sun. It is the lower half only, fading to nothing.
- Plates cached with the canvas weave set to 1 drew seams at the edges of a word's box. The cache clears it to 0.
- Glints on the water read as coins. They are thin dashes of thick paint that step six times a second.
- Stroke edges stood up like cliffs and the picture looked crackled. Height and keep fall off over a bead at the edge, and a brush lays with a rounded tip.
- The statement's knife pulls first looked like flat digital bands, then like tiles with dotted perforations. They have ragged rims, chatter and scraped tooth, kept low.
- Young Serif's figures are old-style by default and a count of 87 bobbed. The bundled cut makes the lining figures the default.
- The number's scrape read as a sticker behind the figures, and the ghost of a 4 behind the last 7 made 874. The scrape is several smaller angled pulls in the field's reds, and ghosts are faint (0.3).
- The gallery wall left bare holes where the paintings hang: the wall is its own plate and the hang is painted over it.
- Paint columns in the chart looked like jelly beans and the palette's crust like sweet wrappers. Columns are straight tube runs with bent turns; the crust is fresh dollops.
- The shape-map cleanup flooded gaps between shapes, painting a black band across the place. It now grows at most two rings from a copy, marks them as edges, and colour is sampled away from edges.
- The closing line wrapped "Gute Nacht, und bis / bald". `words()` balances its lines.
- Hand-laid fruit read as ribbons and pills, and strokes circling the highlight made balls of yarn. A fruit is a study shape with strokes along its outline and across its middle, a reflected light and one small highlight.
- A tablecloth hanging the whole width read as a box; a napkin's corner with its folds running to the tip reads as cloth. The jug's highlight laid as short strokes looked like cracks; it is one loaded stroke that breaks dry at its end.
- The signature's caption accent in cadmium orange disappeared on the sienna ground. The caption appears once the dark wall is laid behind it.
- Light text on the place's pale sky was weak; that block sets its small text in umber.

## Lineage

Inspired by the Impasto · Palette Knife style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/oil.js` and `kit/study.js` adapt its MIT code.
