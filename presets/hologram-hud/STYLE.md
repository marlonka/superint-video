# hologram-hud: art direction

A briefing over a projection table in a dark room. Every object is a hologram: light without a surface, made of its own glowing edges, a thin film that lights up where it turns away from the eye, horizontal slices like layers of a volume, and sparks at its joints and atoms. Nothing hides anything else; where light crosses light it adds up and burns towards white. The object stands in a cone of light over a round emitter on a dark, glossy floor that mirrors it faintly; dust drifts up the beam. Objects are not switched on, they are built: a scan ring climbs from the emitter and leaves finished light below it, and at the end comes down again and takes it away. Around the picture runs an interface that reads the real 3D camera: corner brackets with a line of small print in each corner, an azimuth tape that turns as the camera circles, a height spine that follows the scan, lock-on brackets that close on a part's projected box, leaders out to glass cards. For technology and engineering, space, science, anything that is best understood by walking around it and taking it apart.

Beside its neighbours: `ascii-crt` is a flat screen of characters behind curved glass; here nothing is on a screen, the object stands in the room and the camera moves around it. `glass-product` renders real material (glass that bends light, polished metal, soft shadows) for a product shot; a hologram has no material at all, only emitted light, and nothing casts a shadow. `launch` rebuilds a product's own interface on a dark ground; this interface is an instrument around a projection and never a product's UI. The oscilloscope and radar presets of the neighbouring batch plot signals on a display; here the subject is a body in space, built, measured and taken apart.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still from a projection room: one colour of light for the whole hologram (amber only where a number or one part is singled out), every object seen through itself with its back edges dimmer than its front, a rim of film where its surface turns away, slices that run level across it, a beam and a floor that belong to the same emitter, and an interface that is thinner and dimmer than the object it measures. Its readings follow the camera: the tape shows the camera's heading, the bottom line its azimuth, elevation and distance, the spine the height of the scan. A frame fails if an object is lit like a solid (shading from a lamp, a shadow, an opaque face that hides what is behind it), if a part glows in a colour of its own, if lines are thick enough to read as tubes, if the interface outshines the hologram or covers it, if a bracket closes on nothing, or if any of it resembles a HUD from a film, a game or a real device.

## Palette

The hologram is one colour, the `tint` prop of every block (a CSS colour, default `#56dcff`); the shaders work with it in linear light, so where lines and films overlap they run towards the hot white of the scan. The page tokens in `kit/theme.css` derive the interface from the same tint:

