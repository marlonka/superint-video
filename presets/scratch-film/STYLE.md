# scratch-film: art direction

Pictures made without a camera: drawn straight onto a strip of black film, frame by frame, and then projected. Wherever a needle has cut through the dark emulsion, the projector's light comes through as a line, white at its core with a fringe of colour at each edge where only the upper layers were cut away. Wherever a scraped shape has been brushed with transparent dye, it glows amber, rose, teal or leaf green, blotchy where the dye dried unevenly, streaked by the brush and darker at the rim where it pooled. Every frame was made by hand, so no two drawings are quite alike: the lines crawl and shimmer twelve times a second. The strip shows itself: perforations glow at both edges, an invented edge code runs beside them, a frame slips now and then and the frame line rolls through the picture, light leaks in at a side, and a solid frame of colour flashes on the beat. The world is the night and its small creatures: fireflies, moths round a lamp, a snail on a stalk of grass, a frog on a lily pad, a hedgehog under a leaf. Use it for children's stories, nature at night, music films, little adventures and playful explainers that want a hand-made warmth.

Its neighbours: `scratchboard` also takes black away to make light, but it works on one board of ink over white clay, builds its tones with fine white hatching that follows each form, has a single amber ink, and never cuts: one calm long take travels through moonlit country. Here the picture is on film, so the perforations, the frame line and the edge code are part of every frame; several dyes fill whole shapes with transparent colour; every line is drawn again for every drawing and boils; and the film keeps the beat with flash frames, slips and cuts. Its creatures are small, round and comic, not wildlife studies. `chalkboard` is a lesson in matt chalk dust on a green-black board, written in school print and wiped with a sponge; here nothing is written on a surface: the line is projected light, it has coloured edges and a bloom, and the words are hand-cut capitals. `neon-tubes` glows with glass tubes fixed to a wall in a wet street, light from things in a place; here the glow belongs to the projection itself, nothing is a sign, and the world is a picture-book night. Take `scratch-film` for a playful hand-made film with a beat, `scratchboard` for a quiet journey, `chalkboard` to teach at a board, `neon-tubes` for a street at night. Do not recreate a known hand-made film, its characters or its shots: the creatures, the scenes and the rhythms here are our own.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Move a point of light through the drawing

Plot the firefly’s path before drawing the bank. Let it skim a water lily, pause over the nearest petal and pull away as the rings expand. Put `lily(g, x, y, size, d, { key, phase })` over the centre of a `lilypad` with the same coordinates. Vary phase and key between plants. Keep the moon larger and steadier than the wing highlights. Leave a dark interval between lettering and the busiest scratch marks.

## The frame test

Pause any frame. It must pass for one frame of a hand-made film running through a projector. The ground is black stock with a faint mottle that crawls from drawing to drawing, never flat digital black and never grey. The perforations glow at both edges. Every line is a scratch: a bright core with colour at its edges, a width that swells where the needle dug in and thins where it lifted, a skip here and there, a few chips beside it. Every coloured shape is dye inside a scratched outline: transparent, blotched, streaked and pooled darker at its rim. Bright lines bloom red-orange into the black round them, the dyes carry grain, and a pinhole, a speck of dust or a hair turns up now and then. There is a picture in the frame (a creature, a plant, the moon, a lamp), never only words. A frame fails if a line is clean and even like a vector stroke, if a fill is flat or has a smooth gradient, if a colour is not one of the dyes, if the type looks typed (no fringe, no jitter, no striations), if the perforations are missing (outside a slip), if anything looks photographic or 3D, or if two consecutive drawings are identical.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--stock` | `#0d0a09` | The black emulsion: the ground of every frame, the perforation lanes, the fades |
| `--light` | `#f7efdf` | The projector's light through a scratch: the core of every line and the type |
| `--amber` | `#f4ae3c` | Dye: the moon, the lamp, blossoms, the snail's shell, the marked word and its underline |
| `--rose` | `#e5487e` | Dye: moth wings, flash frames |
| `--teal` | `#36c1cf` | Dye: the dewdrop, water light, flash frames |
| `--leaf` | `#93cf4e` | Dye: fireflies, leaves, stems, the frog, the caterpillar |
| `--font` | Amatic SC Bold | Every word and figure |

