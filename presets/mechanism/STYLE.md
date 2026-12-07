# mechanism: art direction

Working models of machines we design ourselves, filmed on a cool paper sweep under one large softbox: a planetary gearbox opened by a half section, a pendulum regulator ticking through its escapement, a drum counter carrying its tens, a camshaft lifting four followers against their springs, a beam balance settling, a split-flap board turning its leaves, a Geneva drive stepping and locking, a gear train stepping a motor down to a slow output. Every part is a solid machined from anodised aluminium, steel, brass or blackened steel, with chamfered edges, turning marks on round faces and brushing on flat ones, and every subsystem is anodised in its own dye: what drives, what passes the motion on, what holds back, what changes the kind of motion, what comes out. Nothing is faked. Each part moves by its kinematics as a pure function of time: involute teeth roll in one another at the true ratio and in their tooth phase, followers rise by their cam's law, the escape wheel advances one tooth per swing, the beam swings as a damped pendulum. The picture runs slowed down by a factor the corner states, while the labels give the real speeds. Words sit beside the model as on a good product sheet: Jost for what is said and for part names, JetBrains Mono for figures and readouts. For engineering, how-it-works, product and manufacturing stories, ratios, cycles, sequences, anything where the way a thing moves is the point.

This file is the look contract: palette, medium, materials, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from the product film of a precision model in a studio: one soft key from the upper left, a long soft shadow on the sweep, contact shadows where parts touch, the sweep curving away into a cool grey. Every part is a solid with a real thickness, chamfered edges and a finish that follows its machining (rings on turned faces, streaks along brushed ones); the dyes are saturated but anodised, with a metallic sheen, never plastic. The mechanism is right at that instant: teeth sit in tooth gaps, a follower's roller touches its cam, the Geneva pin is in its slot or the locking disc is in its arc, a spring is as long as the gap it fills, a falling flap hinges on its spindle. A section plane leaves a flat, lit cap hatched at 45 degrees on everything it cuts and nothing else. A frame fails if parts pass through each other or float; if a gear is a star, a cog drawn by eye or out of mesh; if a colour appears that is neither one of the six dyes nor a material's own (steel, brass, black, ruby); if type covers the working point of the mechanism; if anything could be taken for a real product, carries a maker's name, a logo or a serial plate.

## Beside its neighbours

