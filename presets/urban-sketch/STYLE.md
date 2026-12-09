# urban-sketch: art direction

An explainer drawn on the spot in a sketchbook. Every picture is a real place seen from where the sketcher stands, in true perspective: a pencil finds the eye level and the vanishing points first, a fountain pen draws the buildings, the people and the street over those guides with a quick line that overshoots its corners, and loose watercolour washes go on last, a little off the lines, granulating in the shadows and stopping short of the edge of the page, where the pen drawing runs on into bare paper. Notes are written by hand beside the drawing: the name of the place, the time and the weather, a few colours tried out on the edge, a word underlined with a stroke of the brush. For cities and travel, architecture and history, everyday life and any story told from a place.

It is not `watercolor`, which paints whole landscapes without a pen line, from the back to the front, wet into wet; here the pen comes first and carries the drawing, and the colour is a quick afterthought that never fills the page. It is not `ink-wash` (one brush, sumi on thin paper, mountains and pines, empty space as mist) nor `whiteboard` (a teacher's markers on a glossy board, diagrams and working). It is not `tablet-sketch` either, where flat digital fills drop into a pressure-brush outline on a canvas that turns: here every mark is a physical medium on toothy paper (graphite on the tooth, waterproof ink, pigment that pools, blooms and dries with a rim), and the subject is always a place in perspective rather than an illustration.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a page of a real urban sketchbook: a scene in correct perspective (verticals vertical, every horizontal edge running to its vanishing point on the eye level, people's heads on the horizon), drawn in a dark brown-black pen line that is quick and confident, overshoots its corners and is not ruled; pencil guides still visible under it; washes that are transparent, sit slightly off the line, have dried edges and granulate in the blues and earths; colour that fades out toward the edges of the page while the pen drawing goes on; paper that is warm and toothy; words in one hand, written with the same pen. A frame fails if a line is ruler-straight and even, if a wash fills its outline exactly like a colouring book, if colour reaches every corner of the page, if anything has a gradient, a glow or a digital shadow, if perspective is wrong or absent where a place is shown, or if words are set in a typeface other than the hand.

## Palette

Tokens in `kit/theme.css` (for HTML), pigments in `PIG` (`kit/paper.js`). The kit mixes pigments by absorbance, the way a palette does, so a mix of ultramarine and sienna gives the warm grey of a shadow, not a muddy average of two hex colours.

| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#f2e9d6` | The sketchbook page: warm, cold-pressed, with a tooth lit from the upper left |
| `--ink` | `#3a3129` | The fountain pen (waterproof brown-black) and every word |
| `--graphite` | `#8d8a84` | Pencil guides, the eye level, construction rays, a pencil note |
| `--cerulean`, `--ultramarine` | `#5a9cc2`, `#5062ad` | Sky, water, windows' depth; ultramarine granulates |
| `--shade` | `#6f6a8f` | The shadow mix (`SHADE`: ultramarine, sienna, a little violet): cast shadows, shadow sides, under eaves |
| `--ochre`, `--sienna` | `#d6a24e`, `#b4633c` | Walls, stone, terracotta roofs, paving |
| `--vermilion` | `#d9502f` | The accent: underlined words, the walk on a map, the highlighted building, an awning |
| `--sap`, `--viridian` | `#6f9a40`, `#2f8a76` | Trees, parks, shutters, doors, copper roofs |

- **Few pigments, many mixes.** Seventeen pigments in `PIG`, each with its absorbance and how much it granulates; harbour walls, slate and shadows are mixes (`mix([['ultramarine', 0.52], ['sienna', 0.4], ['violet', 0.08]])`).
- **One accent.** Vermilion marks the word that matters, the route and the one building to look at. Awnings and boats may be red too, but never next to an accent.
- **Colour is a vignette.** Washes stop in a ragged edge before the page's border (`vignette()`); the pen drawing runs on past them.

## The medium, and how the kit makes it

- **Five layers, one paper pass** (`kit/paper.js`): every mark is drawn as absorbance into one of five canvases (`dry` and `wet` washes, the granulating share `gran`, the pen's `ink`, the pencil's `lead`) and one WebGL2 pass lays them on the paper: light passes through the pigment (Beer–Lambert), wet paint is blurred and dries with a darker rim, granulating pigment sinks into the valleys of the tooth, the waterproof ink stays crisp and skips a little on the tooth's peaks, graphite only catches the peaks. The sheet also draws the gutter of a spread and the page turn (`end(time, {gutter, turn})`).
- **Washes** (`wash()` and `lay()`): each wash is painted once into a cached sprite (mottled, with pigments dropped in while wet, dry-brush specks, reserved whites, a dried rim and a bead along its lower edge), then laid over time from a side or a point, wet first and drying after. `bloom()` makes a back-run.
- **The pen** (`kit/pen.js`): strokes are ribbons with a nib angle, a bead where the pen rests and a flick where it lifts; each is drawn up to the length the time allows, so drawings grow stroke by stroke (`plan()` gives the strokes their time, `pen()` draws them).
- **Perspective** (`kit/city.js`): `view({yaw, eye})` is a camera in metres (x right, y up, z away), eye at 1.6 m; `V.frame(k, x, y)` sets the lens directly, `V.fit(points, rect)` fits a subject. The horizon is the eye level; `V.vp()` gives a vanishing point.
- **Things** (`build()` and `compose()`): a thing returns its pen strokes, pencil guides, fills and a silhouette; `compose()` times the pencil, then the pen (subject first), then the washes, knocks the ink of farther things out behind nearer silhouettes and lifts their washes, and offsets each wash a little from its line.

