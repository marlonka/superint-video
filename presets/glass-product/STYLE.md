# glass-product: art direction

A fictional product in glass and metal on a dark studio stage, the way a premium launch film shoots it: thin strip lights draw its edges in the dark, a single sweep of light runs over glass and metal, the glass bends what stands behind it and throws a warm caustic onto a black lacquer floor that mirrors everything. The camera glides slowly, close-ups go soft in front and behind, and the product's own warm light is the one note of colour. Two products ship with the kit, both invented for it: a speaker lamp (a tall glass cylinder on a machined base, a polished column with fins and a driver inside, a ring of light at its foot) and a perfume flacon (a thick glass block with amber liquid, a champagne collar and cap). For product launches, consumer tech, beauty and design objects.

It is not `launch` and not `stained-glass`. `launch` rebuilds a real software interface in code and moves screens, cursors and type: it shows a product's surface, never an object. `stained-glass` is coloured window glass held in lead, lit flat by daylight through a window. Here glass is a clear, thick object you could pick up, lit by a studio, and the frame is a photograph of it.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for launches `superint-launch`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame of a premium product film: one fictional product (or its glass pieces) on a dark stage; its outline drawn by thin highlights, a rim line on each side; glass you can see through that bends and darkens what lies behind it; a black glossy floor that holds its reflection; one warm light (the product's ring or a champagne trim) against cool blue-black; type thin and quiet, beside or above the product, never on it. A frame fails if the product is real or carries a brand; if it is lit flat from the front or looks like a grey CG render; if the glass reads as grey plastic; if the floor has no reflection; if a second accent colour appears; if the frame turns bright; or if its smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--stage` | `#07080b` | The cove at its darkest and the film's ground colour |
| `--floor` | `#101115` | Black lacquer under the product |
| `--aluminium` | `#cfd3d9` | Bright metal: spun discs, the inner column |
| `--graphite` | `#3a3e45` | Dark metal: the speaker's base and fins |
| `--champagne` | `#e2c9a0` | The warm metal of caps, collars and trims |
| `--glow` | `#ffc98a` | The product's own light: the ring, the gauge, the highlighted column |
| `--ink` | `#eef1f5` | Titles, headlines, numbers |
| `--soft` | `#a9b0ba` | Sub lines, details, labels under columns |
| `--muted` | `#8a919b` | Kickers, specs and the note |
| `--accent` | `#f3dcb4` | `*word*`: the champagne trim in light; one per text |

The 3D side keeps its own values in `kit/products.js`: finishes `FINISH` (aluminium `#cfd3d9`, champagne `#e2c9a0`, graphite `#3a3e45`, steel `#b8bcc2`, gold `#f0cf8e`, black `#111216`) and glass tints (clear `#f3faf9`, cool `#e4f1f6`, smoke `#9aa3ab`, amber `#f2c98c`, rose `#f3cdd3`). The backdrop runs from near black at the top through deep navy to a soft halo behind the product (`haloCol` `#3c4a5e`, `#2e3340` in the place block). Blocks take `metal`, `glass`, `glow` and `liquid` props: change the product's materials there, not the stage.

## The medium, and how the kit makes it

