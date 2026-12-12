# art-deco: art direction

A film told in the lobby of a tower of the machine age. Black lacquer, deep green marble and ivory are the walls; polished gold, satin brass and chrome are laid into them as bevelled bands, inlaid lines, rays, fans, chevrons and stepped frames; lamps glow warm, searchlights sweep a night sky of deep blue. Everything is symmetrical, upright and ambitious: forms step back as they rise, rays fan out from a single point, and every piece of metal is lit, so it flashes when the light reaches it. One lamp rakes across the relief and a band of reflected light travels over the frame through every scene, picking out each bevel and each ray in turn. Titles stand on plaques under an opening fan, numbers count up inside rings of lit bulbs, steps build a ziggurat, a chart becomes a skyline racing upwards, and a lift travels floor by floor. For the 1920s and 1930s and for anything with glamour and ambition: cities and skyscrapers, machines and speed, travel and fashion, records, openings and anniversaries.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Light the architecture

Run one axis through the subject and carry it into the next shot as a lift shaft, a dial hand or the centre rib of a fan. On each `tower`, change `lit` and keep `key` fixed so the same windows hold between frames. `fan` sets a stud in every large rib. Set `jewel: false` for an unadorned fan. Run a narrow reflection along the bevels as the last floor lights up. Inspect the darkest frame too. The gold lettering must hold against the lacquer before the reflection reaches it.

## The frame test

Pause any frame. It must pass for a photograph of a real piece of 1930s interior: metal inlaid in lacquer or marble, lit by a lamp in the room. Every bevel has a lit side and a shadowed side, every polished surface shows the same band of reflected light, raised work throws a short shadow, and the black stays black around it. The frame is built on a centre line and reads in one glance: a title on its plaque, a number in its ring, a skyline. Every frame tells one thing you can name in three words: the title plaque, the record height, four steps up. A frame fails if the gold is a flat yellow or a smooth gradient from a vector program, if lines are drawn as thin outlines with nothing around them, if it looks like a casino, a slot machine or a party invitation, if it uses the cut-paper caper look of `spy-titles` (vermilion, petrol, mustard, drifting paper shapes) instead of lit metal, or if its smallest letters cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--lacquer` | `#0c0b0d` | Black lacquer: the ground of titles, plaques, numbers and the outro |
| `--onyx` | `#1b1a1f` | Panels on lacquer, the bodies of towers, the inside of plaques |
| `--emerald` | `#0e3a2d` | Deep green marble, the alternate blades of a fan, far towers |
| `--jade` | `#2b7a5c` | Light in the marble, a second green |
| `--night` | `#0b1626` | The night sky of charts and places |
| `--ivory` | `#eee4cc` | Running text, the face of a dial, list words |
| `--cinnabar` | `#9e2a1d` | The one red: unit plaques, numeral discs; never large |
| `--ink` | `#1b1712` | Numerals on ivory, needles |
| `--gold` | `#e2b04a` | Polished gold: frames, rays, titles, the highlighted thing |
| `--brass` | `#c79a52` | Satin brass: doors, columns, rails, quieter trim |
| `--chrome` | `#d7dde5` | Chrome: the marked word in titles, the moon, airships, second rings |
| `--copper` | `#c9784a` | A warm third metal for a contrast in a chart or a set of emblems |
| `--lamp` | `#ffd99a` | Lamplight: bulbs, windows, the lit cabin |
| `--sky` | `#a9c8ff` | Searchlights and moonlight |

A frame has one ground (lacquer, marble or night) and at most two metals, gold with chrome or gold with brass. Cinnabar is a spot, a disc or a strip, never a field. Metal tokens are tints only: how a metal looks comes from the light. Tints exist only as `mix()` of two tokens.

## The medium, and how the kit makes it

