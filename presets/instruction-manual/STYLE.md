# instruction-manual: art direction

An assembly manual of our own design come to life, printed in black and one action blue on warm off-white paper. The things it builds, their parts and the tools are solids drawn in thick, friendly outlines over three flat values, always in the manual's parallel three-quarter view, and the work is done by faceless little fitters with egg-shaped heads, a cap of hair, round bodies and mitten hands. Big step numbers count the job; the part that is new in a step comes in tinted blue along a fat arrow and a dotted guide, then turns white; magnifier circles open on the small fittings; tick and cross panels show the right and the wrong way; parts boxes draw each fitting with its count, and one screw stands at full size against a ruler. Every part fits the parts it meets. Jost for numbers, counts and what is said. For how-tos and instructions, assembly and repair, step-by-step processes, checklists, safety advice and what to do before you start.

This file is the look contract: palette, medium, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a page of a good assembly manual that happens to move: warm paper, black outlines of one weight family (the outer contour heaviest, the folds lighter, the small marks finest), white parts with a lighter top, a middle front and a darker side, no gradients, no shadows, no texture. One thing is drawn per page, in a parallel view from front right and a little above; what is new in this step is the only blue thing besides the arrows. A fitter, if there is one, has no face and no fingers, and does something a person can actually do with that part: holds it, steadies it, drives it, carries it with someone else. Small things that matter get a magnifier with two tangents back to the spot. Numbers are bold and big, counts carry their ×. A frame fails if a part passes through another or floats, if a dowel misses its hole or a pin hangs in the air, if a line breaks into dashes along a silhouette, if anything turns into perspective, if a person shows eyes, a mouth or a hand with fingers, or if a part, box or page carries a maker's name, a logo, a real product's shape or the little man of a known manual.

## Beside its neighbours

