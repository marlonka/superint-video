# halftone-dossier: art direction

A dossier laid out on a desk under a warm lamp and reproduced like a three-ink newspaper print: fine halftone dots for imagery, coarse Ben-Day dots for manila folders, tape and bars, key black with one red and one ochre on cream newsprint, each ink on its own screen angle and slightly off register. Notes type themselves, stamps land, red string connects evidence pins, and a magnifier reveals fine details.

**Adapting to any topic:** This preset defines the *newsprint-halftone investigative dossier medium* (manila folders, index cards, typed slips, rubber stamps, red string, loupe, three-ink dot screens) — not only crime stories or rainy streets. Use it for **any topic framed as an inquiry, breakdown, case study, audit, deep dive, profile or history** (science, tech, business, policy, culture) by drawing topic-specific illustrations, diagrams, charts or scenes inside the halftone press instead of reusing the demo rainy street.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Make the clue survive the screen

Find a readable silhouette between lit shops. Draw `street(S, bounds, { time, seed, rainy: true })` with the same seed across the establishing shot and the enlargement. Use `ring(S, { x, y, rx, ry, progress })` on the print, letting `progress` go from 0 to 1 after the eye has found the clue. Leave a halftone dot of clear space around the evidence. Cut on the closed stroke.

## The frame test

Pause any frame. It must pass for a page of a newspaper that photographed a case file: every tone made of dots you could count under a loupe, photographs in a fine screen and folders, tape and bars in coarse dots, darks that close up into solid and highlights that open into bare paper, the red and the ochre a hair out of register with the black. Every paper lies on the desk or on another paper, turned a degree or two, with a shadow and something that holds it: a clip, a pin, tape, the paper on top. The desk is dark at the edges and lit in a pool. Type is typed, printed or stamped onto paper. A frame that looks like a flat drawing with a dot pattern laid over it fails; so does a card centred on an empty ground.

## Palette

| Token | Value | Screen | Role |
| --- | --- | --- | --- |
| `--paper` | `#efe7d3` | none | Newsprint: the highlights of every photograph, the forms, cards and slips. Never pure white. |
| `--ink-key` | `#1f1c1a` | 45° | Key black: the photographs, the desk, shadows, almost all type. Most of every frame. |
| `--ink-spot` | `#cc3527` | 15° | The one red: stamps, the marker, the string, pins, rubrics, the bar that matters, one lit sign. |
| `--ink-tint` | `#e2a836` | 75° | Ochre: manila folders, tape, kraft card, cork, the warm light of lamps and windows, plain bars. |

A fill is a recipe of densities `[key, spot, tint]` from 0 (paper) to 1 (solid); the inks overprint, so ochre under half black is the desk, ochre at half is manila. `R` names the recipes a dossier is made of (`manila`, `desk`, `deskDark`, `kraft`, `shadow`), `tint()` thins one toward paper and `mixInk()` mixes two. Red is rare: one stamp, one ring, one string, one word per frame at most.

Other sets are in `INK_SETS` in `kit/halftone.js`: `akte` (the default, the tokens above), `marine` (a blue spot), `sepia`, `gruen`. A film uses one set; change the four tokens in `kit/theme.css` and nothing else.

## The medium, and how the kit makes it

A scene draws tone, not dots. `press()` gives it a context, `S.g`, whose fills are recipes or gradients of them (`linear()`, `radial()`); each ink's density goes into one channel of a tone canvas. A WebGL2 shader screens the tone every frame:

- **Two screens.** Whatever is drawn plainly prints in the fine photo screen (5.4 px at 1080p). Whatever is drawn inside `S.benday(() => …)` prints in coarse dots (13 px), for folders, tape, bars and tickets. A shape takes over both the ink and the screen of what lies under it.
- **Dots.** Round dots on the classic angles (key 45°, spot 15°, tint 75°) that grow from points to a checkerboard to solid, with dot gain in the middle tones, ragged edges, rare voids and a faint mottle. Densities from about 0.965 print solid: type, rules and strokes drawn at full density stay crisp.
- **Registration.** The spot and the tint sit up to 1.4 px off the key, seeded per scene. `kicks` jolt them up to 6 px when a stamp hits or a pin goes in; they settle within a third of a second.
- **Newsprint.** The inks multiply on paper with fibre and a faint cloud. Its texture and the dots' raggedness step 12 times a second.
- **Printing in and out.** `reveal` grows the dots in behind a soft front (`revealDir`): highlights first, solids last. `fade` shrinks every dot back into the paper for an exit.
- **The loupe.** `loupe: {x, y, r, power}` magnifies the printed sheet inside a lens: the same dots, many times larger, with a slight swell at the rim. It shows the medium; it never shows a sharper picture.
- **Type is printed too.** Text is HTML over the sheet in an ink colour. `.printed` multiplies it on the paper with an uneven lay (`inkLay()`); `S.typeOn(el, ink, k)` moves it with its ink's registration and prints it in through growing dots while `k` < 1. `typeText()` types it a character at a time, `stamp()` hits it onto the page.

## Shapes, line and light

- One lamp. `desk({lamp})` lights a warm pool and lets the corners go nearly black; papers in the pool are lighter than papers at the edge.
- Papers are sharp-cornered rectangles turned 1–3°: folders with a tab, forms with rules, clippings with a torn foot, cards, slips, report sheets. They cast soft shadows toward the lower right, and a lifted paper casts a bigger, softer one (`lift`).
- Photographs are tonal pictures inside a white border (`print()`), never line drawings: soft ramps for sky and haze, glows for lamps (`glow()`), rim light on edges, wet ground that mirrors the lights. Each has a value plan: a light far plane, dark near things, one brightest spot.
- Lines are things: rules on forms, string, a marker stroke, a ruler's ticks, a pencil, a paper clip's wire. Hand-drawn marks (the ring, the underline, the string) draw themselves on twos.
- Charts are printed matter: bars in coarse dots with a thin key edge, ledger rules dotted, values typed.

## People, places and things

- **People** live in the photographs: night figures in coats and hats, under umbrellas, waiting or walking, rim-lit by the nearest lamp (`figure()`), at the scale of the place they stand in. Coats print nearly solid so they hold against dark ground. They are original people, never a known character or a real person.
- **Places** are night photographs, fully dressed with a near, middle and far plane and something moving: the platform in three-quarter view with its numbered coaches, roof girders and lamps (`platform()`); the station street in the rain with its clock, a hotel sign with a flickering letter, a car and walkers (`street()`); the station clock (`clockPhoto()`); a signal over the tracks (`signalPhoto()`); the harbour with a freighter and a crane swinging its load (`harbourPhoto()`).
- **Things on the desk**: manila folders with typed tabs, printed forms, newspaper clippings with set-in photographs and columns, index cards, report sheets, typed slips, paper clips, pins, tape, red string, rubber stamps, a pencil, a ruler, a ticket stub, a coffee ring, the magnifier.
- Every paper is held or overlapped; nothing floats over the desk.

## Type and labels

- Oswald (bundled, OFL) is the newspaper: titles and headlines in condensed capitals at 700 (`.display`, `.headline`), rubrics and kickers in tracked capitals at 500 (`.label`, 0.16 em), slip numbers in the red.
- Courier Prime (bundled, OFL) is the typewriter: notes, captions, card labels, values (`.typed`). `typeText()` types 16–20 characters a second; every character sits a hair off the line and some print lighter, as from a worn ribbon. `*words*` get a red marker line under them as they are typed.
- Stamps are Oswald capitals in the red inside a double frame (`.stamp`), patchy, turned −7° to −14°. They hit with a kick.
- Sizes: titles up to 14 vmin, headlines 9.5–11 vmin (fitted), a number up to 32 vmin, typed text 2.7–4.4 vmin, kickers 2.4–2.6 vmin, sources 2.1 vmin, stamps 4.8–8.4 vmin. Everything readable at 1080p; the tall format sets typed text larger.
- Type sits on paper: a form, a clipping, a card, a slip, a report sheet. Never straight on the desk or across a picture.
- A clipping's body text is texture, not reading matter: `columns()` draws it as word strokes with ragged ends and paragraph breaks.