| Token | Value | Role |
| --- | --- | --- |
| `--holo` | `#56dcff` (the scene's `tint`) | The projection's colour; everything below follows it. |
| `--room` | `#03090d` | The dark room; the film's `background`. |
| `--text` | 28 % tint in white | Sentences and small print. |
| `--bright` | 55 % tint in white | Brackets, carets, tags, the current step. |
| `--line` | the tint at 62 % | Rules, ticks, panel edges. |
| `--dim` | the tint at 34 % | Scales and rules that step back. |
| `--glow` | the tint at 14 % | The wide line under every bracket and leader. |
| `--panel` | `rgb(2 14 20 / 58%)` | Glass cards. |
| `--amber` | `#ffbf4d` | Numbers to keep, the marked word, the one part or bar that matters. Never more than one amber idea per frame. |
| `--alert` | `#ff5a76` | Reserved for a warning in a custom scene; no block uses it. |

In the picture the hot white of the scan is `#dffcff`, the room above the floor `#03090d` turning to `#061218` towards the horizon.

## The medium, and how the kit makes it

`stage(canvas, {width, height, seed})` in `kit/holo.js` is the projector, one WebGL2 renderer. All light adds up in a half-float buffer; nothing is depth-tested.

- Models (`kit/models.js`) are built in code from the shapes in `kit/mesh.js` and uploaded once with `S.model(def)`. Each draws three ways: edges as screen-space lines of a fixed width (dimmer with distance), the film (`skinLook`: rim, slices, flat), and sparks (points). Every element carries its part, and every part gets its own matrix and light each frame: a rotor spins, satellites run on their orbits, an exploded view pulls parts out along their own lines (`explode`), `hot` lights a part up, `accent` turns it amber.
- The build: `materialize()` gives the scan plane's height for an item's `build`; below the plane the object is finished, at the plane it burns white-hot, above it nothing (or a faint `ghost`). The `scanRing()` model draws the ring at that height, its radius the beam's (`beamRadius()`). At `out` the plane comes down the same way.
- Words as a hologram: `S.plate(text, {maxLines, aspect})` sets words in Geist capitals on a texture (fill, outline, emphasis in three channels) and the renderer stacks it in layers one behind the other: the front layer filled in fine slices, the back ones outlines only, so a turned camera shows walls of stacked light. For titles only.
- The room is drawn in the same pass: a floor with a fine grid that fades with distance, pools of light under the emitters, and each beam integrated along every ray through a cone that widens and fades upwards, with slow streaks in it; dust rises in the beam. Items with `reflect` appear mirrored in the floor, fading with depth.
- The optics: a bloom chain of six levels, colour fringes towards the edges, three-pixel scan lines, a slow brighter band rolling down, grain after the tone curve, a vignette. `glitchAt(time, [moments])` tears a band of rows sideways for a tenth of a second at fixed moments only. The projection breathes by a few per cent twelve times a second.
- `S.camera({at, az, el, dist, fov, shift})` orbits a point; `shift` moves the picture in the frame without bending it, so a hologram can stand beside the words. `S.project`, `S.anchor` and `S.partBox` put 3D points and parts on screen for the interface.

The interface (`kit/hud.js`) is SVG and HTML over the canvas, crisp at any size.

## Shapes, light and depth

- Lines are hairlines (1.5 px at 1080) and brighter where they matter: outlines and edges of parts at full weight, meridians, rings and inner structure lighter. Density is the drawing: a few strong edges and many faint ones.
- The film is thin. It shows a form by its rim, never by shading; slices run level in the world and drift slowly upwards.
- Sparks mark what is small and many: atoms, land on a globe, the corners of a satellite, dust.
- Depth comes from light, not from occlusion: back edges dimmer, parts farther from the camera dimmer, a slow orbit so the eye sees through the object, the floor's mirror image underneath.
- One object at a time on one emitter (two when they are compared), standing inside its beam: under 1.9 m high and 0.9 m from the axis on the 1 m emitter.
- The beam is the room's only lamp. Nothing outside it glows except the interface.

## People, places and things

Things that are built, measured and taken apart: machines (a wind turbine, a quadcopter, a gear train, a two-stage rocket), the earth as a globe of light with satellites on their orbits, a double helix, a town on a round map tile with a river and a park, a bar chart standing on a plate. Every place is generated in code; no real map, satellite picture or city plan. People are not shown as holograms of bodies, and nobody is ever a target: lock-ons close on parts, buildings and bars. A new model starts from its parts: what holds it up, what moves, what you would name in an exploded view, and which four groups it is assembled in.

## Type

Two faces that come with the tool: Geist for words, JetBrains Mono for the interface.

- Small print, codes, readings and tags: JetBrains Mono 400 and 700, capitals, tracked 0.06 to 0.08 em, in `--text`, `--bright` or `--line`; the language's decimal mark (`num()`, `grouped()`), azimuth as three digits on the tape.
- Sentences (`.say`): Geist 560 in `--text` with a faint glow of the tint, the marked word in amber. Words come in one after another in four steps, the way a display builds.
- Numbers to keep (`.big`): Geist 250, amber, tabular figures, the unit small and white beside them.
- Names of places (`.name`): Geist 300 capitals, wide tracking that closes as the name arrives.
- Titles: words of light from `S.plate()` (Geist 700 capitals), with a transparent copy over them (`.ghost`) so Studio can find and retype them.
- Kickers: a solid chip in `--bright` with dark mono capitals.
- Sizes in vmin: titles fill about two thirds of the frame's width, statements 5 to 7, numbers 15 to 22, captions 4.4 to 6, steps and labels 3.2 to 4.2, small print 1.3 to 1.9.

## Motion

- Build, hold, take down. A block opens with its object being scanned up out of the emitter (about two seconds), holds while the camera circles slowly (a few degrees a second, never a cut inside a block), and at `out` the scan ring comes down through it. The title starts with its words half built so the first frame is already a picture.
- The interface arrives with the object: the frame from the corners, the tape and spine growing, then lock-ons. A lock-on comes from farther out, blinks while it acquires, settles in under half a second, then its tag appears; leaders draw out from the part to their card, the card opens downwards.
- Parts move along their own lines: an exploded view slides every part out at once and lets it hang; an assembly brings each group in from where it would hang, hot until it lands.
- Rotation is mechanical and steady: rotors, propellers and gears at their own speeds (gears at the ratio of their teeth), globes and rockets slowly about their axes.
- Glitches are rare and short, at moments the scene chooses: when a part lands, when a step changes.
- Everything is a function of the clip's time; nothing is random or carried from frame to frame.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The title as words of light standing in the beam, layered so the slow orbit shows their depth; a scan ring builds them from the floor up, the first frame halfway through | `kicker`, `title`, `tint`, `out` |
| `blocks/statement.html` | One sentence beside a hologram (a globe by default) that is scanned up while the words come in; a lock-on finds one part | `kicker`, `text`, `source`, `model`, `tint`, `out` |
| `blocks/number.html` | One number measured on the hologram: an amber ring gauge round the emitter fills as the number counts up, the object (a wind turbine) comes up to speed with it | `kicker`, `value`, `decimals`, `unit`, `label`, `note`, `count`, `model`, `tint`, `out` |
| `blocks/steps.html` | Two to four steps as an assembly: each step brings one group of parts home, hot, with a lock-on, while the list lights the step | `kicker`, `caption`, `step1`–`step4`, `stepSeconds`, `model`, `tint`, `out` |
| `blocks/chart.html` | A bar chart of light on a plate with a back wall of guides: bars rise one after another, values read off their tops, the largest amber with a lock-on | `kicker`, `caption`, `labels`, `values`, `unit`, `decimals`, `tint`, `out` |
| `blocks/place.html` | A town of light on a round map tile, generated from `seed`: the camera comes down from above, a pin of light marks one building, a leader carries the name out | `kicker`, `name`, `detail`, `coords`, `seed`, `tint`, `out` |
| `blocks/exploded.html` | Signature: the object taken apart in the air; four lock-ons find the parts worth naming and leaders carry them to glass cards with a name and an amber number | `kicker`, `title`, `part1`–`part4`, `value1`–`value4`, `model`, `tint`, `out` |
| `blocks/outro.html` | The projector switches off: the last line beside the hologram, then the scan ring comes down through it, the beam dies, the emitter goes dark from the rim inwards, the words stay | `kicker`, `line`, `sign`, `model`, `off`, `tint`, `out` |

`model` takes `globe`, `turbine`, `drone`, `helix`, `gears` or `rocket`; each knows its four assembly groups and four callouts. `*word*` marks the amber word. Every block has its own layout for 16:9, 9:16 and 1:1. Copy a block into `scenes/` and change it freely: a new composition starts from the object and from where the camera would stand to understand it.

## Kit

| File | What it holds |
| --- | --- |
| `kit/holo.js` | The projector: `stage()` with `model`, `plate`, `words`, `camera`, `render`, `project`, `anchor`, `partBox`, `resolve`, `box`; `materialize`, `glitchAt`, `beamRadius` |
| `kit/mesh.js` | Geometry of light: `Mesh` with `part`, `anchor`, `with`/`push`/`pop`, `line`, `poly`, `dot`, `circle`, `ticks`, `tri3`, `quad`, `lathe`, `cylinder`, `sphere`, `box`, `torus`, `tube`, `extrude`, `loft`, `grid`, `done`; outlines `gearOutline`, `ngon`, `roundRect` |
| `kit/models.js` | The objects: `emitter`, `scanRing`, `gaugeRing`, `globe`, `helix`, `turbine`, `drone`, `gears`, `rocket`, `city`, `bars`; `MODELS`, `modelFor` |
| `kit/hud.js` | The interface: `hud()` with `instruments`, `frame`, `tape`, `spine`, `lock`, `leader`, `panel`, `gauge`, `pip`, `note`, `say`, `line`; `num`, `grouped`, `deg3`, `stamp`, `acquire`, `WORD` |
| `kit/m.js` | Small 3D maths: `M` (matrices), `v3`, easing, `spring`, `hash`, `sampleKeys` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `splitWords` and more |
| `kit/theme.css` | The tokens, the canvas `.holo`, the interface `.hud`, the words `.say`, `.sub`, `.big`, `.name`, `.label`, `.code`, `.chip`, `.ghost` |

A new scene: in `once()`, `const S = stage(canvas, {width, height, seed})`, `const I = hud(svg, words, S)`, the models it needs through `S.model(...)` (an `emitter()` and a `scanRing()` nearly always), and a layout per format from `S.F` with a camera and a place for the words. Every frame: `materialize()` for the build, `S.camera({...})`, the items (the emitter, the object with its `build`, `parts` and `explode`, the ring), `S.render(cam, {items, words, emitters, look: {tint}, time})`, then `I.begin()`, `I.instruments({cam, time, scan})`, lock-ons from `S.partBox()`, leaders from `S.anchor()`, `I.end()`, the words with `I.say()` and `I.line()`, and `{ actors: [...] }` through `S.box()`. Set `--holo` from the `tint` prop so the interface follows.

## Don't

- No HUD, reticle, typeface or colour scheme taken from a film, a game, a headset or a real product; no logo or trademark in a hologram.
- No solid rendering: no lamp shading, no shadows, no opaque faces, no materials.
- No second hologram colour; amber is for numbers and one singled-out part, not for decoration.
- No interface on top of the object's centre, no bracket on empty air, no reading that the camera or scene does not produce.
- No people as targets; lock-ons are for things.
- No random flicker or glitch: glitches only at moments the scene names.
- No real maps, satellite pictures or city plans as a model's source.

## Pitfalls

- Grain added before the tone curve turned the dark room into snow: the curve lifts the darks eightfold. Grain is added after it now.
- The first beam was a fog-filled glass box, as bright at the top as at the floor, with a dark core: it fades upwards and keeps some light in its middle.
- Layered words at a steep camera angle smeared into each other: the layers stand 0.11 m deep in all, and the title's orbit stays under 20 degrees off axis.
- Taking a hologram down with the build direction flipped made it grow back above the falling plane: the plane comes down, the direction stays.
- The title's first frame showed an empty emitter, because the build started under the words: it starts halfway through them, with the interface already in.
- The scan's hot band burned whole lines of letters to flat white: on words it lights the outline more than the fill.
- The globe's land, as single sparks of a few pixels, did not read as continents: more, larger and brighter sparks.
- The azimuth tape at the foot of the frame ran into the emitter: it sits at the top.
- In 1:1 and 9:16 the emitter, the gauge ring and the step list fought for the same space: each format has its own camera, and words sit beside or above the emitter, never over its rings.
- Cards in the exploded view assigned by index sent leaders across the whole picture: each callout gets the card on its side of the screen, worked out once from where its part lands.
- Lock-on tags on tall parts ran off the top of the frame: near the top they move inside the bracket.
- The height spine ran into the corner print: it is clamped between the frame's top and bottom lines.

## Lineage

Inspired by the Sci-fi Hologram HUD style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