## Shapes, line and light

- The pen line overshoots corners, bows a little on long edges and leaves the foot of a wall loose; hatching under eaves and in shadow follows one direction per area. No ruled line, no line of even weight.
- Light comes from the upper left (`SUN`). Faces away from it get a shadow glaze, things throw cast shadows on the ground in `SHADE`, windows are dark with a glint of paper.
- Washes are transparent and loose: they miss their outline by a little, overlap where they meet, leave paper as the light (clouds, glints, the sun on a wall). No gradient, no opaque white, no blur that is not wet paint.
- Detail is where the eye goes: the subject has shutters, balconies, an awning, a clock; things farther away get less (`detail`), the far skyline is a pencil outline and one pale wash.

## People, places and things

- **People** (`person`, `walker`): gesture figures in a few pen strokes with a dab of colour for the coat, standing, sitting or walking (redrawn twelve times a second, like a quick sketch), with a bag or an umbrella. Their heads sit on the eye level wherever they stand. Never a portrait, never a real person.
- **Places**: invented and generic, never a real city's landmark. `building()` (gable, ridge, flat, mansard; shops with awnings, shutters, balconies), `clockTower()`, `fountain()`, `cafe()`, `lamp()`, `tree()`, `wires()`, `skyline()`, `ground()` with cast shadows and paving, `sky()`; the harbour (`quayHouses()`, `harbour()` with reflections, `boat()`), the roofscape (`roofline()`), the sketch map (`streetMap()`), front views for charts (`elevation()`), a doorway study (`doorway()`).
- **The sketcher's things** (outro): the paint tin open on the page, the fountain pen, the water brush, a coffee ring; the colours tried out (`swatches()`).
- Signs carry a scribble, not a name; no brand, logo, trademark or real map.

## Type

Bad Script (OFL, shipped in `kit/fonts/`, latin and latin-ext): a quick, slanted, upright hand that reads like notes written with the same fountain pen. Everything is written with it, in `--ink`, as if by the pen (left to right, behind a slanting nib front).

| Role | Size (vmin) | Notes |
| --- | --- | --- |
| Title | 10 to 14, fitted | Bolded a little (a 3.5 % stroke), two or three lines |
| Name of a place, last line | 9 to 11 | Bolded 3 % |
| Statement | 7.4 to 8.6, fitted | Up to five lines |
| Number | 25 to 30 | Counting up, the unit at a third of its size beside it |
| Caption, step, label | 4 to 7.4 | |
| Kicker, note, source | 2.9 to 4.6 | A note may be written in pencil (`write(…, {lead: true})`) |

- A word between asterisks in a prop (`*Fuß*`) gets a stroke of vermilion under it, laid once the pen has written past it.
- Numbers in the film's locale (German by default: "1.200"), real umlauts and ß.
- Words never sit on top of a busy drawing: the title knocks the pen lines out of its area, labels go where the drawing leaves paper, and a label narrows itself to keep clear of a spire.
- Every text prop also stands in transparent HTML over its written words (`proxy()`), so Studio can find and retype it.

## Motion

- **Drawing order**: pencil (eye level, vanishing points, the boxes), then the pen (the subject first, then the rest), then the washes from the back; each wash goes on wet and dries over a second, its rim appearing as it dries. The title is the exception: its frame 0 is the finished page, its last washes still drying.
- **Writing** runs at the speed of a hand (about 0.045 s a letter), with the underline after the word.
- **Life**: people walk, gulls drift, numbers count, the walk on a map is laid dash by dash and each stop rings in when it is reached. The drawing itself never moves, and the camera never pans: this is a page.
- **Exits** (`out` on every block): the page turns, curling from the right edge (0.9 s). The outro turns its page by default.
- Every value comes from `time`; washes and strokes are cached by frame size only, never by time.

## Blocks

Copy a block into `scenes/` under a meaningful name, then change its props or its code. Every block works at 16:9, 9:16 and 1:1, takes `out` (the second the page turns, 0 to hold to the cut) and reports its main things as actors.