- **The hall.** One WebGL2 canvas per scene (`hall()` in `kit/deco.js`), drawn in world units with y down and the origin at the centre of the frame; the camera `{x, y, z}` puts a world point at the frame's centre at `z` times the format's scale. `H.fw` and `H.fh` are the frame's size in world units (1920 × 1080, 1080 × 1920 or 1080 × 1080), `H.F` tells the format (`wide`, `tall`, `square`); each format gets its own composition, not a crop.
- **Three layers, one light.** A scene paints colour into `H.A` (lacquer, marble and ivory as they look in plain light; for metal, its tint), material into `H.M` (red is metal, green is height, blue is finish: polished, satin or matt), and light given off into `H.E` (bulbs, windows, beams). `H.end()` lights them: the height is softened and turned into normals, every surface takes the lamp, raised work throws a short shadow, metal mirrors a dim room with a band of light in it, lacquer and marble show the same band faintly in their clear coat, and the brightest light blooms.
- **The light and the sweep.** `H.begin(camera, light)` takes one lamp `{x, y, h, I, rgb, falloff, amb}` in world units; put it above and to one side of the subject. `H.end(time, {sweep})` moves the band of reflected light across the frame: a value from about −1.3 to 1.3 that the scene drives with time, usually one slow pass every four to five seconds. Move the light, not the metal: a ray flashes when the band crosses it.
- **Metal.** `H.metal(path, {tint, finish, raise, bevel})` lays a piece of metal with a bevelled edge (`bevel` in world units; 3–8 for trim, 14–26 for big forms); `H.line()` lays a metal rod or inlaid line, `H.groove()` cuts an engraved line into metal or lacquer. `H.write(T, {metal, emMetal})` writes set text as raised metal letters, the marked word in a second metal.
- **Grounds.** `H.ground(colour)` for lacquer, `H.marble(path, {base, vein})` for veined marble, `H.fill(path, colour, {gloss, height})` for painted and lacquered areas. `H.glow(path, colour, alpha, blur)` and `H.beam()` add light; they are the only things that shine by themselves.
- **Built once.** Geometry and text layouts are built once with `cached()` or `once()` and drawn every frame; nothing is carried from frame to frame, so a frame rendered alone is the same as one rendered in order.
- **Words.** The letters are drawn into the layers, so every text prop also stands in HTML at the same place in transparent ink (`proxy()`), for Studio to find.

## Shapes, line and light

- Everything is symmetrical about a vertical axis unless a layout puts two things side by side; then each of them is symmetrical.
- Corners step: frames and plaques have stepped corners (`steppedRect()`, `frame()`, `plaque()`), towers step back as they rise (`tower()`), lists build a ziggurat. Curves are arcs from one centre: fans, rings, dials, the moon.
- Rays come from one point and alternate long and short (`sunburst()`); fans alternate metal with emerald (`fan()`); chevrons stack in threes or fives (`chevrons()`); columns are fluted (`column()`).
- Metal is always raised or inlaid, never printed: a band has a bevel, a line sits in a groove or stands as a rod, a letter is raised. Thin hairlines without relief belong to `spy-titles` and flat vector work, not here.
- Black is the ground and stays black: no texture on lacquer except the clear coat, no haze over it. Marble gets veins, never noise.
- Keep 5 % clear at every edge; plaques and frames keep at least 60 units from the frame.

## People, places and things

- **People** are rare. When a film needs one, draw a stylised figure as an inlaid relief, the way figures stand over lobby doors: long and upright, in profile, simple planes of metal or lacquer, no face detail. The kit has no figures; draw them with `poly()` and `H.metal()`.
- **Places** are travel posters (`place.html`): a city of towers at night with setbacks, piers, lit windows and metal crowns, a chrome moon with rays, searchlights crossing the sky, an airship drifting over, lights trembling in the water at its foot.
- **Buildings** are `tower()`: a body in onyx with lit windows, setbacks, piers, a fan or stepped crown and a spire. A row of them is a skyline; one in gold among chrome stands out.
- **Things** are emblems in metal (`emblem()`): sun, star, bolt, gear, globe, key, tower, ship, plane, train, book, crown. They sit on discs, in tiers or beside words.
- **Machines** of the age carry the story: the lift and its floor dial (`dial()`), bulbs round a sign (`studs()`), searchlights, airships, trains.

