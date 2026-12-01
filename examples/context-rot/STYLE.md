# Stickwerk: art direction

Every film takes place on a single rectangular sheet of deep indigo plain-weave linen stretched inside a brushed brass frame on a pale speckled stone table. A steel needle stitches typography, icons, and connecting loops directly onto dashed tailor's chalk blueprints, joined by tactile felt tiles, paper slips, kraft tabs, and glossy buttons under soft upper-left raking light. The camera travels across this unified canvas as it is built and pulls back at the end to reveal the entire framed tapestry.

This file is the look contract for every film in this style: colour, shapes, light, type, composition and motion. How a film is planned, paced and cut comes from its workflow skill. Read this file before writing scenes and follow it unless `brief.md` says otherwise. `direction.md` makes it concrete for one film, within these rules.

## The frame test

- Is the ground a visible plain-weave indigo linen cloth with individual warp and weft threads, never flat solid blue?
- Does every letter, icon, and line belong to physical craft—satin stitch, chain stitch, running stitch, tailor's chalk, felt, paper, kraft board, or glossy button—with height and shadow?
- Is coral the only loud warm accent, paired strictly with pearl cream, metallic gold, mint, and optional cool ice-blue/lilac fills?
- When the needle is visible, does it cast its own shadow and rest beside the work rather than overlapping stitched text?
- Does the closing shot reveal the full indigo cloth stretched inside its brushed brass frame with corner screws on a light speckled stone table?

## Colour

The canvas stands on dyed indigo linen (linear `0.150 / 0.222 / 0.445`, roughly `#263971`), brightening 16 % toward the centre and darkening 20 % toward the perimeter, occupying 65–85 % of every close frame. Dashed tailor's chalk blueprints sit directly on the weave in `#e9eefb` at 80 % opacity. Primary embroidered text and light fills use pearl thread (`#f4eee0`, `#ebe4d3`, `#fbf7ec`).

Gold metallic yarn (`#e8b54a`, `#d49a2c`, `#f4cf7c`, specular sheen `0.92`) frames borders, corner knots, stars, and structural accents. Coral (`#ff6a4d`, `#f2553a`, `#ff8266`) is the single loud accent colour, reserved for focal titles, active loops, and key emphasis; keep coral under 10 % of any frame. Mint (`#4fd1b0`, `#38b898`, `#74e0c4`) marks external connections, cables, checkmarks, and interactive buttons. Geometric emblems may use ice blue and lilac (`#8fd2ff`, `#5f8ff2`, `#b3a2ff`, highlight `#d9f0ff`).

Tactile surface props use matte off-white felt (`#ece8df`), warm paper slips (`#f6f0e2`), and kraft tabs (`#dcb873`), stitched with dark navy-slate thread (`#2a3142`) for legibility. The rectangular frame is shader-computed brushed brass with two bevels and a stepped profile, resting on a pale speckled stone table (`#dcdcdc` to `#e6e6e6`). Pure `#ffffff` and pure `#000000` never appear.

## Shapes and materials

The linen weave has a thread spacing of 6 world units with subtle per-warp and per-weft colour jitter. Embroidered yarn has a width of 4.3 world units with cross-stitch fibre sheen perpendicular to stitch direction. Satin stitch fills letters and closed shapes; chain stitch forms framed zones and borders; running stitch renders dashed containers, dividers, and paper lines; French knots punctuate corners and vertices.

Felt tiles sit 2.7 world units above the weave with softly rounded corners (`1.5–2.5 vmin` in close views), matte texture, dashed gold perimeter stitching, and enough opacity to hide chalk beneath. Paper slips are crisp rounded rectangles tilted `±2°–4°`. Brass corner screws are slotted and knurled. Corner ornaments inside the inner gold chain-stitch border use delicate dashed concentric arcs.

## Light and depth

A single soft directional light enters from the upper left, creating raking specular highlights across thread ridges and brushed brass while casting soft height-field drop shadows onto the linen weave. Metallic gold yarn reflects stronger highlights (`0.92`) than cotton pearl, coral, or mint thread. Felt tiles, paper slips, buttons, and the hovering steel needle cast distinct soft shadows beneath them according to their physical elevation. Vignette strength is `0.30`; apply no colour-grading LUTs and no film grain overlay.

## Type

All typography uses `Geist`, rendered either as satin-stitched embroidery angled at `-24°` or as subtle stitched chalk for muted sub-labels. World-unit heights are: main title `58`, section headings `44`, labels `27–36`, list items `20`, and notes on paper slips `15–17` (at `2×` camera zoom these read as roughly `6.5 vmin`, `5 vmin`, `3–4 vmin`, `2.3 vmin`, and `1.8 vmin`). Never set embroidered type below `15` world units, or strokes break apart against the weave. Keep headlines to 1–5 words, section lists to 3–5 short lines, and mark at most one accent word per block in coral (`#ff6a4d`).

## Composition

The entire film inhabits one continuous master layout inside the brass frame, framed at medium close-ups (`1.8×–2.6×` zoom) during explanation and full-frame (`1.0×` zoom, slight `1°–2°` table tilt) at the finale. Keep at least `6 vmin` clear breathing margin from screen edges around every active cluster, and never crop embroidered text at the frame border. Anchor each zone around one clear focal emblem, felt cluster, or heading with generous open indigo linen (`40–60 %`) around it so chalk and stitches remain legible.

## Characters and objects

Figures may appear where they make sense (someone at a desk, a figure that gives a place its scale): stitched in this look with adult proportions, designed hair and real detail, never stick figures, and checked at full size; a figure that does not hold up is left out. Everything else is the film's own domain objects built strictly from stitched emblems, felt patches, paper slips, kraft folders, faceted geometric tokens, or glossy four-hole buttons with cross-stitched thread. Small icon tiles (`8–12 vmin`) sit on rounded felt squares with dashed gold borders and crisp inner satin-stitched glyphs.

