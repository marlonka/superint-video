# ornament-gold: art direction

A gilded panel. The picture is one flat plane of gold leaf, covered with fields of ornament: roundels, upright rectangles, spirals, triangles, waves, mosaic. Out of these flat fields rise the only things that are painted round and soft: faces, hands, and the thing the film is about. That contrast, modelled form against flat decoration, is the look.

This file is the look contract for this project: the two ways of painting, gold and light, the pattern fields, colour, figures, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes, and follow it unless `brief.md` says otherwise. `direction.md` makes it concrete for one film: which pattern stands for which idea, the cast, the numbers, within these rules.

## The frame test

Check every frame against the stills in the project's `references/` and against these four questions:

1. **Can you point at the modelled thing?** Every frame has one modelled group: a head with its hands, or the subject (a pearl, a fruit, a tool), or both together. It covers 3–20 % of the frame. A frame with nothing modelled is wallpaper; a frame where everything is modelled is an illustration. Both are defects.
2. **Is everything else flat?** Robes, hair, ground, plants, furniture, water and sky are fields: one base colour, one pattern, cut off at the silhouette. No fold, no cast shadow, no gradient, no perspective in any of them.
3. **Is the gold a material?** The ground is leaf laid in squares, and the light crossing it is what makes it gold. A frame whose gold is an even yellow, or whose gold glitters everywhere at once, is a defect.
4. **Does every word stand on a plate?** No lettering on leaf, on a pattern field or on a modelled form.

## Two ways of painting

| | Modelled | Flat |
| --- | --- | --- |
| What | Skin (faces, necks, hands) and the film's subject | Everything else |
| How | One colour with a lit side from the upper left, a shadow side, a small highlight and a fine dark contour | A flat ground filled with tiles of one pattern, each tile upright in the picture plane |
| Material | Smooth paint, never leaf, never a pattern | Paint and leaf, raised lines and studs |
| Made with | `kit/forms.js`: `figure`, `face`, `bust`, `hand`, `orb`, `thing`, `model` | `kit/ornament.js`: `field`, `pattern`, the pattern generators, `tree` |

- The two meet without a transition: a head stands on a robe of rectangles, a hand comes out of a sleeve of roundels, a pearl lies in a round niche cut into a field. Never blend them, never shade a field where it meets skin.
- A field never follows the body it clothes. A robe is a silhouette: a bell, a column, a cloak. Its pattern runs straight through it as if the silhouette were a window onto a larger wall of pattern.
- The subject of the film is the one modelled object and stays the same object through the film (in the shipped blocks a pearl). When an idea changes state, it may change sides: a modelled thing that becomes a flat tile has been filed, stored, forgotten or turned into data. Use that; it is this look's own way to explain.

## Gold and light

- The ground of every frame is leaf: `P.wipe(color('gold'), LEAF)`. Gold covers 35–70 % of the frame, as open ground and inside the fields.
- Leaf is a material with four states (`kit/gild.js`): `LEAF` laid matt (grounds, large fields), `BURNISHED` polished (small accents that flare), `RAISED` polished on a raised ground (hairlines, rims, studs), and paint (`PAINT`, `THICK` for plates and rims that stand above their neighbours). Choose the state, not a lighter or darker yellow.
- One light per scene. It enters at the upper left and crosses the picture once (`sweep`, 8–12 s). Move the light, never the gold: no shimmer loops, no sparkles, no animated gradients.
- Only burnished and raised leaf glints; the bloom comes from those glints alone. Paint never glows.
- Burnished leaf is for accents under about 2 % of the frame each. A large burnished area flares white and eats the picture.

## Pattern fields

A field is one base colour and one pattern. `pattern(name, box, u)` gives both by name:

| Family | Fields | Reads as |
| --- | --- | --- |
| Standing, hard | `blocks` (upright rectangles in black, ivory, grey and leaf), `checker`, `triangles`, `eyes` | order, structure, the awake and counting side |
| Round, soft | `discs` (roundels and rosettes on red gold), `spirals`, `meadow` (flowers on green) | growth, feeling, the living side |
| Flowing, small | `waves`, `scales`, `tesserae` (mosaic in night blue), `rain` | water, night, depth, time |

- Two to four fields in a frame, plus the ground. Neighbouring fields come from different families, so their edge reads without an outline.
- A pattern is an identity: the idea that wears roundels in the first scene wears them in the last. Write the assignment into `direction.md`.
- Tiles are 1.5–6 vmin. Smaller tiles turn to noise at phone size; larger ones stop being a pattern.
- Jewel colours (vermilion, rose, violet, ultramarine, azure, turquoise, emerald) live inside fields as tiles. The only large areas of one paint are the green of a meadow, the night blue of a niche or a night field, and the black and ivory of plates.
- Fields have a hairline of raised leaf round them where they stand free on the gold (`field(…, {line: 'gold'})` or `P.stroke(shape, color('gold'), 0.3 * u, RAISED)`).
- Lines that grow are the spiral tree and its fronds (`tree`, `frond`, `grow`): flat, dark, thinning towards a curl. They are ornament too: never give them bark, leaves in perspective or shading.