## Type

- Superint Marquee (bundled, OFL, 400; Limelight by Sorkin Type, renamed because its licence reserves that name for the unmodified font), a high-contrast display face with deco serifs: titles, captions, numbers, numerals, the name of a place, the floor in a lift. Set it in words, never in long sentences.
- Superint Deco Sans (bundled variable font, OFL; Josefin Sans by Santiago Orozco, renamed for the same reason; the kit uses 300, 400, 600 and 700), a geometric sans of the period: statements, labels, list words, kickers and sources.
- Each kind of text has its own treatment:
  - **Title**: Superint Marquee in raised gold on a plaque, the marked word in chrome; a kicker in Deco Sans capitals at 600 with wide tracking between two rules.
  - **Statement**: Deco Sans at 400 in ivory on an onyx plaque, written in word by word, the marked word in raised gold; the source in small tracked capitals.
  - **Number**: Superint Marquee in raised gold, counting up; the unit in tracked capitals on a cinnabar plaque.
  - **Labels and lists**: Deco Sans at 600 in ivory; the current item in gold.
- `*word*` marks one word: chrome in titles, captions and names (which are gold), gold everywhere else.
- Sizes in world units (about pixels at 1080p): titles 100–130, the number 150–190, statements 74–88, captions 76–84, list and step words 34–56, kickers, sources and units 30–36. Nothing below 26.
- Never set text straight on marble or the sky with no plaque behind it, unless it is a title or a name in raised metal.

## Motion

- The light moves smoothly: the band of reflection crosses the frame about once every four to five seconds, so every frame has a flash somewhere.
- Things are built, not faded in: a fan unfolds blade by blade, rays grow from their centre, tiers are set from the foot up, towers rise from the plinth, bulbs light one by one round a ring, doors slide apart.
- Counting and building move in steps like a mechanism: numbers and towers at 12 steps a second (`stepped(time, 12)`), with smooth easing inside each step allowed only for doors and needles.
- The camera pushes in slowly (at most 4 % over a scene) and may drift a little; it never shakes, turns or cuts within a scene.
- `out` dims the lamps and fades to black; in the outro the sunburst retracts, the fan folds and the light goes down.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no state between frames. Textures and variations are seeded.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: a sunburst rising from below the frame on black lacquer, a fan opening over a stepped plaque, the title in raised gold with the marked word in chrome, the kicker between two rules; fluted columns and chevrons at the sides in 16:9 | `title`, `kicker`, `out` |
| `blocks/statement.html` | One sentence on an onyx plaque in a marble wall, written in word by word, the marked word in gold, a fan above the plaque, the source below a rule; the plaque fits the words | `text`, `source`, `out` |
| `blocks/number.html` | One number counting up in raised gold inside a gold and chrome medallion whose bulbs light as it counts; the unit on a cinnabar plaque, its meaning below | `value`, `decimals`, `unit`, `label`, `out` |
| `blocks/steps.html` | Four steps as a ziggurat built from the foot up: each tier with a numeral in a cinnabar disc, its words and its emblem, the unbuilt tiers waiting as outlines, a sunburst crowning the top | `caption`, `step1`–`step4`, `sign1`–`sign4`, `stepSeconds`, `out` |
| `blocks/chart.html` | A chart as a skyline: one tower per value rising from a brass plinth under searchlights, the highlighted one in gold with a spire, figures over the spires and labels under the plinth | `caption`, `unit`, `values`, `labels`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A place as a travel poster: a city of towers at night under a chrome moon with rays, searchlights, an airship drifting over, lights trembling in the water; the name in raised gold across the sky, a detail line on a plaque | `name`, `detail`, `out` |
| `blocks/lift.html` | Signature: a brass lift in a green marble wall. Its dial swings to each floor in turn, the engraved doors slide open on a lit cabin with the floor's name in gold, and close again; the directory beside it lists every floor, the current one in gold. For any sequence that climbs: stages, levels, years | `caption`, `floors`, `stepSeconds`, `out` |
| `blocks/outro.html` | The close: the closing words on the plaque under the fan, the sub line between rules; at the exit the sunburst retracts, the fan folds and the light goes down | `line`, `sub`, `out` |

