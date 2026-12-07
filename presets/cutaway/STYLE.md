# cutaway: art direction

The plates of a good service manual or engineering handbook, drawn live: black technical line on a warm white page, objects of our own design seen in three-quarter view and cut open with section planes, the cut faces hatched at 45 degrees, one accent colour for the part that matters. Every drawing is a real 3D model rendered by the kit's own line renderer: outlines, creases and silhouettes in weights that mean something, hidden lines removed, shade lines on turned parts, the hatch on every cut face in the direction of its part. Section planes move: a quarter section runs along a motor from its shaft end while the rotor turns, a half section travels across a valve and gives each part its balloon and its row in the parts list as it passes. Leaders run straight from numbered balloons to dots on the parts; dimension lines with filled arrowheads read their figures off the model; centre lines run through everything that turns. Words stand beside the drawing like the captions of a figure: a grotesk for what is said, a monospaced face for figures, positions, kickers and the parts list. For engineering, products, machines, energy, buildings, infrastructure, how-it-works and repair stories.

This file is the look contract: palette, medium, line, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. The drawing must pass for a plate an illustrator drew with technical pens from a real model: one ink, continuous lines that start and end at corners, the outline of the whole object heaviest, the edges of cut faces next, creases lighter, detail and shade lines finest, nothing doubled or broken where an edge grazes a surface. Every cut face carries its part's hatch at 45 degrees (neighbouring parts in opposite directions, thin parts closer, seals cross-hatched), and the parts a draughtsman never cuts (shafts, bolts, nuts, balls, keys, stems) stand whole in the cut. Paper shows through: faces are the page's white with at most three flat tones of warm grey, and the accent fills one part or one substance only. The type must pass for a figure caption in a well-set manual. A frame fails if lines go soft, glow, wobble or get a hand-drawn jitter; if hatching runs across a part's outline or changes direction inside one part; if colour appears that is not the accent; if an object could be mistaken for a real product, carries a maker's name or a logo; if a balloon or a leader crosses another, or a balloon sits on the drawing.

## Beside its neighbours