`whiteboard` draws by hand while you watch, marker strokes appearing on a glossy board; here nothing is drawn stroke by stroke, the drawing is a printed page and the solids are built and lit in code. `midcentury-toon` is a 1950s classroom cartoon with two hosts with faces on cream paper; here the people are anonymous fitters without faces, the outlines are even and technical and the page is a modern manual. `pictogram` tells a story in flat signs on a grid and counts in rows of identical signs; here everything is a solid seen from three-quarters with its turned faces shaded, and the people bend, reach and carry with real joints. Stick figures are lines; these fitters have volume, clothes and weight. This project's `teardown` takes a device apart in 3D on a bench; here a thing is put together, by people, for the reader to copy.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f6f4ee` | The page: the ground of the film and the colour every exit leaves |
| `--ink` | `#1d1d1f` | Every outline, number and word |
| `--soft` | `#55534f` | Sub lines, small print |
| `--part` | `#ffffff` | Parts and skin: white on top, `+6.5 %` ink on the front, `+15 %` on the side |
| `--accent` | `#2563d9` | Action blue: arrows, the marked word, the new part's tint (its top `#cfdcf6`, two darker values towards the blue on its turned faces); a prop (`color`) |
| `--ok` | `#2b9348` | The tick |
| `--no` | `#d63a2f` | The cross |
| `--font` | Jost | Everything said, step numbers, counts, tags (follows the film's main font) |

Materials keep their own light fills: holes `#4a4946`, metal fittings `#e6e5e0`, steel `#cfcec8`, wood `#f3ead9`, cardboard `#efe5d2`, the mat `#ebe7de`. Fitters wear white shirts and grey trousers (`#8f8c84` to `#a3a098`), dark grey hair caps and shoes `#57565c`. Nothing else has colour.

## The medium, and how the kit makes it

Every drawing is a solid model rendered by a small line renderer of this style's own (`kit/draft.js`): a depth and a face pass per frame on the CPU, then flat fills chosen by each face's angle to a light from the top left front, then the lines, traced from the depth and face buffers so each one stops where something passes in front of it. Line weights at 1080p: outer contour 4.4 px, silhouettes inside 3.0, folds and material edges 2.0, detail 1.45, fine marks 1.0, all with round ends. Round things (the fitters' heads, limbs and hands, a plant) get two values from a smooth light per pixel instead of three by face, which keeps them soft and cel-like. The camera is always parallel and fitted to a box, so a thing fills the room the type leaves in every format.

Parts are built in millimetres (`kit/parts.js`): boards with their holes as dark discs, wooden dowels, cam locks and their bolts, screws with their thread, nails, shelf pins, wall plugs, a hex key, a screwdriver, a hammer, a mallet, an opening carton and a parts bag. Things (`kit/things.js`) list their parts with where each sits, the step that brings it, where it comes from and how it turns on the way; `place()` poses all of them for a moment of a step. The shelf unit here is put together in six steps from 39 parts, and every one of them fits: the dowels go into 8 mm holes at the right depth, the bolts sit where their cam locks catch them, the pins carry the shelf, the nails go through the back into the sides.

The fitters (`kit/people.js`) are solids too: an egg of a head on a tilted axis with a cap of hair (crop, bun, ponytail) or a helmet, a barrel of a body, capsule limbs, mitten hands with a thumb, flat shoes. They are posed by where their hands and feet go; arms and legs bend to reach by two-bone inverse kinematics, the back bends, the head turns to what they look at. `stance()` gives ready poses (stand, hands on hips, point, wave, carry, squat, lift) that take world points to hold.

## What is drawn

Products, fittings and tools of our own design, sized as real ones are, and the people who put them together. One thing per page, on a soft mat or on bare paper; for the place it will stand, a room corner cut open with its wall tops showing, a window, a rug, a plant and a row of books. Products are generic: a low shelf, a box, a frame; nothing has a real model's proportions, a maker's name or a mark. People have no faces, no fingers and no names, and never look like the little man of any known manual.

## Type

Titles in Jost 700 at −0.02em and 1.02 line height, up to three lines; statements in Jost 500 at −0.012em, the marked word in 700 and the action blue. The kicker is small Jost 700 capitals tracked 0.2em over a short heavy rule, as a manual heads its sections. Step numbers are Jost 700 at −0.04em and 25 vmin in a wide frame, with tabular figures; counts read `4×`, `12×` in Jost 700 beside the part they count. Part letters sit in ringed circles. Sub lines in Jost 500 in `--soft`. Numbers follow the page's locale: `3,5 × 16 mm`.

## Motion

Parts move the way a manual's arrows say: each step's new parts slide in along their arrow (an ease out over half a step), a cam lock drops into its hole and turns a quarter late, its click drawn as three short strokes; a screw turns three times on its way in; a nail goes home in three blows of the hammer. Arrows grow out at the start of a step and fade as the parts arrive; the previous step's blue fades to white as the next one starts. Magnifiers open from the spot outwards (the small ring, the tangents, then the lens) and close before the step ends. Fitters move a little and only as people would: the cover's fitter turns from the work to us, the outro's fitter waves, a load bobs gently between two carriers. Cameras only drift. Every drawing comes on outline first and faces after, from the left; the exit takes the faces away first and the outline last, in 0.75 s, while the type lifts and fades: the last frame of a block is bare paper.

## Blocks

| File | Shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The cover: the title beside the shelf, which comes together from its exploded parts while the title is read; the opened carton on the mat; the fitter watches, then turns to us, hands on hips | `title`, `kicker`, `sub`, `color`, `out` |
| `blocks/parts.html` | Signature: the parts list. The carton opens, the boards come out one by one and lie flat on the mat with their letters and counts; the fittings drawn and counted in a box; the tools in another | `title`, `kicker`, `sub`, `fittings`, `tools`, `color`, `out` |
| `blocks/steps.html` | The shelf put together step by step under a big step number: the parts box with counts, blue new parts on fat arrows and dotted guides, magnifiers on the dowels, the cam lock's quarter turn with its click, the shelf pins seen from below and the hammer driving a nail into the back | `kicker`, `steps`, `notes`, `lens`, `per`, `at`, `color`, `out` |
| `blocks/number.html` | A count as a parts list prints it: the figure counts up with its × while the parts drop into rows, one screw at full size (1:1) against a ruler | `value`, `part`, `label`, `sub`, `kicker`, `scale`, `color`, `out` |
| `blocks/statement.html` | A sentence beside a fitter down on the mat, driving a screw into a board on the closed carton, the screw going in under a magnifier with its turn arrow | `text`, `kicker`, `lens`, `color`, `out` |
| `blocks/compare.html` | A cross panel and a tick panel: one fitter lifting the shelf alone, its far end scraping the floor, and two carrying it level between them | `title`, `kicker`, `aCaption`, `bCaption`, `color`, `out` |
| `blocks/place.html` | A room corner cut open: window, rug, plant, the shelf against the wall with its books, its distance to the side wall dimensioned in blue, a fitter stepping back to look | `place`, `kicker`, `sub`, `gap`, `color`, `out` |
| `blocks/outro.html` | The finished shelf with its books, a big tick over it, the fitter waving | `text`, `kicker`, `sub`, `color`, `out` |

Every block works in 16:9, 9:16 and 1:1, returns its text elements and its drawing as actors and ends on bare paper after `out`.

## Kit

| File | What it gives |
| --- | --- |
| `kit/draft.js` | The line renderer: `Draft` (camera, project, scale, render with reveal), `WEIGHT`, `tonesOf`, `mixHex` |
| `kit/solid.js` | Solids in code: lathe, cylinder, tube, sphere, torus, capsule, link, extrude, box, rounded box, pipe, marks and rings; weight classes and materials; vertex normals for round faces |
| `kit/parts.js` | Boards with holes, hardboard, dowel, cam lock, cam bolt, screw, nail, shelf pin, wall plug, hex key, screwdriver, hammer, mallet, carton (open, closed, flaps), parts bag; `FILL` |
| `kit/things.js` | `shelfUnit()` with its steps, detail spots and counts, `place()`, `valuesOf()`, `floorMat`, `roomCorner`, `bookRow`, `pottedPlant` |
| `kit/people.js` | `fitter()` (meshes per hair style, `pose`, `solve`), `stance()`, `reach()`, `BODY`, `LOOK` |
| `kit/page.js` | What the manual prints round its drawings: fat arrows (flat, in space, turning), dotted guides, the click, tick and cross badges, boxes, counts, part icons, letter tags, the magnifier (`lens`, `lensView`) and the full-size screw with its ruler |
| `kit/stage.js` | `fitView` (the parallel camera fitted to a room of the frame), entrance and exit reveals, `exits`, `typeOut`, `paperOnly` |
| `kit/kit.js`, `kit/theme.css` | Text helpers, formats, fonts; tokens and classes (`.kicker`, `.title`, `.line`, `.sub`, `.step`, `.count`, `.label`) |

## Don't

- Don't give a fitter a face, fingers, a logo on the shirt or a name, and don't draw anyone who looks like a known manual's man.
- Don't let a part go where it couldn't: through another part, into a hole of the wrong size, or into the air.
- Don't use the blue for anything but arrows, the new part and the marked word; red and green belong to the cross and the tick.
- Don't add shadows, gradients, paper grain, perspective or a tilted horizon.
- Don't put a maker's name, a logo, a real product or a real furniture name on a part, a box or a page.
- Don't crowd a page: one drawing, one magnifier at a time, one parts box.
- Don't change the line weights per scene; the outer contour is always the heaviest line.

## Pitfalls

- A mesh drawn several times in one frame needs its own scratch buffers per use; the renderer keeps a counter per mesh and frame for that, so call `render` once per frame and canvas.
- Round parts must be marked `cel: true` and have smooth faces, or their values jump from facet to facet.
- Along a silhouette the depth test can fail sample by sample and dash the line: the renderer bridges gaps of up to three samples and drops slivers; keep thin parts at least a few pixels wide on screen or draw them in a magnifier.
- Small fittings vanish in a whole-thing view: a 20 mm nail is a dot next to a 1 m shelf. Show them in a magnifier from a side where nothing covers them (`from` gives the lens its own view; the nail is seen side on, the shelf pin from below).
- IK reaches only 556 mm from the shoulder: a hand target further away straightens the arm and leaves the hand short. Lower or lean the fitter (`drop`, `lean`) until the targets are in reach, and give elbows a pole (`elbow`) so they bend outwards.
- A fitter standing between the camera and the thing hides it: keep people to the side the view comes from least, or behind the thing.
- `fitOnce` with `lines: 1` shrinks any title, because the line box's padding never fits one line exactly; ask for two.
- The exit must reach bare paper: check the frame after `out` + 0.75 s.

## Lineage

Inspired by the Instruction Manual Art style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it. Its still pages of flat drawings are answered here with a manual that moves: solids built and lit in code, parts that really fit and travel into place along their arrows, fitters posed by their hands and feet, magnifiers that open on the fittings, and a parts list that unpacks itself from the carton.