| Block | Use for | Key props |
| --- | --- | --- |
| `scenes/title.html` | Title over a street corner drawn across a spread: the corner house with its café, the street running away, people walking; frame 0 is the full picture | `kicker`, `title`, `note` |
| `blocks/statement.html` | One sentence written beside a study of a doorway: pencil axis and arch, the pen drawing door, stones and steps, washes last | `kicker`, `text`, `source` |
| `blocks/number.html` | A number written big over a splash of colour, counting up, what it means beside it, the roofs of the town along the foot of the page | `value`, `decimals`, `unit`, `kicker`, `label`, `source` |
| `blocks/steps.html` | Steps as a walk on a sketch map: streets, river, a park, little buildings standing up; the walk laid in red dashes stop by stop, a ringed number at each, a list beside | `caption`, `steps` (2 to 6, `;` or new lines), `stepSeconds` |
| `blocks/chart.html` | Values as buildings drawn from the front on one street, each as tall as its value against a pencil scale, a tower for a tower and a dome for a cathedral; one in colour | `caption`, `values`, `labels`, `unit`, `highlight`, `decimals` |
| `blocks/place.html` | A place: a harbour from the far bank, tall gabled houses on a quay, boats, reflections, people on the quay, the name written in the sky | `kicker`, `name`, `detail` |
| `blocks/onsite.html` | The signature, a sketch made on the spot from first line to last wash: eye level and vanishing points in pencil, the town hall with its clock tower in pen, then colour, with the place, the time and the weather noted beside | `kicker`, `place`, `note` |
| `blocks/outro.html` | The last line, the sketcher's things on the page (paint tin, fountain pen, water brush, a coffee ring), the next page announced, the page turning | `line`, `sign`, `out` (default 5.4) |

## Kit

| File | What it holds |
| --- | --- |
| `kit/paper.js` | The medium: `sheet()` (the five layers and the paper pass, `begin`, `end` with gutter and page turn, `camera`, `box`), `PIG`, `mix`, `absorb`, washes (`wash`, `lay`, `bloom`, `lift`, `knock`, `vignette`, `margin`), shapes (`blot`, `rough`, `fillPts`, `strokePts`), the hand (`write`, `fit`, `wrap`, `measure`, `runs`, `plain`, `proxy`), `prog`, `ease`, seeded `R`, `fbm1` |
| `kit/pen.js` | The fountain pen: `stroke` (a ribbon with nib, bead and flick), `plan`, `reach`, `pen`, and line helpers `closed`, `ellipse`, `hatch`, `zigzag`, `scribble`, `loops`, `arrow`, `hand` |
| `kit/city.js` | Perspective and the street: `view`, `wallOf`, `hull`, `compose`, `build`, `dab`, `SUN`, `SHADE`, `building`, `ground`, `sky`, `skyline`, `tree`, `lamp`, `wires`, `person`, `walker`, `cafe`, `car`, `tram`, `bike`, `birds`, `swatches` |
| `kit/things.js` | Subjects for the blocks: `doorway`, `fountainPen`, `paintbox`, `waterbrush`, `elevation`, `streetMap`, `roofline`, `quayHouses`, `harbour`, `boat`, `clockTower`, `fountain`, `guides` |
| `kit/kit.js` | `fontsReady` for Bad Script, `bySize` (rebuilds the sheet when the format changes), `count` (numbers in the locale), `glide`, `splitWords` |
| `kit/theme.css` | Tokens, the font, the sheet and the transparent word layer (`.words`) |

## Don't

- Ruled, even lines; outlines that close neatly; washes that fill their outlines exactly; colour to every edge of the page.
- Gradients, glows, drop shadows, opaque white, a turning or panning camera.
- A place without perspective, or perspective that is wrong (a vertical that leans, a head above or below the eye level of a standing figure on level ground).
- A real city's landmark, map, transit sign, shop name or brand; a real person's face; a famous artist's sketchbook page copied.
- Words in any face but the hand, words over a busy part of the drawing, more than one accent per frame.

## Pitfalls

- **Points behind the eye.** A world point near or behind the camera projects to thousands of pixels; a wash over it becomes a huge sprite and the scene times out. Build water and ground polygons only from points at least 2 m in front of the eye and clip them to the page (`harbour()` does).
- **A fit that a near thing spoils.** `V.fit` over every corner lets a building close to the eye decide the scale and the subject shrinks; fit only the subject's points, or set the lens with `V.frame`.
- **Overlaps without occlusion.** Rows of houses drawn one over another show every line through every house; give each thing a silhouette (`sil`, a list of outlines for a thing of several parts) so nearer things knock out the ink and lift the washes behind them.
- **The underline that crosses out.** A colour stroke through the lower half of the letters reads as a strike-through; the mark goes under the baseline.
- **Reflections as tiles.** Stacked bands mirrored under each house read as a pattern; one mirrored shape per front, fading downward and cut across by streaks of paper, reads as water.
- **Too much detail at small scale.** Chimneys on every roof and aerials on many make a roofscape look like a comb; far rows get fewer and simpler marks.
- **Words against a spire.** Tall landmarks rise into the free paper the words need; the number block works out where the spire stands and narrows the label to keep clear of it.
- **Unknown pigment names.** A name missing from `PIG` falls back to indigo without a warning; mix from the table instead.
- **Vignette cutting the subject.** The ragged colour edge must sit around the subject, not through it; size the cloud from the subject's projected box.

## Lineage

Inspired by the Urban Sketch · Pen & Wash style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