## Colour

All colours are the tokens in `kit/theme.css`; read them with `color('name')`.

- **Leaf:** `gold` (the ground), `gold-red` (the ground of round fields), `gold-pale`.
- **The standing colours:** `black`, `ivory`, `grey`. Plates and the hard patterns.
- **Jewel paints:** `vermilion`, `rose`, `violet`, `ultramarine`, `azure`, `turquoise`, `emerald`, `leaf`, `ochre`. `night` and `umber` are the two darks beside black.
- **Skin:** `SKIN.pearl`, `SKIN.honey`, `SKIN.umber`, `SKIN.ebony`. Mix the cast.
- Every frame holds black and ivory somewhere beside the gold; without them the gold has nothing to shine against.
- No colour outside the tokens, no transparency except while something appears, no gradients except inside modelled forms.

## Figures

- Build people with `figure()`. Its head, neck and hands are modelled; its hair and robe are fields. Nobody has legs or feet: a robe reaches to the lower edge of the frame or to the ground field.
- Heads are frontal or turned a little (`turn` within ±0.6), tilted a little (`tilt` within ±0.2), calm. Eyes are `closed`, `down` or `open`; mouths `calm` or `smile`. Nobody grimaces, runs or waves. A figure acts with its head, its eyes and one hand.
- A figure's identity is its robe pattern, its hair and its skin tone. Keep all three through the film.
- Hands hold or show the subject. Put the subject on the fingertips or in the palm, never floating near a hand.
- Figures are tall: a head is 12–27 vmin high, the robe at least three head heights long. Small figures lose the face, and with it the contrast.

## Type

- Federo only (`var(--font)`), one weight. Headlines and kickers are capitals with open tracking (`.headline`, `.kicker`); sentences keep their case (`.statement`, `.label`).
- Every text block stands on a plate (`plate(P, inkBox(P, element))`): black with ivory lettering (`.on-black`, the marked `*word*` in leaf that glints with the light) or ivory with dark lettering (`.on-ivory`, the marked word in vermilion). A plate hugs its lettering and carries a hairline of raised leaf.
- At most two plates in a frame, three with a small title plate. A row of labels that belong together (the steps of a process, the pieces of one word) counts as one. Headlines ≤ 6 words, statements ≤ 12 words, labels ≤ 4 words. No full stop at the end of on-screen text.
- Numbers are set large in leaf (`.figure.gilt`) and count up (`count`).
- Lettering is real HTML in `.ui`; the canvas only paints the plate under it. Never draw text into the canvas.

## Composition

- The picture is one plane, seen from the front. No horizon, no vanishing point, no overlapping depth beyond "a figure stands in front of a tree". Things lie beside and above each other like pieces on a wall.
- Open gold is not empty: it is the most precious part of the panel. Leave a third of the frame as open ground so the light has room to cross.
- Asymmetry: the modelled group sits off centre, the plate balances it. Fields bleed off the frame's edges; plates never do.
- Every format has its own composition (`P.F` is `wide`, `tall` or `square`), not a scaled one. All blocks work at 16:9, 9:16 and 1:1.

## Motion

- **Fields are set, not faded.** Tiles arrive one after another along a front (`order`, `lay`, the `p` of `field`): from the hem up, from one side, or outward from a point. 1.2–2.5 s for a field.
- **Lines grow** from the root to the curl (`grow`). **Plates unroll** from their middle, then the words rise one by one (`revealWords`).
- **Modelled things move whole.** A pearl travels in a low arc, a head turns its eyes, a hand lifts. They never squash, stretch, spin or deform.
- **The camera** only pushes in slowly or pans over the plane (`camera`/`push`, at most 0.6 % zoom a second). No parallax between layers, no rotation, no depth of field, no shake.
- **Between scenes:** a soft crossfade of 12–20 frames (`fadeInFrames`/`fadeOutFrames` on overlapping clips). The gold ground is the same everywhere, so the ornament seems to rearrange itself on one panel. No wipes, no whip pans, no zooms through objects.
- **No scene opens empty.** What a scene builds is already under way when it fades in (`const built = time + 1` for a tree, a meadow, a robe), and a dark ground rises with its tiles instead of standing as an empty slab. A title waits for its plate.
- Nothing loops visibly and nothing stands dead still: when everything is set, the light is still crossing.