`teardown` takes a device apart along its axes in soft light and floats the parts with item numbers and dimensions; here nothing comes apart, the machine runs and every motion is computed. `cutaway` draws section plates in black line on white paper; here the model is rendered in light and colour, and the section is a cut through a working machine. `glass-product` renders glass and liquids with refraction and caustics; here everything is opaque metal and the inside shows only where a section plane opens it. `brick-toy` builds from toy bricks with studs; here every part is machined to its function, with involute teeth and real clearances. `white-model` and `data-sculpture` share the studio light but show buildings and data forms in one material; here the forms are working mechanisms and the colour carries their roles.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--sweep` | `#e6e8eb` | The paper sweep: the ground of the film, the colour every exit leaves |
| `--ink` | `#14161a` | What is said, part names, leaders, the turn arrows |
| `--soft` | `#474c54` | Sub lines, captions, readouts |
| `--grey` | `#7b818a` | Kickers, units, quiet figures |
| `--drive` | `#ef5527` | What puts the power in: motors, cranks, input shafts, the driver of a Geneva drive |
| `--train` | `#2b66dc` | What passes it on: wheels in mesh, intermediate shafts (a second tone `#5f93f3` keeps neighbours apart) |
| `--control` | `#7b4bdb` | What holds back or keeps time: escapement anchors, the fixed ring of a planetary set, a balance beam |
| `--motion` | `#0e9e8e` | What changes the kind of motion: cams, links, Geneva wheels |
| `--output` | `#e3a20b` | What comes out: carriers, followers, carry gears, the output flange |
| `--frame` | `#c4c8cd` | Bead-blasted aluminium plates, bridges, bases and housings |
| `--accent` | one of the dyes | The marked word, the badge of the active step, the heavier figure; a prop (`color`) |
| `--font` | Jost | Titles, statements, part names, captions (follows the film's main font) |
| `--mono` | JetBrains Mono | Kickers, speeds (min⁻¹), angles, ratios, tooth counts, the slow-motion tag |

The materials keep their own colours: polished steel for shafts, pins and springs, brass for bushes and rating nuts, blackened steel for screws and motor cans, ruby for pallets and jewel planes, warm white for counter drums and scales. A dye names a role, not a part: a new machine assigns its parts to the five roles first and only then picks shapes.

## The medium, and how the kit makes it

A WebGL2 renderer adapted from this project's data-sculpture engine works in millimetres: physically based shading with an anisotropic highlight that runs along each part's machining (turned rings, brushed streaks), a softbox key with a soft shadow map, a strip light that draws a long highlight on curved metal, light from the room and the sweep, occlusion from above, depth of field, a grade with a gentle vignette. Up to three section planes take away a region of the parts marked as cut; their back faces become flat caps lit as the plane and hatched at 45 degrees in world units. Printed characters (counter figures, flap letters) come from one glyph atlas drawn in the film's fonts. Shapes are built in code from outlines: true involute gear teeth with root fillets, internal gears, cam outlines as the envelope of their roller, Geneva wheels with slots and locking arcs, springs rebuilt each frame at their length, lathe profiles and extruded outlines with chamfers. Motion comes from closed forms (`gears.js`): the mesh angle of any pair, planetary sets, Geneva steps, cycloidal cam laws, a deadbeat escapement, a damped pendulum's step response, a flap falling as a body does. Labels, leaders, turn arrows, scales and badges are drawn on a 2D layer over the picture, projected from points on the parts.

## What is drawn

Mechanisms of our own design, built to work: gearboxes, trains, regulators, counters, cams, linkages, balances, indexing drives, display modules. Housings are open, cut or left off so the working parts show. People do not appear; a hand, if a story needs one, is replaced by a crank or a knob. The place is always the sweep: no workshop, no desk, no horizon. Things carry no names, logos, plates or serial numbers; figures belong to the mechanism (drum digits, scale ticks, flap letters). Nothing a viewer would recognise as a real watch, engine, gearbox or appliance.

## Type

Titles in Jost 500 at tight tracking (−0.028em), up to two lines, the marked word in the accent dye; statements and closing lines the same face, larger, three lines at most. Part labels: a square dye chip, the name in Jost 500, the live readout under it in JetBrains Mono with tabular figures (min⁻¹, degrees, ratios). Kickers in JetBrains Mono, uppercase, wide tracking, in grey. Speeds and ratios are real: the slow-motion tag (`▶ 1/50 ×`) says how much slower the picture runs, the readouts do not change with it. German number formats throughout (`1.500 min⁻¹`, `0,45 Nm`, `±3,4°`).

## Motion

The machine moves from the first frame by its own law and never by easing for effect; drives start from rest with a smooth run-up and stop only where a mechanism stops by itself (a Geneva driver after its last lock, a counter on its value, a balance at rest). The camera drifts on a slow orbit, a few tenths of a degree a second, with a shallow focus on the working point. Title words rise one by one; labels rise in the order of the power flow, their leaders growing from the label to a dot on the part; badges and readouts follow the parts they belong to. Exits fade the whole picture to the bare sweep in 0.7 s while the type sinks and fades with it: the last frame of a block is the clean background.

## Blocks

| File | Machine | Props |
| --- | --- | --- |
| `scenes/title.html` | Planetary gearbox, half section through its housing: sun (drive), three planets (train), fixed ring (control), carrier (output); legend with live speeds | `title`, `kicker`, `parts`, `speed`, `slow`, `color`, `out` |
| `blocks/statement.html` | Pendulum regulator: escape wheel, anchor with ruby pallets, pendulum, a beat scale with the swing | `text`, `kicker`, `beat`, `slow`, `color`, `out` |
| `blocks/number.html` | Drum counter: figures carried by the odometer rule, fast drums blurred, decimals on accent drums | `value`, `unit`, `label`, `kicker`, `run`, `color`, `out` |
| `blocks/steps.html` | Camshaft, one cam per step, followers rising in turn against springs; numbered badges ride on the caps | `title`, `kicker`, `steps`, `per`, `slow`, `color`, `out` |
| `blocks/compare.html` | Beam balance: weights set on arrested pans, the arrest drops, the beam swings to the heavier side; ratio under the title | `title`, `kicker`, `left`, `leftValue`, `leftNote`, `right`, `rightValue`, `rightNote`, `leftColor`, `rightColor`, `out` |
| `blocks/place.html` | Split-flap board, each module turning from blank to its letter; caption and a short line above | `place`, `caption`, `where`, `kicker`, `color`, `out` |
| `blocks/train.html` | Signature: compound gear train from motor to output, a label with the real speed on each shaft, total ratio | `title`, `kicker`, `stages`, `names`, `input`, `slow`, `out` |
| `blocks/outro.html` | Geneva drive indexing `steps` times and coming to rest locked | `text`, `sub`, `kicker`, `steps`, `color`, `out` |

Every block works in 16:9, 9:16 and 1:1, returns its text elements as actors and ends on the bare sweep after `out`.

## Kit

| File | What it gives |
| --- | --- |
| `kit/engine.js`, `kit/shaders.js`, `kit/m.js` | The renderer: meshes and instances, section planes with hatched caps, materials and finishes, shadows, depth of field, the glyph atlas, the grade and the fade |
| `kit/studio.js` | `makeStudio` (sweep, light, grade), `frame` (camera, key, shadow region, sections, fade), `orbit`, `fit` (frames points into a rectangle of the picture) |
| `kit/forms.js` | Geometry: boxes with chamfers, lathe profiles, extruded outlines with holes, rings, tubes, springs, wires, flaps, drums, the sweep |
| `kit/gears.js` | Involute outlines and gears, `meshAngle`, `planetary`, `geneva`, cam laws and outlines, `escapement`, `rampTurns` |
| `kit/machines.js` | The dyes and materials, cap screws, the planetary gearbox of the title |
| `kit/escape.js`, `kit/counter.js`, `kit/cams.js`, `kit/balance.js`, `kit/flaps.js`, `kit/geneva.js`, `kit/train.js` | One machine each, built in millimetres, with `pose(…)` and the points labels need |
| `kit/atlas.js` | The characters of drums and flaps, drawn in the film's fonts |
| `kit/notes.js` | Leaders, turn arrows, traces, label placement, `rpm` and `deg` in the page's locale |
| `kit/frame.js` | The exit (`exitOf`), the slow-motion tag, the sweep colour |
| `kit/kit.js`, `kit/theme.css` | Text helpers, formats, fonts; tokens and classes |

A new machine is a new file like `kit/cams.js`: build each moving body once about its own axis, place it each frame from a closed-form function of time, keep anchors for labels, return bounds for `fit`.

## Don't

- Don't animate a mechanism by eye. If a part moves, its angle or lift comes from the part that drives it.
- Don't let teeth, cams or pins slip: check the mesh with a frozen frame at a few angles before you write words over it.
- Don't add a colour for decoration, and don't use a dye for a role it does not have.
- Don't show a machine in real time when it is too fast to read; slow it down and say so in the corner, with real speeds in the labels.
- Don't put text over the working point (a mesh, a pallet, a slot).
- Don't give a part a name plate, a brand, a serial number or a recognisable product shape.
- Don't stage the model in a room, on a desk or in a hand; the sweep is the only place.
- Don't use glass, transparency or glow to show insides; cut them open.

## Pitfalls

- An outline handed to `prism` must not repeat a point; `forms.js` drops repeats, but a polygon that crosses itself still fills wrongly.
- Teeth of a pair mesh only with `meshAngle` and both outlines built with tooth 0 on +x; a phase offset on one of them breaks it.
- A mesh marked `clip: true` is cut by every section plane; a part that must stay whole (gears, shafts, bolts) stays unmarked.
- Atlas characters arrive as instance attributes; the shader rounds the index, so pass whole cell numbers.
- A spring that is longer than its gap pokes through the part above; build the gap first, then the spring.
- `fit` frames the points you give it; leave out what may crop (a motor behind a plate) and include what must not (a label's anchor).
- The exit must reach the bare sweep: check the frame after `out` + 0.7 s.

## Lineage

Inspired by the Color-Coded Mechanism style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it. The renderer is adapted from this project's own `data-sculpture` engine; the machines, their kinematics and this file are written for this preset.