`blueprint` draws flat orthographic views in white line on blue drafting film with a title block; here the paper is white, the objects stand in perspective, and they are cut open in 3D with real hidden-line removal. `engraving` cuts tone out of a copper plate with swelling lines in a period manner; here line weights are fixed by what an edge is, and tone comes only from hatching on cut faces and shade lines on turned parts. `pen-plotter` draws generative patterns with a moving pen on coloured paper; here every line belongs to the edge of a solid. `security-xray` sees through bags in false colours on a dark screen; here nothing is transparent, the inside shows because the object is cut. `teardown` takes a device apart in soft studio light with its parts floating; here nothing moves apart, the section plane opens the object where it stands.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f7f6f2` | The page: the film's background, every face of every part, the colour every exit leaves |
| `--ink` | `#16171a` | Every line and hatch, the words, the balloons |
| `--soft` | `#3b3c40` | Sub lines, the lines of steps, materials in the parts list |
| `--grey` | `#6b6c70` | Kickers, column heads, units |
| `--rule` | `#b9b8b2` | The thin rules between the rows of a parts list |
| `--accent` | `#e5461c` | One part or substance per drawing (the winding, the nut, the liquid, the ball, the light), its balloon, the marked word; a prop (`color`) |
| `--font` | Geist | Titles, statements, figures, notes (follows the film's main font) |
| `--mono` | JetBrains Mono | Kickers, balloon numbers, parts lists, step names, dimensions |

Faces take three flat tones by the light (`#f7f6f2`, `#ebeae4`, `#dcdbd3`); an accent part's tones step down by 7 % of black, and its hatch is a dark red-brown, `#5a1c0c`. The light comes from the upper left of the viewer and stays there when the camera turns.

## The medium, and how the kit makes it

`kit/draft.js` is a small line renderer of its own in Canvas 2D. Each part is a closed triangle mesh built in code (`kit/solid.js`: lathes, extrusions with holes, boxes, tubes along paths, springs, spheres, tori, gears, and marks drawn on a surface). For each frame it rasterises every part into a depth and part buffer at full size; the section is the intersection of up to three half-spaces, and where a cut part's inside shows, the back faces become its cut face at the depth where the view ray leaves the section. Then it finds the lines: creases sharper than 26 degrees, silhouettes where facing flips, the edges of cut faces (each triangle against each plane, clipped by the others), the folds where two planes meet inside a part, shade lines on turned parts (meridians that crowd towards the dark side), and marks (lamination lines, threads, seams, the rings of a knurl). Every line is sampled every 1.25 px against the depth buffer, so hidden parts are taken out exactly; gaps of two samples are bridged and slivers of three dropped, so an edge grazing a surface stays one line. Weights at a 1080 frame: the outer contour 3.1 px, silhouettes and cut edges 2.25, creases 1.4, detail 1.05, fine 0.8, shade lines 0.72. Hatching is laid in screen space from the part's own origin, so it stays put when the part turns about its axis.

## What is drawn

Objects of our own design to plausible dimensions in millimetres (a building in centimetres), so every figure a dimension shows comes from the model: a 90 mm frame motor with a finned housing, stator, winding heads, rotor with skewed bars, key, ball bearings, fan and terminal box; a bolted joint M12; a storage vessel with dished heads on four legs; a torch with spring, two cells, switch, reflector, LED and lens; a plain bottle and a vacuum flask; a lighthouse with a spiral stair; a deep groove ball bearing; a flanged ball valve. People are faceless figures turned like the parts (legs, a body, a head, arms as tubes), drawn in fine line, only where they give scale. No brand, no logo, no lettering on any part.

## Type

Geist at 600–650 with tight tracking for titles and statements (6–9 vmin), at 400 for sub lines; figures in Geist with tabular numerals, the unit beside them in mono. JetBrains Mono at 400 in capitals with wide tracking for kickers (`ABB. 1 — SCHNITT A–A`), at 700 in the balloons (a ring of ink, the accent part's ring filled), in parts lists and step names. A hairline in ink draws on under the kicker. Words sit on paper, never on the drawing; the drawing takes the room the type leaves.

## Motion

The drawing comes on like a pen at work: the outer contour first, sweeping from the left in 1.3–1.6 s, silhouettes and cut edges a beat behind, detail and shade lines after them, faces and hatching last. Then the section moves: a plane runs along the object in 1.5–3 s at an even pace and leaves the cut open. What turns turns at the speed of a working machine slowed down (a rotor at about 9 rpm, a bearing's balls at four tenths of its ring), the camera turns half a degree a second at most. Balloons follow one by one, a sixth of a second apart: the leader runs from the balloon to its dot, the ring draws round clockwise from the top, the number comes up in it. Dimension lines grow from their middle to both arrowheads after their extension lines. Words come in one by one with a short spring rise. `out` takes everything away in 0.75 s the way it came: hatching and faces first, then detail, the outline last, the balloons drawn back and the words faded; after it the frame is bare paper. No shake, no zoom bursts, no cuts inside a block.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a motor drawn on, opened by a quarter section running from the shaft end while the rotor turns, then numbered; title, kicker, sub line and a parts list with the balloons' numbers | `title`, `kicker`, `sub`, `parts`, `color`, `out` |
| `blocks/statement.html` | One sentence beside a bolted joint in half section: the washer drops on, the nut (the accent) runs down the thread and sits; the clamped length and the thread on the drawing | `text`, `kicker`, `color`, `out` |
| `blocks/number.html` | A figure that fills something: a vessel in quarter section, the liquid (the accent) rising while the figure counts, the level's height in mm read off the model on a dimension | `value`, `unit`, `label`, `kicker`, `fill`, `color`, `out` |
| `blocks/steps.html` | Up to five steps along a torch in half section, tail to head: each step lights its part in the accent and gets its balloon and its words; the steps before it stay numbered | `title`, `kicker`, `steps`, `step`, `color`, `out` |
| `blocks/compare.html` | Two things cut the same way: a plain bottle and a vacuum flask, the section opening down both at once, the same drink in each, a figure under each that counts, a callout on the vacuum | `title`, `kicker`, `left`, `leftValue`, `leftNote`, `right`, `rightValue`, `rightNote`, `callout`, `color`, `out` |
| `blocks/place.html` | A place in section: a lighthouse cut open, its stair round the column, a keeper on the gallery and one on the stair, the lens drum turning its beams across the page; the light's height on a dimension; the camera rises | `name`, `caption`, `kicker`, `color`, `out` |
| `blocks/section.html` | Signature: a section that travels. The cutting plane (with its arrows and letter) runs along a ball valve and opens it; each part it passes gets its balloon and its row in the parts list, with the quantity counted on the model; then the lever swings and the ball turns its bore across the flow | `title`, `kicker`, `parts`, `columns`, `color`, `out` |
| `blocks/outro.html` | The last plate: a ball bearing in quarter section turning, its balls (the accent) rolling in their grooves, the closing line beside it | `text`, `sub`, `kicker`, `color`, `out` |

Every block takes `out` (the second the exit starts, 0 = hold to the cut) and works in 16:9, 9:16 and 1:1. `*word*` marks a word in the accent.

## Kit

| File | What it holds |
| --- | --- |
| `kit/draft.js` | The line renderer: `Draft` (`camera`, `project`, `depthOf`, `sees`, `partAt`, `render` with parts, section planes, light and a reveal), `WEIGHT`, `mixHex` |
| `kit/solid.js` | Solids built in code: `Solid` (`lathe`, `cyl`, `tube`, `sphere`, `torus`, `extrude`, `box`, `rbox`, `pipe`, `spring`, `gear`, `mark`, `ring`, `with`, `weight`, `build`) and outlines (`circle`, `rect`, `rrect`, `slot`, `gearOutline`, `triangulate`) |
| `kit/things.js` | The objects: `motor`, `joint`, `vessel` and `liquid`, `torch`, `bottle`, `flask` and `fluid`, `lighthouse` and `person`, `bearing`, `valve`, with their `pose…` functions |
| `kit/stage.js` | Around the drawing: `cloudOf`, `fitView` (the camera that fills the room the type leaves), `drawOn` and `wipeOff` (entrance and exit as reveals), `callouts` (where a leader lands, read back from the frame, and where its balloon stands), `landOn`, `unproject`, `exits`, `typeOut`, `paperOnly`, `lit` |
| `kit/sheet.js` | What the illustrator adds: `balloon`, `leader`, `dimension`, `centreLine`, `cuttingPlane`, `arrowHead` |
| `kit/m.js` | Vectors and 4×4 matrices, a seeded generator |
| `kit/kit.js` | `fontsReady`, motion (`E`, `ramp`, `enter`, `rise`), text (`markup`, `splitWords`, `revealWords`, `setText`, `fitText`, `fitOnce`, `list`, `fmt`, `countTo`), `num`, `actorOf`, `formatOf`, `pick`, `bySize`, `hex` |
| `kit/theme.css` | Tokens, kicker and rule, titles and lines, figures and units, the legend, tags, steps and the parts list |

## Don't

- No real product, machine or building, no maker's name, mark or logo on any part, no model numbers but technical designations (M12, DN 50).
- No second colour: the accent is one part or one substance per drawing; everything else is ink on paper with its three grey tones.
- No soft shading, gradients, glows, shadows or textures on the drawing, and no hand-drawn wobble: the pen is a technical pen.
- No hatching on parts a draughtsman leaves whole in a section (shafts, bolts, nuts, balls, keys, stems), no hatching across an outline, no two neighbouring parts hatched the same way.
- No balloon on the drawing, no crossing leaders, no more than six balloons per plate.
- No words on the drawing except balloon numbers, dimensions and short technical callouts; sentences stand beside it.
- No exploding, floating or flying parts: that is `teardown`'s. The section opens the object where it stands.

## Pitfalls

- A cut through a part shows its inside only if the part is a closed shell wound outwards; open meshes gave holes in the hatching, and `Solid` checks every shell's volume.
- Edges that graze a surface (the key on the shaft) came out dashed, because their samples flickered between seen and hidden; gaps of two samples are bridged and slivers of three dropped.
- A fold line between two section planes was placed from the wrong formula and wandered off the part; it is the point on both planes nearest the origin plus the line's direction.
- Shade lines spaced in angle crowded on the lit side of a turned part when the profile ran the other way; they follow the profile's winding and fade where they crowd.
- A dimension placed beyond the shaft's end ran off the frame in the three-quarter view; the title has no dimension, and every other one stands where the drawing leaves room in all three formats.
- Callouts placed by a ray from the drawing's centre bunched on the top cut face; each part can give its balloon a direction.
- Step labels beside balloons in two rows ran into each other where parts sit close (switch and lens); the steps stand in columns under the device (a column beside it in 9:16), their leaders fanning up without crossing.
- A lever turning towards the viewer covered the balloons placed for its open position; it swings away, and each leader's dot is fixed to its part, not to the place it was found.
- Balls left whole in a quarter section floated in the gap where the outer ring was cut away; in the bearing they are cut with the rings, as flat accent discs.

## Lineage

Inspired by the Line-Art Cutaway style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it. Its exploded phone drawn with edge lines in screen space is answered here with true sections: a solid renderer that cuts its models with planes and hatches the faces it cuts, line weights that mean something, shade lines, products of our own and a fuller page.
