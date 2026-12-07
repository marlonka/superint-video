# teardown: art direction

A device of our own design in a soft white studio comes apart along its axis, in order: the screws turn out by their pitch and drop away, then the parts lift off one by one from the top and float in a column with even gaps. Each part takes its item number in a balloon on a leader, its row in the parts list and, when it is called, its own dimension: extension lines, slender arrowheads and the size in millimetres read off the model. Then it all goes back together, the screws last, and the overall size is drawn on the shut device. The device is a round speaker built in code from closed solids (moulded fog-white plastic, a knitted cover in the accent, a turned aluminium frame, a board in blue-black solder mask, a paper cone, a foil-wrapped battery, blackened screws), lit by one large softbox and floating above a warm white sweep. Words sit beside it as on a good spec sheet: Geist for what is said and for part names, JetBrains Mono for item numbers, dimensions and the parts list. For hardware launches, product pages, specs, what is inside a thing, how it is built and repaired, bills of materials.

This file is the look contract: palette, medium, materials, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from the exploded view of a product film: one device floating high above a warm white sweep, one soft key from the upper left, the sweep clean below it and curving up into the wall; parts laid out on the table (the knolling block) sit on soft contact shadows. The parts stand on one axis in their assembly order, top part highest, with a clear gap between neighbours; nothing passes through anything. Every material reads as itself: satin plastic, knit with its stitches, turned aluminium, solder mask with its components, matte paper, foil, black oxide. Every mark is true. An item number belongs to one part and its leader ends in a dot on that part. A figure is the model's size in millimetres at that frame (`⌀ 86` is 86 mm across the body, `16` is the screw's length). Arrowheads land on extension lines, extension lines start a small gap off the part, and no line runs through a figure. A frame fails if parts are out of order or touch in mid-air, if a leader crosses another, if a figure is invented, if the device could be taken for a real speaker, phone, camera or appliance, or if any part carries a maker's name, logo, plate or serial number.

## Beside its neighbours

