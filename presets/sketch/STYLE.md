# sketch: art direction

An explainer drawn in a warm cold-pressed sketchbook with graphite construction lines, a waterproof fountain pen and loose, granulating watercolour washes. Every page grows in front of the viewer — pencil guides first, then nib-weight ink, then transparent washes that sit slightly off the lines and dry with a darker rim — and ends with the page turning.

**Adapting to any topic:** This preset defines the *sketchbook medium* (paper, graphite, fountain pen, Beer–Lambert pigment washes, handwritten Bad Script, turning pages) — never a fixed topic. Draw the real objects, mechanisms, diagrams, processes, organisms, data or scenes your topic is about using `kit/draw.js`, `kit/pen.js` and `kit/paper.js`. The architectural/perspective helpers in `kit/city.js` and `kit/things.js` are optional tools for when a film actually depicts a street, building or location; never force a city corner or doorway into an unrelated topic.

Use the visual choices in `brief.md` where specified. Follow the workflow skill for pacing and cuts (`superint-explainer` by default).

## The frame test

Pause any frame. It must pass for a real page photographed flat from a cold-pressed cream sketchbook: faint graphite guides that overshoot corners, brown-black fountain-pen lines whose width varies with nib angle and corner pressure, transparent watercolour washes that granulate in the paper's tooth, miss their outlines by a hair and stop in a ragged vignette before the page edge, and handwritten notes placed cleanly in bare paper margins. A frame fails if lines look ruled or sterile like flat vector art, if washes fill their outlines tightly or cover the entire page edge-to-edge, if gradients, glows or drop shadows appear, or if text collides with busy ink work.

## Palette

Tokens in `kit/theme.css` (for HTML), pigments in `PIG` (`kit/paper.js`). The kit mixes pigments by absorbance, the way a palette does, so a mix of ultramarine and sienna gives the warm grey of a shadow, not a muddy average of two hex colours.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#f2e9d6` | The sketchbook page: warm, cold-pressed, with a tooth lit from the upper left |
| `--ink` | `#3a3129` | The fountain pen (waterproof brown-black) and every word |
| `--graphite` | `#8d8a84` | Pencil guides, construction axes, measuring ticks, margin notes |
| `--cerulean`, `--ultramarine` | `#5a9cc2`, `#5062ad` | Cool washes, diagrams, water, sky, depth; ultramarine granulates |
| `--shade` | `#6f6a8f` | The shadow mix (`SHADE`: ultramarine, sienna, a little violet): cast shadows, shaded faces |
| `--ochre`, `--sienna` | `#d6a24e`, `#b4633c` | Warm primary fills, paper cards, earth tones, wood, terracotta |
| `--vermilion` | `#d9502f` | The accent: underlined key words, active routes, highlighted bar or focal part |
| `--sap`, `--viridian` | `#6f9a40`, `#2f8a76` | Secondary organic / technical accents, foliage, secondary data series |

- **Few pigments, many mixes.** Seventeen pigments in `PIG`, each with its absorbance and how much it granulates; subtle greys and shadows are mixes (`mix(['ultramarine', 0.52], ['sienna', 0.4], ['violet', 0.08])`).
- **One accent.** Vermilion marks the word that matters, the highlighted bar or step, or the active callout.
- **Colour is a vignette.** Washes stop in a ragged edge before the page's border (`vignette()`); the pen drawing can run on past them.

## The medium, and how the kit makes it