## Blocks

| Block | Shows | Text props |
| --- | --- | --- |
| `scenes/title.html` | A figure in a robe of roundels holds up the pearl; the spiral tree and a meadow | `kicker`, `title` |
| `blocks/statement.html` | One sentence on a plate beside a band of one pattern with the pearl in a niche | `kicker`, `text`, `pattern` |
| `blocks/number.html` | One figure in a black medallion, ringed by leaf triangles and a string of pearls | `value`, `unit`, `label` |
| `blocks/steps.html` | Two to five arched panels, each another pattern; the pearl travels from niche to niche | `title`, `steps`, `patterns`, `pace` |
| `blocks/compare.html` | Two figures face each other: a robe of rectangles against a robe of roundels | `title`, `left`, `leftNote`, `right`, `rightNote` |
| `blocks/mantle.html` | Shares of a whole as the bands of one upright robe, each band another pattern | `title`, `parts`, `percent`, `patterns` |
| `blocks/outro.html` | The spiral tree across the gold with a pearl on every branch; the closing line | `text`, `note` |

Blocks are starting points. A film's own scenes are built from the kit the same way: one `<canvas id="panel">`, one `.ui` layer with the lettering, a `layout` built once, and a `render` that paints ground, fields, modelled forms and plates in that order.

## Kit

| File | Holds |
| --- | --- |
| `kit/theme.css` | Colour tokens, Federo, the type classes, `.ui`, `.lines`, `.pin`, `.on-black`, `.on-ivory`, `.gilt` |
| `kit/kit.js` | `color`, `mix`, `shade`; timing (`enter`, `between`, `visible`, `leave`); `camera`, `push`, `sweep`, `sheen`; text (`setWords`, `revealWords`, `rise`, `fitText`, `markup`, `count`, `parts`, `pairs`); `once`, `cached`; the check camera props |
| `kit/gild.js` | `panel()` with `P.begin`, `P.follow`, `P.end`; painting into colour and material at once (`fill`, `stroke`, `rect`, `disc`, `ring`, `stud`, `clip`, `alpha`, `bake`, `stamp`); the materials; paths (`poly`, `smooth`, `rectPath`, `circle`, `ellipse`); `plate`, `inkBox`, `boxOf` |
| `kit/ornament.js` | `field`, `lay`, `order`, `pattern`; `blocks`, `discs`, `spirals`, `triangles`, `checker`, `waves`, `scales`, `tesserae`, `meadow`, `rain`, `frieze`, `flecks`; `curl`, `frond`, `tree`, `grow`, `strokeTo` |
| `kit/forms.js` | `SKIN`, `tones`; `model`, `orb`, `thing`; `face`, `bust`, `hand`, `hairShapes`; `figure` |

A scene's frame, in order: `P.begin(camera(P, time, props))`, `P.follow(ui)`, `P.wipe(color('gold'), LEAF)`, fields and lines, modelled forms, plates, then `const light = sweep(P, time); sheen(P, light); P.end({ light })`.

## Don't

- No modelled robes, drapery, folds or bodies under cloth. No flat faces.
- No photographs, textures from files, emoji, AI images or stock ornaments: everything is painted in code.
- No drop shadows, glows, blurs or outlines in CSS on anything but the lettering's own gilt.
- No perspective, isometry, 3D turns or parallax.
- No text on leaf or on patterns; no text drawn into the canvas.
- No second light, no light that stands still for a whole scene, no gold that animates by itself.
- No copies of existing paintings, their figures or their compositions: the look is a way of painting, the pictures are the film's own.
- No pattern as mere filler: when a field appears, it stands for something or clothes someone.

## Pitfalls

- **Rising words and plates.** `inkBox` reads layout positions, so a plate does not jump while its words rise. Never put `rise()` on a `.pin` group itself (it would replace the transform that centres it); rise its children.
- **A block element is as wide as its container.** Lines that share a plate sit in `.lines`, whose children hug their text. Mark lines that are not split into words with `data-ink`.
- **Cost.** Every tile is painted twice a frame. Keep a frame under about 6000 tiles; `bake` a finished field into a sprite and `stamp` it when a scene holds many fields that no longer change.
- **Seeds.** Every field and tree takes a `seed`. Give each its own, or two fields with the same generator look identical.
- **Frames stand alone.** Nothing may depend on the frame before: build layouts with `once`/`cached`, derive everything else from `time`.
- **Without WebGL2** the panel falls back to plain light: the picture stays correct but the leaf is flat. Renders and Studio have WebGL2; check there, not in a stripped-down browser.
- **Skin needs a `box`.** `model()` and `thing()` shade inside the box they are given; a box much larger than the shape loses the shadow side.