`mechanism` shares the studio but shows machines that run, every part dyed by its role; here nothing runs, the device comes apart, gets numbered and gets measured, and only the cover wears the accent. `cutaway` cuts its products with section planes and draws them in black line on paper; here they are rendered in light and taken apart instead of cut. `glass-product` puts one product on a dark stage and lives on refraction and caustics; here the stage is a bright sweep, every part is opaque, and the product is shown in pieces with its figures. `data-sculpture` builds forms out of data in one material; here every form is a part of a device with a name, a count and a size. `circuit-board` makes a board the whole world, with signals running in its traces; here the board is item 6 of 8.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--sweep` | `#efeeeb` | The warm white sweep: the ground of the film, the colour every exit leaves |
| `--ink` | `#17181b` | What is said, item numbers, balloons, leaders, dimension lines and figures |
| `--soft` | `#4a4c52` | Sub lines, sizes in the parts list and beside names |
| `--grey` | `#86888d` | Kickers, column heads, units, the labels of the title block |
| `--rule` | `rgba(23, 24, 27, 0.18)` | The rules between rows of the parts list |
| `--accent` | `#2b3ddb` | The knitted cover, the called item (its row and its filled balloon), the marked word; a prop (`color`) |
| `--shell` | `#e9e9e6` | The device's fog-white moulded plastic |
| `--graphite` | `#34373b` | Its dark plastic: the base, the dust cap, the button |
| `--font` | Geist | Titles, statements, part names, captions (follows the film's main font) |
| `--mono` | JetBrains Mono | Kickers, item numbers, dimensions, quantities, the parts list, coordinates |

The other materials keep their own colours and are not tokens: turned aluminium `#d2d4d7` (the frame) and `#6c7076` (the driver's basket), solder mask `#1d2738`, paper cone `#b9b1a3`, battery foil `#c9cbce`, rubber `#2a2b2e`, ceramic parts `#d9d1bf`, white plastic `#f3f2ee`. A second colour on the device is a mistake; a second accent in the type is a mistake.

## The medium, and how the kit makes it

A WebGL2 renderer from this project's `mechanism` preset (itself built on the `data-sculpture` engine) works in millimetres: physically based shading, a large softbox key at azimuth −52° and elevation 56° with a soft shadow map fitted to the device (the parts shade each other; the sweep takes no shadow while the device floats, `floor: 0`), a dim fill, light from the room and the sweep, occlusion from above that fades with height so a floating part leaves no smudge on the parts below, depth of field, a grade with a gentle vignette, and an exact fade to the sweep. Three materials are new here: moulded plastic with a fine mould grain and a soft sheen; a knit of V-shaped stitches in columns, its yarn heathered, fuzzy at grazing angles; a thin satin solder mask. Aluminium and screws keep their turned finish from `mechanism`.

The device (`kit/device.js`) is eight items built in place in its assembly from lathe profiles, prisms with holes and eased boxes: 1 six screws (16 mm, a real thread pitch), 2 the knitted cover, 3 the top shell with its button, 4 the aluminium frame with three tabs, 5 the driver (cone, surround, basket, magnet, dust cap), 6 the board with its components, 7 the battery, 8 the base with its bosses and rubber foot. Each part knows its item number, how far it travels up the axis in the exploded view, its extent and its own dimension. A program turns time into a state: the screws turn out by their pitch, then drop; the parts lift top first at a fixed interval and settle with an eased stop; closing runs it backwards. `place` poses the parts from a state, `hull` gives points for the camera, `axes` gives the device's axis and the direction across it as seen, so that callouts can be built in 3D and projected.

Item numbers and dimensions (`kit/callouts.js`) are drawn on a 2D canvas over the picture each frame: a balloon of 17 px radius at 1080p with a 1.5 px ring that draws on from the top, a 1.1 px leader that ends in a 2.6 px dot on the part; dimension lines at 1.25 px with filled arrowheads 13 px long and 6 px wide, extension lines at 1 px that start 5 px off the part and run 8 px past the line, the figure set in a break of the line at 19 px JetBrains Mono, every line and figure on a halo of the sweep colour. Points come from the model, never from the layout: the overall diameter runs between the body's true silhouette points, pushed clear of its outline in screen space; a part's own size is drawn across its face or on extension lines on whichever side keeps it inside the frame and off the type.

## What is drawn

Devices of our own design, built in parts that really go together: here a round speaker of 86 × 45 mm; a new story may scale it (`size`, every figure follows), change its screw count (`screws`, 3 to 8) or recolour the cover (`color`). A new device is a new builder like `speaker()` with the same contract (parts with item numbers, travels, extents, dimensions). The device floats above the sweep, upright, tilted toward the camera by 0.36 rad and leaned to the right in the wide format so its axis runs up the frame on a slant. People do not appear; nor do hands, tools, desks or rooms. Nothing carries a name, logo, plate, serial number or certification mark; the only printed things are the figures of the callouts and the type.

## Type

Titles in Geist 600 at −0.035em, up to two lines; statements in Geist 560 at −0.028em, up to four lines, the marked word in the accent. Kickers in JetBrains Mono 400 at 1.5 vmin, uppercase, tracked 0.14em, in grey. Item numbers in JetBrains Mono 700 at 15 px inside their balloons; dimensions in JetBrains Mono 400 at 19 px (1080p). The parts list is a four-column table (item, name, quantity, size): a ruled header in grey capitals, names in Geist 500, numbers in JetBrains Mono with tabular figures, the called row tinted with 7 % of the accent and its number and name in the accent. Millimetres in the page's locale with one decimal at most: `⌀ 86`, `29,2`, `M2,5 × 16`. The place block sets the place in a drawing's title block: ruled fields with small grey mono labels, the place in Geist 600 as the big field.

## Motion

The device comes apart and goes back together by its program only, never by a free tween: in the signature the screws turn out over 0.9 s while backing out 16 mm, then drop 22 mm in 0.5 s; the parts lift top first, 0.3 s apart, 0.8 s each with an eased stop (`unscrew`, `drop`, `gap` and `dur` in the program's plan). A balloon grows on as its part arrives, its leader drawing from the balloon to the part; the parts list adds the part's row at the same moment. A called item fills its balloon, lights its row and draws its dimension: extension lines first, then the line from its middle outwards, then the figure. Closing fades the balloons as the parts go home, the screws last, then the overall size draws on the shut device. The device turns slowly (0.05 to 0.08 rad per second) the whole time. Title words rise one by one. Exits fade the picture to the bare sweep in 0.7 s while the type sinks and fades: the last frame of a block is the clean background.

## Blocks

| File | Shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The shut device with its overall size, then the whole teardown in one breath, the item numbers arriving with the parts | `title`, `kicker`, `sub` (`{d}`, `{h}`, `{n}`, `{s}` from the model), `open`, `size`, `screws`, `color`, `out` |
| `blocks/teardown.html` | Signature: the full exploded view with the parts list filling in, then the items in `focus` (driver, board, screws by default) called one by one, 1.3 s each, with their own dimension; at `close` it goes back together | `title`, `kicker`, `parts`, `columns`, `focus`, `dwell`, `open`, `close`, `size`, `screws`, `color`, `out` |
| `blocks/statement.html` | One sentence; the device opens just far enough to raise one part out of the stack, with its number, name, size and dimension | `text`, `kicker`, `part`, `name`, `size`, `screws`, `color`, `out` |
| `blocks/number.html` | The parts laid out on the table in rows (knolling), set down item by item; the figure counts the pieces as they land | `value`, `unit`, `label`, `kicker`, `size`, `screws`, `color`, `out` |
| `blocks/steps.html` | A numbered procedure beside the device; each step opens the next group of parts, the current one's balloons filled | `title`, `kicker`, `steps`, `beat`, `size`, `screws`, `color`, `out` |
| `blocks/compare.html` | Two sizes of the device side by side (stacked in 9:16), each set down shut, named, and measured off its own model | `title`, `kicker`, `a`, `aValue`, `b`, `bValue`, `unit`, `color`, `out` |
| `blocks/place.html` | A drawing's title block (place, what is drawn, position, size, date) beside the shut device turning with its overall size | `place`, `object`, `coords`, `date`, `fields`, `size`, `screws`, `color`, `out` |
| `blocks/outro.html` | The exploded device closes, the screws last; the overall size draws on; a closing line and a spec line read off the model | `text`, `kicker`, `sub`, `close`, `size`, `screws`, `color`, `out` |

Every block works in 16:9, 9:16 and 1:1, returns its text elements as actors and ends on the bare sweep after `out`.

## Kit

| File | What it gives |
| --- | --- |
| `kit/engine.js`, `kit/shaders.js`, `kit/m.js` | The renderer: meshes and instances, materials (plastic, knit, solder mask new here), soft shadows, occlusion from above, depth of field, the grade and the fade |
| `kit/studio.js` | `makeStudio` (sweep, softbox, grade; `depth` for a floating subject's shadow volume), `frame`, `orbit`, `fit` (frames points into a rectangle of the picture) |
| `kit/forms.js` | Closed parts: eased boxes, lathe profiles, prisms from outlines with holes, rings, the sweep |
| `kit/device.js` | The speaker: its parts with item numbers, travels, extents and dimensions; `program` (apart and back as a function of time), `still`, `place`, `placeFree`, `hull`, `axes`, `rim`, `dimOf`, `size` |
| `kit/callouts.js` | Balloons, leaders, dimension lines (`dim` on extension lines, `across` a face), arrowheads, haloed figures, `spread` for a column of balloons |
| `kit/view.js` | The view per format, `rig` (studio and device per size and model props), `shoot` (pose, fit, render), `overall`, `partDim`, `itemBalloons`, `arrivals`, the parts list and the spec line |
| `kit/frame.js` | The exit (`exitOf`) and the sweep colour for the fade |
| `kit/kit.js`, `kit/theme.css` | Text helpers, formats, fonts; tokens and classes (`.bom`, `.steps`, `.tag`, `.pair`, `.sheet`) |

## Don't

- Don't move a part by hand. Every position comes from the program or from `placeFree` with a layout computed from the parts.
- Don't write a figure that the model did not give: dimensions come from `dimOf` and `size`, counts from the parts.
- Don't let balloons cross or jump: they sit in one column beside the parts, spread apart, each keeping its slot while others come and go.
- Don't put a dimension over a part's face where an extension line would cross it, and don't put any mark over the type or the parts list.
- Don't add a second accent, a gradient background, a glow, a reflection on the floor or a coloured light.
- Don't give the device a name plate, a logo, a brand, a serial number or the shape of a known product.
- Don't show hands, tools, a desk or a room; the sweep is the only place.
- Don't open the device in a different order than it closes; the screws are always first out and last in.

## Pitfalls

- The direction across the device must be square to the line of sight (`u = a × f`), or the ⌀ line misses the silhouette and cuts through the body.
- The ⌀ line must clear the outline in screen space: `clearOf` pushes it out along the axis until no point of the base's rings lies within 20 px.
- A device floating 260 mm above the floor needs a shadow volume fitted to it (`depth`) and occlusion that fades with height; otherwise the ceiling occlusion paints a smudge on the floor.
- The shadow volume ends a little past the device, so the floor would catch only a sliver of a lifted part's shadow, cut by the far plane: floating shots pass `floor: 0`; only parts that rest on the table keep the sweep's shadow.
- A ring or leader drawn at full ink while k is tiny leaves a stray dash in a still: both fade in over the first third of their draw.
- A cover recessed under the rim keeps the height dimension honest (base plane to rim); a dome above the rim makes the extension line start inside the knit.
- Item numbers in teardown order make the parts list fill from the top; numbers in any other order leave gaps while it fills.
- A dimension label beside a parts list collides in 1:1: `partDim` tries both sides and both ends against the avoid boxes before it gives up.
- Long travels keep parts apart when the stack is seen from above; short ones hide the driver behind the frame.
- The exit must reach the bare sweep: check the frame after `out` + 0.7 s.

## Lineage

Inspired by the Exploded Teardown style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it. Its exploded keyboard on a dark stage, labelled in a column with its specs as text, is answered here with a bright studio, a device that comes apart and goes back together by a program (the screws turning by their pitch), a parts list that fills as the parts arrive, and dimensions drawn on the parts with extension lines and arrowheads, every figure read off the model.