- **Five layers, one paper pass** (`kit/paper.js`): every mark is drawn as absorbance into one of five canvases (`dry` and `wet` washes, the granulating share `gran`, the pen's `ink`, the pencil's `lead`) and one WebGL2 pass lays them on the paper: light passes through the pigment (Beer–Lambert), wet paint is blurred and dries with a darker rim, granulating pigment sinks into the valleys of the tooth, the waterproof ink stays crisp and skips a little on the tooth's peaks, graphite only catches the peaks. The sheet also draws the gutter of a spread and the page turn (`end(time, {gutter, turn})`).
- **Washes** (`wash()` and `lay()`): each wash is painted once into a cached sprite (mottled, with pigments dropped in while wet, dry-brush specks, reserved whites, a dried rim and a bead along its lower edge), then laid over time from a side or a point, wet first and drying after. `bloom()` makes a back-run.
- **The pen** (`kit/pen.js`): strokes are ribbons with a nib angle, a bead where the pen rests and a flick where it lifts; each is drawn up to the length the time allows, so drawings grow stroke by stroke (`plan()` gives the strokes their time, `pen()` draws them).
- **General sketch builders** (`kit/draw.js`): `sketchPoly()`, `sketchRect()`, `sketchEllipse()`, `sketchBar()`, `sketchCurve()`, `sketchSplash()` and `sketchCallout()` build any 2D subject, diagram, object, comparison or flow in the exact same `compose()` pipeline.
- **Optional perspective & places** (`kit/city.js`, `kit/things.js`): when a scene depicts an interior, street, landscape or architectural perspective, `view({yaw, eye})` projects 3D metres onto the page and `compose()` orders pencil → pen → washes with occlusion.

## Shapes, line and light

- The pen line overshoots corners, bows slightly on long edges and leaves edges breathing; hatching in shadows follows one direction per area. No ruled line, no uniform vector stroke.
- Light comes from the upper left (`SUN`). Shaded sides get a `SHADE` glaze or directional pen hatching; bare cream paper is the brightest highlight.
- Washes are transparent and loose: they miss their outline by a little, overlap where they meet, and leave paper as the light. No digital gradient, no opaque white, no blur other than wet paint.
- Detail concentrates on the subject; supporting context stays lighter (graphite guides or sparse ink).

## Type

Bad Script (OFL, shipped in `kit/fonts/`, latin and latin-ext): a quick, slanted, upright hand that reads like notes written with the same fountain pen. Everything is written with it, in `--ink`, as if by the pen (left to right, behind a slanting nib front).

| Role | Size (vmin) | Notes |
| --- | --- | --- |
| Title | 10 to 14, fitted | Bolded a little (a 3.5 % stroke), two or three lines |
| Heading / place / last line | 9 to 11 | Bolded 3 % |
| Statement | 7.4 to 8.6, fitted | Up to five lines |
| Number | 25 to 30 | Counting up, the unit at a third of its size beside it |
| Caption, step, label | 4 to 7.4 | |
| Kicker, note, source | 2.9 to 4.6 | A note may be written in pencil (`write(…, {lead: true})`) |

- A word between asterisks in a prop (`*Kern*`) gets a stroke of vermilion under it, laid once the pen has written past it.
- Numbers follow the film's locale (German by default: "1.200"), real umlauts and ß.
- Words never sit on top of a busy drawing: clear the area with `knock()` if needed, or leave clean paper margins for copy.
- Every text prop also stands in transparent HTML over its written words (`proxy()`), so Studio can find and retype it.

## Motion

- **Drawing order**: graphite guides, then fountain pen (main subject first, then supporting details), then washes; each wash goes on wet and dries over a second, its rim appearing as it dries. The title is the exception: frame 0 shows the spread already sketched with washes finishing their dry.
- **Writing** runs at the speed of a hand (about 0.045 s a letter), with the vermilion underline after the word.
- **Life**: numbers count up, dashed trails lay dash by dash, callouts draw in on the beat, subtle elements animate gently — the page itself stays still on the desk until it turns.
- **Exits** (`out` on every block): the page turns, curling from the right edge (0.9 s). The outro turns its page by default.
- Every value comes from `time`; washes and strokes are cached by frame size only, never by time.

## Blocks

Copy a block into `scenes/` under a meaningful name, then adapt its props and drawings to your topic. Every block works at 16:9, 9:16 and 1:1, takes `out` (the second the page turns, 0 to hold to the cut) and reports its main elements as actors.