- **One stage, one canvas.** `makeShow(canvas, width, height, {product, metal, glass, glow, liquid})` in `kit/shot.js` builds the stage and one product once per frame size and returns `frame(t, {cam, lights, pose, halo, show, pool, glow})`.
- **The renderer.** `kit/stage.js` is a small WebGL2 renderer: a 4× multisampled HDR frame, then in order the cove, the mirror image of everything for the floor, the black lacquer floor (Fresnel reflection that fades with distance), solids, the far walls of the glass and then its near walls, each sampling the frame behind it, then sprites. After that: depth of field (circle of confusion at half size, a 48-tap disc gather), bloom, ACES tone mapping, the grade, grain that changes 12 times a second, and dither.
- **Strip lights, not lamps.** The environment is analytic: up to 12 strips, each a direction, a long axis, a width, a length, a colour and a softness. Metal and glass reflect them as clean lines; rough metal widens them. `rig(camAz, …)` sets them around the camera like a photographer's softboxes: a hard key strip 58° left, a broad soft key, a fill on the right, two rim strips behind, a back strip along the floor, a top strip. `sweep` adds one bright strip that travels across the product; `bars` stand thin strips in the backdrop where the camera sees them (the light wall).
- **Glass.** Thin glass (shells, columns, spheres) passes light straight through and shows both walls; solid glass (the flacon's block) bends strongly, darkens towards its edges and shows a mirrored image where light is trapped inside. Both split light a little into colours at the edges (`disp`) and absorb by tint and thickness. Liquid is a second glass body with `scatter`: it glows from inside where light enters.
- **Metal.** Kinds in `kit/geo.js` (`KIND`): spun (concentric rings that make a turning highlight on caps), brushed (long fine lines), knurled (grip ridges), gauge (an emissive ring drawn to a fraction, with a bright head).
- **The floor.** Black lacquer: the reflection of the product, soft contact shadows from `casters()`, a warm pool under the product and a caustic, a cusp of light thrown through the glass onto the floor opposite the key strip.
- **Pieces.** `kit/products.js` builds the speaker and the flacon from lathed profiles and rounded boxes; every part can fly out of the assembly (`explode`), grow (`grow`) and hide (`visible`). `glassColumn`, `glassSphere` and `plinth` are the glass props of the chart and place blocks.
- **Words over the stage.** `S.project([x, y, z])` gives the pixel of a world point; HTML labels and leader lines stand over it. `fitBetween()` and `pinTop()` move the camera so the product stays clear of the type in 9:16 and 1:1.

## Shapes, line and light

- Shapes are turned or milled: cylinders with chamfers, rounded boxes, discs, rings. Every edge has a small bevel that catches a line of light; nothing is faceted and nothing is sharp without one.
- The stage is dark and the product is drawn by its highlights: there is always a rim line on each side and a reflection on the floor. Never light it flat from the front.
- One warm note per frame: the product's own light or the champagne trim. Everything else is neutral or cool.
- One product per frame, big. In 16:9 it stands off-centre (a lens shift, not a turned camera) with the type in the other third; in 9:16 and 1:1 the type is above and the product below. Close-ups fill the frame and let the depth of field soften the rest.

## People, places and things

- **People** do not appear: no hands, no faces, no silhouettes. The product is the subject.
- **Places** are moods of the stage: a plinth in a room of light with drifting dust, glass spheres and a wall of thin light bars (`place.html`). Never a real room, shop or city.
- **Things** are the two fictional products or new ones built the same way from lathe profiles and rounded boxes in `kit/products.js`. Never a real product's silhouette (no phone, earbuds case, known bottle or speaker), no logo, no brand name, no printed label. A film may name its invented product; the name is type on the stage, not on the object.
- **Figures** are made of the stage's own materials: glass columns that fill with glowing liquid (`chart.html`), a ring of light that draws itself around the product (`number.html`), an exploded view with callouts on fine leader lines (`steps.html`).

## Type

- Manrope (bundled, OFL, variable 200–800): 200 for titles, numbers and the signature's words, 300 for headlines and captions, 500 for the accent word, 400 for subs, details and callouts, 600 in capitals tracked 0.32em for kickers and the note.
- Titles and numbers carry a gloss: a band of light runs through the letters once (`gloss()` in `kit/shot.js`), like the sweep over the product.
- `*word*` turns one word champagne (`--accent`, 500). One accent per text.
- Sizes in vmin (1 vmin = 10.8 px at 1080p): titles 9–11, statements 3.6–7, the number 17–19, signature words 10–13, captions 3.4–6.4, subs and lines 2.4–3.2, callouts 2.2–2.8, values over columns 4.2–4.8, labels and kickers 2.1–2.4, the note 1.9–2.2. Nothing below 1.9.
- Type stands in the dark beside or above the product, never on it, and keeps 6 vmin clear at every edge.

## Motion

- The camera glides: it orbits at most 0.07 rad a second and pushes in by at most 7 % over a scene; it never cuts, shakes or rolls inside a scene. Close-ups focus shallow (`blur` 12–15) on the detail; wide shots stay sharp.
- Light moves more than the product: the sweep crosses once per scene in 2–4.5 s on `inOutCubic` and fades in and out at its ends. A reveal starts in the dark and brings the studio up over about 1.7 s after the sweep has drawn the edges.
- The product turns slowly (0.04–0.06 rad a second). Parts glide into the assembly in 0.85 s; they never fade in. The product's light comes up as it completes.
- Type comes out of blur: words sharpen and rise 0.1 em in 0.8–1.1 s (`outCubic`), staggered 0.06–0.16 s; kickers close their tracking as they appear; numbers count while their ring draws.
- `out` dims the studio and lets the type sink and fade.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The reveal: a sweep draws the product's edges in the dark, the studio comes up, the name comes out of blur beside it with a gloss | `kicker`, `title`, `subtitle`, `product`, `metal`, `glass`, `glow`, `liquid`, `out` |
| `blocks/statement.html` | One sentence beside a close-up gliding past the neck and cap, shallow focus, a sweep over glass and metal | `kicker`, `text`, `product`, `metal`, `glass`, `glow`, `liquid`, `out` |
| `blocks/number.html` | A figure that counts while a ring of light draws itself around the product to its share | `kicker`, `value`, `decimals`, `unit`, `label`, `ring`, `product`, … `out` |
| `blocks/steps.html` | Up to four steps as an exploded view: parts hang apart, one glides home per step, its callout appears on a leader line | `kicker`, `caption`, `s1`–`s4`, `start`, `gap`, `product`, … `out` |
| `blocks/chart.html` | Up to eight values as glass columns that rise and fill, the highlighted one with glowing liquid | `kicker`, `caption`, `unit`, `values`, `labels`, `suffix`, `decimals`, `highlight`, `glow`, `glass`, `out` |
| `blocks/place.html` | A mood or a use: the product on a plinth in a room of light, dust in the air, glass spheres, a wall of light bars | `kicker`, `name`, `detail`, `product`, … `out` |
| `blocks/sweep.html` | Signature: the stage is dark and one pass of light per word crosses the product and lights the word; the product's light comes on at the end | `kicker`, `words`, `line`, `start`, `pass`, `product`, … `out` |
| `blocks/outro.html` | The end card: the product straight on, the name and line above, a small note at the foot | `name`, `line`, `note`, `dim`, `product`, … `out` |

`product` is `speaker` or `flacon`; `metal` takes a finish name or a hex, `glass` a tint name or a hex. `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. `sweep` needs `start + words × pass + 1` seconds. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template.

## Kit

| File | What it holds |
| --- | --- |
| `kit/shot.js` | `makeShow` (stage, product and `frame()`), `orbit`, `rig` (the strip lights, sweep and bars), `gloss`, `fitBetween`, `pinTop`, `dirAt` |
| `kit/products.js` | `FINISH`, `glassTint`, the products (`makeProduct`: `place`, `at`, `bounds`, `casters`), `glassColumn`, `glassSphere`, `plinth` |
| `kit/stage.js` | `Stage`: meshes (solid or glass), strips, floor, casters, sprites, camera, `render(t)`, `project()` |
| `kit/shaders.js` | The GLSL: strip environment, metals and their kinds, two-pass glass, floor with mirror, shadows and caustic, backdrop, depth of field, bloom and grade |
| `kit/geo.js` | `Geo` (smooth geometry with creases, material and kind per vertex): `lathe`, `cyl`, `rbox`, `sphere`, `torus`, `plane`; `KIND` |
| `kit/m.js` | Vectors, matrices, colour to linear, easing helpers |
| `kit/kit.js` | Scene helpers: `fontsReady`, `bySize`, `splitWords`, `fitText`, `count`, `between`, `ease`, `el` (SVG) |
| `kit/theme.css` | Tokens, Manrope, `.world`, `.ui`, `.wordmark`, `.gloss`, `.headline`, `.sub`, `.spec`, `.figure`, `.callout`, `svg.lines` |

A new scene: `const show = bySize(ctx => makeShow(canvas, ctx.width, ctx.height, {...}))`; every frame `const W = show(ctx)`, lay out the type, choose a camera with `orbit()` (in 9:16 and 1:1 pass it through `fitBetween()`), call `W.frame(time, {cam, lights: rig(az, {...}), pose})`, then place labels with `W.S.project()`. Return the words and the product as `{ actors: [...] }`.

## Don't

- No real product, brand, logo, label or product name of a real company; no silhouette that copies one.
- No hands, people or rooms; no props that are not glass, metal or light.
- No bright or coloured backgrounds, no gradients behind the type, no second accent colour.
- No flat front light, no light without a source on the stage, no glow round the type.
- No fades on product parts: they glide, grow or come out of the dark.
- No type on the product, no type in a colour outside the tokens.
- No camera cuts, shakes or rolls inside a scene.

## Pitfalls

- Thin glass went black at grazing angles: total internal reflection belongs to solid glass only. Shells, columns and spheres are `thin` and pass light straight through.
- A bright meniscus line on the perfume and an opaque liquid made the flacon look like plastic. The liquid is a second glass body with absorption and `scatter`, without a meniscus.
- Parts that faded in turned into dark ghosts (glass over nothing). Parts glide into the assembly.
- The speaker's shell had a closed bottom that showed as a white disc through the glass; shells are open at the foot.
- Out-of-focus specks became star shapes in the depth of field. Dust is drawn as discs as large as the lens would blur them, and the gather boosts bright samples only a little.
- The caustic followed the moving sweep and jumped. It follows the strip marked `key`.
- In 9:16 and 1:1 the product stood on the type. Blocks lay out the type first, then fit the camera with `fitBetween()` (or `pinTop()` for close-ups).
- The light bars of the place block crossed the type in 9:16 and 1:1. The block finds the elevation seen just below the type and ends the bars there, or hides them.
- Step labels ran off the frame in 9:16. Labels wrap in the room beside the product, and in 9:16 the product stands left of centre.
- Year labels on the floor sat on the highlighted column's bright reflection and could not be read. Labels ride over their values.
- A gradient clipped to a heading with inline-block words hid the first word. The gloss sits on every word.
- A local variable named `el` hid the kit's SVG helper and broke the steps block.
- Kickers at 1.9 vmin in mid grey were hard to read in 16:9: 2.1 vmin in `--muted`.
- The first still taken after the player opens a project can show frame 0 when the scene builds a heavy stage there: in lab plans, ask for a throwaway early time first.

## Lineage

Inspired by the Glass Product Render style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