## Motion

- Papers are dealt onto the desk (`deal()`): in from an edge on a spring, lifted and turning while they travel, settling with a small overshoot. Several papers arrive 0.3–0.5 s apart, the one that carries the point first.
- Photographs print in: the dots grow behind a front over about 0.9 s (`reveal`). Type prints in with its paper and then types.
- Accents belong to the desk: a stamp hits with a registration kick, a pin goes in with a smaller one (`kick: 3`), a count runs on twos, a red ring or underline draws itself on twos, the string runs from pin to pin.
- Exits: papers are pulled off the desk (`deal({out})`), or every dot shrinks back into the paper (`fade`) over 0.55–0.7 s. No opacity fades, no slides of a whole layout.
- The camera moves on ones and slowly: the place block creeps in 7 % over six seconds, the near lamp post moving more than the street. The magnifier glides between stops on an ease, with a hand's small sway.
- Rain, walkers and the flickering sign act on twos (`twos(time)`, 12 drawings a second); the car and the crane's load move on ones, slowly.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. Paper, dots and the typewriter's jitter are seeded.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the file's cover, a manila folder with a printed form, the subject in big type and a typed line, a night platform clipped to its edge, a stamp | `kicker`, `title`, `note`, `stamp`, `out` |
| `blocks/statement.html` | One key sentence as a newspaper clipping: masthead, headline with the marker under its `*words*`, a photograph with caption, columns; a typed slip on top | `kicker`, `text`, `source`, `caption`, `photo`, `out` |
| `blocks/number.html` | One number counting up big on an index card, ringed in red, a station clock photo beside it | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | A sequence pinned up on a cork board: four photographs one after another, each with a typed slip, red string from pin to pin | `kicker`, `caption`, `step1`–`step4`, `photos`, `out` |
| `blocks/chart.html` | Up to eight values on a report sheet: bars in coarse dots growing in turn, one in red, its value ringed, the sheet stamped | `kicker`, `caption`, `values`, `labels`, `highlight`, `stamp`, `out` |
| `blocks/place.html` | A place, fully dressed: the rainy station street fills the frame, the camera creeps in, a pasted label names it | `kicker`, `name`, `detail`, `out` |
| `blocks/loupe.html` | Signature: a magnifier glides over a platform photograph, shows its dots, passes the coach numbers and stops on the one that has none | `kicker`, `finding`, `find`, `out` |
| `blocks/outro.html` | The file closes: the cover comes back, a slip says what comes next, a stamp closes the case, the dots shrink away | `kicker`, `title`, `line`, `stamp`, `out` |

`photo` takes `clock`, `platform`, `street`, `signal` or `harbour`; `photos` takes four of `clock`, `signal`, `harbour`, `platform`. `out` is the second at which the scene leaves (0 holds to the cut): its papers are pulled away or its dots shrink into the paper. Set it about 0.6 s before the clip ends. Copy a block into `scenes/` and change it freely: its photographs and papers are examples of the medium, not a template to repeat.

## Kit