## Motion

Motion is derived directly from hand embroidery: brisk mechanical precision tempered by fabric weight. Active headlines, hero icons, and focal loops are stitched progressively by the steel needle in sync with spoken cues (starting after a `1.4 s` visual lead-in), while secondary elements—chalk outlines, felt tiles, and checkmarks—fade or pop cleanly onto the cloth without the needle (`0.25–0.45 s`, cubic ease-out). Between stitches, the needle glides out and parks cleanly over open indigo linen, never resting on text.

Paper slips and data tokens travel smoothly along stitched loops (`0.8–1.2 s`). Camera moves across the cloth use a quintic ease over `1.2–2.1 s`, zooming out slightly mid-travel on long spans to keep screen motion below `58 px/frame`. During voice holds, maintain a gentle idle float (`±5` world units drift, `0.9 %` breathing zoom).

## Sound

The needle stitches silently. No thread, needle or cloth-swipe sounds for stitching, sewing or a thread being pulled, not even quiet ones: they repeat with every stitched word and wear on the ear. Sound effects go on things that happen on the cloth: a paper slip or felt tile landing, a latch clicking, a wheel catching, a lantern or star lighting up (tuned to the key of the music under it). Keep them soft and tactile, far below the voice.

## Do

- Pre-draw upcoming focal shapes and routes in dashed `#e9eefb` chalk before stitching them.
- Keep the steel needle and its trailing thread matched to the colour currently being stitched.
- Separate overlapping information onto elevated felt tiles or tilted paper slips so it reads cleanly against the dark weave.
- Use gold chain-stitch borders and French knots to bind finished groups together visually.
- End every film by pulling back to reveal the complete stitched tapestry inside its brushed brass frame on the stone table.

## Don't

- Never draw flat vector graphics, clean CSS drop-shadows, or un-textured UI cards that ignore the linen weave.
- Never use a round wooden embroidery hoop, beige linen, or a dark tabletop.
- Never show drawn human characters, brand logos, or photographic cutouts.
- Never reveal visual metaphors or props before the narration reaches that concept.
- Never park the steel needle on top of letters, icons, or chalk labels.

## Pitfalls

- **Text dissolving into the weave**: Setting `Geist` smaller than `15` world units makes satin stitches collide with the `6`-unit linen grid; notice ragged, unreadable glyphs and raise size or zoom.
- **Harsh camera whipping**: Jumping straight between distant corners of the tapestry at high zoom blurs the weave; notice streaking threads and add a mid-pan zoom-out arc.
- **Unanchored floating decals**: Forgetting height-field shadows under felt, paper, or buttons makes them look pasted on; notice flat cutouts lacking an upper-left shadow edge.
- **Over-crowded coral**: Using coral on backgrounds, borders, and multiple labels weakens focal hierarchy; notice competing warm blobs and demote secondary strokes to pearl, gold, or mint.

## The library

The look is computed, not drawn: `scenes/lib/` holds a small WebGL2 renderer for embroidery. Use it for everything on the cloth; never fake stitches with CSS, SVG or flat canvas drawing.

- `stitches.js`: `Book` builds the world in world units (the cloth is about 2600 × 1550, its middle is `[0, 0]`; at zoom 1 the picture shows 1920 × 1080 of it). `group(name)` starts a named group, and everything laid down after it belongs to that group: `text` (satin-stitched type), `fill` (satin), `radial`, `back`, `run`, `stem`, `chain`, `tube` (one continuous thread), `knot`, `bead`, `button`, `check`, `leaf`, `daisy`, `cross`, `felt` (a felt or paper piece with height), and for the chalk pre-drawing `ink`, `inkText`, `dye` in a group made with `{ ink: true }`. Path helpers: `circle`, `ellipse`, `rrect`, `arcPts`, `curve`, `svg` (an SVG path as outlines), `resample`. `measure(str, o)` gives a text's width, `tip(group, progress)` where the needle is in a group.
- `stickwerk.js`: `Stickwerk` renders a frame from the stitches, a table of group states (how many stitches of each group are made, and where the group lies), the camera `{ x, y, zoom, rot }`, one light, and floating pieces such as the needle and its thread, which cast their own shadows. It also draws the linen, the brass frame and the table.
- `shaders.js`: the GLSL for weave, thread, felt, brass and light.

Every group has its own progress from 0 to 1. A film builds its world once and then, per frame, only says how far each group is stitched and where the camera is. That makes every frame a pure function of time.

## How a film is built

One scene, one cloth, one camera journey, as in `scenes/lib/example/` (read its `README.md` first):

1. `scenes/title.html` is the smallest complete scene: cloth, frame, a title the needle stitches. Start from it.
2. Lay out the whole picture first (`world.js`): every motif the film needs, placed so the final pull-back shows one composed tapestry. Check it with a tour of fixed views before any timing exists.
3. `python tools/make_cues.py` writes `scenes/cues.js` from `audio/words.json`, so every stitch starts on a spoken word.
4. Direct it (`story.js`): what the needle stitches when, what appears without it, where the camera is. Let camera stops frame their targets themselves instead of typing coordinates.
5. The needle is the film's hand. Keep it calm: one posture for a run of work, a parking place beside the work in every pause, an arc between two places, never over anything readable. Check its largest step and turn per frame over the whole film.

Expect about 18 frames per second when rendering 1080p with `--workers 2`.

## Where this style comes from

This style was generalised from a finished film. Its look in code (`kit/`, `scenes/lib/`, `tools/`) came along as it was; the pictures in `references/` are stills of that film. They show the look, never content: a new film takes the look and brings its own subject, cast and places.