| Block | Use for | Key props |
| --- | --- | --- |
| `scenes/title.html` | Opening sketchbook spread with loose watercolour washes, construction guides, fountain pen, paint swatches and title; frame 0 is already drawn | `kicker`, `title`, `note` |
| `blocks/statement.html` | Key statement written beside a hand-sketched study panel (replace the default framed sketch with a subject from your topic) | `kicker`, `text`, `source` |
| `blocks/number.html` | Big animated figure over a watercolour splash with unit, explanation and source (`footer`: `'swatches'` default or `'rooftops'`) | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `footer` |
| `blocks/steps.html` | 2 to 6 steps as ringed watercolour stations connected by dashed vermilion ink trails and a numbered list | `caption`, `steps` (2 to 6, `;` or new lines), `stepSeconds` |
| `blocks/chart.html` | Comparison chart as hand-sketched watercolour bars (`style`: `'bars'` default, or `'buildings'` for skyline heights) against a pencil scale; one highlighted in vermilion | `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `style` |
| `blocks/place.html` | Optional location / harbour sketch in perspective when a film features a place | `kicker`, `name`, `detail` |
| `blocks/onsite.html` | Optional perspective construction study (horizon, vanishing points, pencil rays → pen → wash) | `kicker`, `place`, `note` |
| `blocks/outro.html` | Closing spread with open paint tin, fountain pen, water brush, coffee ring, swatches, closing line and page turn | `line`, `sign`, `out` (default 5.4) |

## Kit

| File | What it holds |
| --- | --- |
| `kit/paper.js` | The medium: `sheet()` (the five layers and the paper pass, `begin`, `end` with gutter and page turn, `camera`, `box`), `PIG`, `mix`, `absorb`, washes (`wash`, `lay`, `bloom`, `lift`, `knock`, `vignette`, `margin`), shapes (`blot`, `rough`, `fillPts`, `strokePts`), the hand (`write`, `fit`, `wrap`, `measure`, `runs`, `plain`, `proxy`), `prog`, `ease`, seeded `R`, `fbm1` |
| `kit/pen.js` | The fountain pen: `stroke` (a ribbon with nib, bead and flick), `plan`, `reach`, `pen`, and line helpers `closed`, `ellipse`, `hatch`, `zigzag`, `scribble`, `loops`, `arrow`, `hand` |
| `kit/draw.js` | General-purpose sketchbook helpers: `sketchPoly`, `sketchRect`, `sketchEllipse`, `sketchBar`, `sketchCurve`, `sketchSplash`, `sketchCallout` |
| `kit/city.js` | Optional 3D perspective projection (`view`, `compose`, `build`, `SUN`, `SHADE`, `swatches`) and street/outdoor elements (`building`, `ground`, `sky`, `tree`, `person`, `walker`, `birds`) |
| `kit/things.js` | Sketchbook tools (`fountainPen`, `paintbox`, `waterbrush`, `guides`) and optional architectural/map studies (`doorway`, `elevation`, `streetMap`, `roofline`, `quayHouses`, `harbour`, `boat`, `clockTower`, `fountain`) |
| `kit/kit.js` | `fontsReady` for Bad Script, `bySize`, `count`, `glide`, `splitWords` |
| `kit/theme.css` | Tokens, the font, the sheet and the transparent word layer (`.words`) |

## Don't

- Ruled, sterile, uniform vector lines; outlines that close mechanically; washes that stay rigidly inside lines or fill the entire frame to every edge.
- Digital gradients, neon glows, CSS drop shadows, opaque white paint, or a panning camera over the flat page.
- Forcing urban buildings, doorways or harbours into scenes whose topic has nothing to do with architecture.
- Real trademarks, real people's faces, or copied sketchbook pages from real artists.
- Words in any face except the hand, words colliding with dense ink lines, or multiple competing accent colours.

## Pitfalls

- **Points behind the eye (when using `view()`).** A 3D point near or behind the camera projects off-scale and stalls wash rasterisation; keep 3D ground/water polygons at least 2 m in front of the eye.
- **Overlaps without occlusion.** Give foreground shapes a silhouette (`sil`) so nearer elements knock out ink and lift washes behind them.
- **Underline crossing letters.** The vermilion accent stroke goes cleanly under the baseline, never through descenders.
- **Unknown pigment names.** Use keys from `PIG` or `mix(...)` so colours never fall back silently to indigo.
- **Vignette cutting the subject.** Size `vignette()` generously around the whole subject box so the ragged edge frames rather than slices it.

## Lineage

Medium engine adapted from the Pen & Wash sketchbook lineage of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); expanded with general-purpose drawing primitives and blocks for any topic.