`sign1`–`sign4` take emblem names (`gear`, `tower`, `bolt` …). `floors` is a comma-separated list from the ground up, at most six. `out` is the second at which the scene leaves (0 holds to the cut): set it about 0.6 s before the clip ends. Copy a block into `scenes/` and change it freely: its compositions are examples, not a template. A new composition starts with the axis: what stands on the centre line, what frames it, and where the light sweeps, before any code.

## Kit

| File | What it holds |
| --- | --- |
| `kit/deco.js` | The medium: `hall` (layers, camera, `begin`, `fill`, `ground`, `marble`, `metal`, `line`, `groove`, `glow`, `beam`, `write`, `clip`, `group`, `end`), `DECO`, `METAL`, `LIGHT`, `mix`, `rgba`, `vary`, `smooth`, `poly`, `circle`, `ellipse`, `rectPath`, `ring`, `place`, `E`, `ramp`, `leave`, `stepped`, `hash`; text `setText`, `drawText`, `words`, `proxy` |
| `kit/motifs.js` | The ornament: `steppedRect`, `steppedBand`, `chevronPath`, `fanPath`, `frame`, `plaque`, `rule`, `diamond`, `sunburst`, `fan`, `chevrons`, `column`, `studs`, `tower`, `emblem` and `EMBLEMS`, `dial`, `cached` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `markup`, `count`, `ease`, `interpolate` |
| `kit/theme.css` | The grounds, metals and lights as tokens, Superint Marquee and Superint Deco Sans, `.deco`, the transparent word proxies `.words` |

A new scene: in `once()`, `const H = hall(canvas, {width, height, seed})` and pick the layout for `H.F`. Every frame: `H.begin(camera, light)`; lay the ground; build geometry and text layouts with `cached()`; draw back to front: ground, rays and fans, frames and plaques, then `H.write()` the words; call `H.end(time, {sweep, ...})` once. Mirror each text prop with `proxy()` and return the main pieces as `{ actors: [...] }`.

## Don't

- No flat yellow for gold and no gradient fills that imitate metal: metal is laid with `H.metal()` and the light makes it shine.
- No glitter, sparkles, confetti, champagne glasses, playing cards or casino lights; no feathers and flapper clichés unless the brief asks for them.
- No cut-paper shapes, drifting paper, vermilion, petrol or mustard: that is `spy-titles`.
- No copy of a real building, poster, logo, brand, hotel or film title; no third-party characters.
- No text straight on marble or sky in Deco Sans; no letters below 26 units.
- No camera shake or turn; nothing that wobbles: the age of the machine moves like a machine.

## Pitfalls

- The lacquer's clear coat turned the whole background grey and threw a glare where the lamp was. The coat shows only the travelling band, faintly, and has no point highlight.
- A plaque was cut to the longest text a block allows and looked empty with a short sentence. Plaques are sized from the set text.
- The counted number jumped sideways as digits were added. Set it again every frame, centred.
- The title plaque was empty at the first frame. Titles are there from frame one; only the fan and the rays build.
- In 9:16 the name of the place ran into the moon. The moon sits below the name, and the airship keeps clear of the name's last line.
- In 1:1 the lift's portal ran off the bottom of the frame. In 16:9 and 1:1 the lift stands on a polished floor with a brass skirting; in 9:16 the directory sits under it.
- The steps' words shrank tier by tier as the tiers narrowed. All four labels share the size the narrowest tier allows.

## Lineage

Inspired by the Art Deco style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/deco.js` adapt its MIT code by way of this project's `stained-glass` kit.