`DYE` in `kit/film.js` has the same colours and two more for small accents: `flame` `#ef6a3a` and `violet` `#8e6cf0` (the inner wings of a moth, a lamp's hottest edge). Line fringes come in four pairs (`warm` yellow and red, `cool` cyan and violet, `leaf` light and dark green, `rose` pink and crimson) and `none`. Lines are light, dyes are colour: nothing in the frame is darker than the stock, and nothing is opaque paint.

## The medium, and how the kit makes it

- **The film.** `new Film(canvas, { width, height, seed })` in `kit/film.js` holds one scene's frame. `F.begin(time)` lays the black stock with its mottle and sets the drawing number: `F.step` counts drawings at twelve a second, and `F.t` is the time of the drawing on screen. Everything is drawn on `F.g`, then `F.print({...})` projects it. `F.F` tells the format (`wide`, `tall`, `square`), `F.u` is 1 vmin in pixels, and `F.safe` is the box inside the perforations where words may stand.
- **The projection.** `print({ perfs, roll, leak, leakSide, grain, hal, flicker, weave, vig, sparkle, black, white })` runs the strip through the gate: the perforation lanes with their glowing holes and an invented edge code (letters, a frame number, never a film-stock brand), `roll` pixels of slip so the frame line and the next frame's top show, light leaking in from one side (`leak`, `leakSide`), then a pass that adds the gate weave, halation that blooms red-orange from every bright line, the projector's hot centre and a vignette, flicker, grain in the dyes, pinholes, dust, the odd hair, a projector scratch that runs down the reel for a few seconds, and fades to black or white.
- **Scratching.** `scratch(g, pts, d, { w, fringe, light, alpha, taper, gaps, chips, closed, key })` in `kit/scratch.js` cuts a line through points: a white core over its fringe, wider where the needle went in, thinner where it lifted, with skips (`gaps`) and chips. `curve(ctrl, { closed, every })`, `ellipse`, `spiral` and `place` make the points; `line` does both at once.
- **Dyeing.** `paint(g, pts, d, { dye, alpha, streak, rim, key })` brushes transparent dye into a closed shape: blotches where it dried, streaks along the brush (`streak` is the brush's angle), a darker pooled rim. `hatch` scrapes a tone out of the black with parallel strokes, `glow(g, x, y, r, dye, a)` is the bloom round a light, and `flashFrame` paints a whole frame in one dye.
- **The boil.** Every call takes the pen `d = pen(F, seed)`, which carries the drawing number. `boil` moves each line a little along its normals for every new drawing, closed shapes evenly all round, so lines crawl in place without drifting. Give each thing its own `key`, so its boil and its blotches are its own.
- **The creatures.** `moon`, `stars`, `grass`, `firefly`, `trail` (the line of light a flying thing leaves), `moth`, `snail`, `frog`, `lilypad`, `reeds`, `ripples`, `flower`, `leaf`, `eggs`, `caterpillar`, `chrysalis`, `lamp`, `hedgehog` and `ground` are drawn with the same tools, each with a size in pixels and its own options (a frog's `puff` and `look`, a moth's `flap`, a flower's `open`, a hedgehog's `curl`).
- **Type.** `kit/type.js` scratches the words into the same picture, so they boil, bloom and weave with it. `setType({ text, x, top, w, max, min, lines, align })` fits a sentence, `printType(g, T, d, { at, beat, out, color, fringe })` scratches it in letter by letter, `label` sets kickers and labels, `setNumber` and `printNumber` set a figure in fixed slots for a count, `ghost(el, T)` lays the transparent HTML stand-in (`.ghost`, `data-prop`) for Studio, and `typeBox` gives the actor.

## Shapes and lines

- Everything is outline first. A shape is scratched round, then dyed inside; the dye may slip a little past its outline, as a brush does, but no colour stands without its line.
- Lines are drawn as a hand draws them: a few soft curves through four or five points, never ruled straight and never a perfect circle. Long lines taper at both ends. Ground lines and water lines break into pieces.
- Shapes are round, plain and readable at a glance: an oval body, two dot eyes, a curl for a shell, petals as four loops. Leave out what the eye does not need. A creature is one size bigger than it would be in a painting, so it reads on a phone.
- Light belongs to things that shine: the moon, the lamp, a firefly, a dewdrop. They glow; nothing else does. Stars are small crosses and dots scratched with a needle point.
- The black is the night. Leave most of the frame black: one picture and its words, with air round both.

## People, places and things

- No people. The heroes are small creatures of the night and the things they meet: fireflies, moths, a snail, a frog, a hedgehog, a caterpillar that becomes a moth, flowers that open after dark, a lamp, a pond, a stalk of grass, the moon.
- The creatures are our own and friendly, never frightening and never a known character from a book, a film or a toy. No logo, product, brand, flag or emblem anywhere; the edge code is invented.
- Places are a garden at night seen from the height of a beetle: the meadow, the pond behind the shed, the light by the door, the edge of a leaf.
- Topics become small adventures. A number is fireflies lighting up one after another as the count rises. Steps are frames on a strip of film, each scratched in on the beat (egg, caterpillar, chrysalis, moth). A chart is evening primroses growing to their values and opening, a moth coming to the tallest. A place is the pond at night with the moon broken on the water. The signature block is moths circling a lamp while the film flashes and slips on the beat.

## Type

- Amatic SC Bold (bundled, OFL): tall, narrow, hand-cut capitals whose lower case are small capitals. It follows the film's font when the user picks another one in Studio. Leading 0.96, tracking 0.03 em; kickers, details and labels 0.1 em.
- Sizes in vmin (the face is narrow, so the sizes are large): titles 17–21, place names 16–22, closing lines 14–19, sentences 12–15, the signature line 12–16, captions 8.4–10, figures 26–30 and their labels 7.2–8.4, chart values 5.6–6.4 (the highlighted one a quarter larger), step words 4.6–5.6, chart labels 4.2–4.6, kickers, details and thanks 4.2–4.6, never under 3.
- The words are scratched light with a warm fringe; kickers, details and labels have a cool fringe. The marked `*word*` is painted in amber dye and underlined with a scratch. Every letter sits a hair differently in each drawing, the newest letters flare brighter, and fine needle striations cross the strokes.
- Set the words in the black, beside the picture, never over a creature or a light. Left-aligned and ragged; only chart values, chart labels and the step words under a horizontal strip are centred. Words stay inside `F.safe`, clear of the perforations.

## Motion

- The film runs on twos: twelve drawings a second, each held for the frames between. Nothing glides at the frame rate; a moving thing jumps a little from drawing to drawing, and everything boils even when it stands still.
- Movement is small and alive: a firefly loops and leaves a line of light, a snail creeps up a stalk, a frog's throat swells, a moth flaps, grass sways. Nothing moves in straight lines at an even speed.
- Words are scratched in letter by letter, a letter or two per drawing. Titles, sentences and names start before 0 s, so the first frame is a full picture with its words. The signature line comes word by word on the beat, its first word already there at 0 s.
- The beat is 0.6 s (100 BPM) unless the music says otherwise. In the signature block the first drawing of each beat is a flash frame (rose, teal, amber in turn) and every fourth beat the frame slips for two drawings while light leaks in. Never more than 2.5 flashes a second: the beat is at least 0.4 s.
- Steps are scratched in one frame of the strip every 0.75 s. The count runs from a quarter to the full figure in 2.4 s. Chart flowers grow from three fifths of their height to their values one after the other and open as they arrive, all within about 1.8 s.
- Leaving: with `out`, the words go in the order they came, light leaks in and swells, and the picture is black 0.8 s after `out`. The outro's `out` lets the film run out of the projector: the frame slips faster and faster, light floods in, a flare of white, then black, all within a second. With `out` 0 everything holds to the cut, which is a hard cut.
- Every scene is a pure function of time and seed: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a night sky scratched into the black, the moon in amber dye, grass along the bottom, a firefly looping through the dark and leaving a line of light, two more blinking. The title stands in big hand-cut capitals over the grass | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence beside a small adventure: a snail climbing a tall stalk of grass towards a dewdrop that holds the moonlight, a glistening trail behind it | `kicker`, `text`, `out` |
| `blocks/number.html` | A figure counted by fireflies: they light up over the meadow one after another as the count rises, each with a little flash, and blink together when it stands. New digits flare as they are scratched | `value`, `decimals`, `prefix`, `suffix`, `label`, `out` |
| `blocks/steps.html` | Up to four steps as frames on a strip of film running through the picture (across in the wide and square frames, down in the tall one), each scratched in on the beat with its number in the corner and its word beside it | `kicker`, `caption`, `step1`–`step4`, `out` |
| `blocks/chart.html` | Up to six values as flowers growing from the ground to their heights and opening; the tallest (or the chosen one) glows and a moth comes to it. Values stand over the blossoms, labels under the ground | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place: the pond at night, the moon broken into dashes on the water, reeds and cattails at its edges, a frog on a lily pad puffing its throat while rings spread. The name stands in the sky | `kicker`, `name`, `detail`, `out` |
| `blocks/dance.html` | Signature: the film keeps the beat. Moths circle a hanging lamp, each scratching its orbit behind it; on every beat a flash frame and a word of the line, every fourth beat a slip and a leak of light | `line`, `beat`, `out` |
| `blocks/outro.html` | The answer to the title: the night is nearly over. A hedgehog trots in and curls up under a big leaf, the fireflies go out one by one and the moon sinks; on `out` the film runs out of the projector | `kicker`, `line`, `sign`, `out` |

Every block is complete in its first frame. The steps are all scratched in by 2.4 s, the chart flowers stand by about 1.8 s, the count stands at 2.4 s, and the hedgehog is curled up by about 2.7 s. Give a block 5–6 s, and the outro at least 4 s with `out` about a second before its end. Copy a block into `scenes/` and change it freely: choose the creature and its small adventure first, then where the words go in the black beside it.

## Kit

| File | What it holds |
| --- | --- |
| `kit/film.js` | `Film` (`begin`, `print`, `g`, `F`, `u`, `t`, `step`, `safe`), `DYE`, `rng`, `wobble`, `cached`, `canvas`, `stepAt`, `twos`, time helpers `ramp`, `E`, `clamp`, `lerp`, `smooth` |
| `kit/scratch.js` | `pen`, `curve`, `ellipse`, `spiral`, `place`, `boil`, `scratch`, `line`, `paint`, `hatch`, `glow`, `flashFrame`, `lily`, and the creatures and things (`moon` … `ground`) |
| `kit/type.js` | `setType`, `printType`, `label`, `setNumber`, `printNumber`, `ghost`, `typeBox`, `runs`, `plain`, `DISPLAY` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `count` and the shared motion helpers |
| `kit/theme.css` | Tokens, the face, the `.film` canvas, `.ghost` stand-ins |
| `kit/fonts/` | Amatic SC Bold (latin and latin-ext) and the OFL |

A new scene: in a memoised setup, `new Film($('cv'), { width, height, seed })`, the layout per format and the type. Every frame, `F.begin(time)`, `const d = pen(F, 'scene')`, draw the picture on `F.g` with the creatures and `scratch`/`paint`, scratch the words with `printType(F.g, T, d, {...})`, then `F.print({...})`. Place the stand-ins with `ghost()` and return `{ actors }`.

## Don't

- No clean vector lines, no even strokes, no perfect geometry: every line is a scratch and boils.
- No flat fills, no gradients except the glow round a light, no colour outside the dyes, no opaque paint.
- No photographs, no 3D, no textures that look scanned.
- No people, no faces of people, no known characters; no logo, brand, product, flag or emblem; no film-stock or maker's name in the edge code.
- No recreation of a known hand-made film or its shots.
- No type over a creature or a light, no type in the perforations, no type that stands still while the picture boils.
- No more than 2.5 flash frames a second, and no whole-frame flashes outside the signature block and the run-out.
- No smooth motion at the frame rate and no camera moves: the film moves on twos, the camera never moves.

## Pitfalls

- The first stock came out brown and hazy: a broad halation lifted the whole black. The bloom is now drawn only from the brightest lines, the mottle is darker, and the black lift is a hair.
- Needle striations across the type looked like candy stripes when they were long and parallel. They are short, a little irregular and never quite parallel.
- The moon's seas, hatched, looked machine-made. They are three irregular blots of darker dye.
- A firefly's trail was missing in the first frame. Trails are drawn from times before 0 s, so the line is already there.
- Fireflies clustered into one bright mass. They are spread over the meadow in a fixed scatter, and in the square, where the meadow is smaller, they are smaller too.
- The signature's flash never fired: the beat was computed from the time on twos, which never lands on a beat. It is computed from the clip time, and the flash goes to the first drawing of the beat.
- The moon's reflection, drawn as even strokes, read as a ladder. It is broken dashes, wider and sparser towards the viewer, each trembling on its own.
- Reeds grew into the place name in the tall and square frames. Reeds under the words stop short of them; in the wide and square frames the left clump stands close to the lens at the bottom instead.
- Blossoms crowded each other in the square chart. Their size is limited by the space each value has, and the values stand clear of the blossoms at any size.

## Lineage

Inspired by the Scratch Film style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