| File | What it holds |
| --- | --- |
| `kit/halftone.js` | The press: `press()` with `S.begin`, `S.benday`, `S.camera`, `S.print`, `S.typeOn`; inks `INKS`, `ink`, `R`, `tint`, `mixInk`, `INK_SETS`, `themeInks`; motion `twos`, `kickAt`; drawing `fill`, `rect`, `rrect`, `circle`, `ellipse`, `poly`, `line`, `linear`, `radial`, `softShadow`, `rng`, `reach`; type `inkLay`, `dotMask`, `typeText`, `stamp` |
| `kit/motifs.js` | The desk: `frame`, `at`, `desk`, `deal`, `dealt`, `place`, `toFrame`, `boxIn`, `inkBoxIn`, `markedLines`, `columns`, `shadowOf`, `sheet`, `folder`, `label`, `card`, `print`, `clip`, `tape`, `pin`, `string`, `marker`, `ring`, `pencil`, `ruler`, `stain`, `magnifier`. The photographs: `glow`, `wash`, `rain`, `figure`, `lamp`, `car`, `street`, `clockFace`, `clockPhoto`, `signalPhoto`, `harbourPhoto`, `platform` |
| `kit/kit.js` | Scene helpers: `fontsReady`, `once`, `clamp01`, `between`, `ease`, `interpolate`, `splitWords`, `markup`, `fitText`, `count` |
| `kit/theme.css` | Paper and ink tokens, Oswald and Courier Prime, `.sheet`, `.type`, `.on` (a paper's type layer), `.printed`, `.display`, `.headline`, `.label`, `.typed`, `.small`, `.stamp`, `.word`, `.glue` |

A new scene: `inkLay()` once at load; in `once()`, `const S = press(canvas, {width, height, seed})` and `frame(S)` for the format's measures; every frame `const g = S.begin()`, draw the desk and then each paper back to front with `at(S, pos, () => …)` (flat tints inside `S.benday()`), `S.print({time, reveal, fade, kicks})`, then `place()` each paper's `.on` layer and `S.typeOn()` each text. Give every scene its own `seed`.

## Don't

- No colour but the paper and the three inks. No CSS gradients, blurs or shadows over the sheet: shading is tone, and the press screens it.
- No unscreened picture and no dot pattern laid over a flat drawing: every photograph and every tint goes through the press.
- No outlined cartoon figures or clip-art things in the photographs.
- No type straight on the desk or across a picture, no floating labels, no info card centred on an empty ground.
- No readable body text in clippings: it is word strokes.
- No perfect registration, and none so loose that type doubles: 1–2 px, kicks to about 6 px.
- No uniform specks or noise passed off as print texture.
- No real people, newspapers, mastheads, agencies or emblems of real authorities; no real case; no known characters.

## Pitfalls

- A scene that returns a bare array reports no actors: `render()` returns `{ actors: [...] }`.
- `fitText()` once counted an element's padding as a line and set headlines on fewer lines than they had room for. It subtracts the padding now.
- The dots on Ä and Ü ran into the marker under the line above. Headlines with marked words keep a line-height of 1.12, and the marker sits low in the word box.
- Body text drawn as thin bars in the fine screen broke into dotted zigzags and read as redactions. Word strokes are drawn at full density, so they print solid.
- `S.typeOn()` sets the element's own visibility, which overrides a hidden parent: a slip's number showed in the frame's corner before its photograph landed. Pass `k = 0` until the paper is there.
- Photographs without a value plan went muddy, and dark figures vanished into dark ground. Give each picture a light far plane and a brightest spot, coats nearly solid and a rim light.
- A pavement drawn inside the road left a wedge of bare paper. Draw ground planes from edge to edge.
- A big figure in the near foreground read as a ghost. Near things are plain silhouettes against light, like the lamp post against its own halo.
- Cork in coarse dots looked like a leopard print, and shadows in the fine screen over coarse ground made moiré fringes. Grounds under papers print in the fine screen.
- A ring around a number was far too big: an inline box includes the font's ascent and descent. `inkBoxIn()` measures the ink itself.
- A WebGL frame was sometimes captured before the GPU had finished it: the press reads one pixel back after drawing.
- Dots are expensive in JPEG. The preview and reference stills needed softening by 0.75–0.9 px at 1280 px to stay within their size budget.

## Lineage

Inspired by the Halftone Dossier style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
