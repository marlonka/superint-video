# ascii-crt: art direction

The screen of a monochrome terminal from around 1980, seen whole: a curved tube in a dark plastic case, lit in green phosphor. Nothing on it is drawn. Every picture, rule and letter is a character on a grid: line art in slashes and underscores, windows in box drawing, bars and big letters in block characters, tone from a ramp of punctuation. Commands type themselves, the machine answers in print, pictures arrive line by line over the wire, and the tube warms up at the start and collapses to a dot at the end. For explainers about computers and code, networks and signals, the history of computing, space, science fiction, anything that can be told as a session at a terminal.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a photograph of a working terminal: curved glass in a bezel, black where nothing is lit, and on the glass only characters in one colour of light, each with a little glow and crossed by fine scanlines. Every mark can be named as a character in its cell: an outline of `/ \ _ ¯ |`, a frame of `─ │ ┌ ┐`, a bar of `█ ▓ ▒ ░`, a face of `:` and `.`. One thing is brightest (the line being typed, the landed figure, the moon) and the rest is quiet; at least half of most frames is unlit glass. A frame fails if it holds anything that is not a character (a vector line, a photograph, a gradient, a second colour), if characters sit off the grid or turn, if it is glyph soup (dense letters edge to edge with no shape), if the glass is evenly lit, or if its smallest text cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--glass` | `#060a07` | The unlit tube: most of every frame. The film's `background`. |
| `--phosphor-low` | `#0d6f1f` | The faint end of the glow: ghost and faint characters, halos, the bloom's edge. |
| `--phosphor` | `#3dff5a` | A lit character at text and bold intensity. |
| `--phosphor-hot` | `#eaffea` | The overdriven core: the hot level, inverse video, the print head. |
| `--bezel` | `#151513` | The plastic case around the glass. |
| `--bezel-edge` | `#2b2a26` | The lip where glass meets case; it catches the glow. |

One phosphor per film. `--phosphor-set: amber` switches to P3 amber, `white` to a cool P4 white (both sets are in `PHOSPHORS`). There is no other colour: hue comes only from how hard a character is lit, at one of six levels (`LV`):

| Level | Value | For |
| --- | --- | --- |
| `ghost` | 0.16 | Backlog behind windows, far water, the dark side of the moon |
| `faint` | 0.26 | Rules, dark windows, scale figures, the horizon, progress shading |
| `dim` | 0.42 | Frames, secondary lines, hills, landed bars |
| `text` | 0.64 | Reading text, pictures, the default |
| `bold` | 0.84 | Headlines, kickers, the line being typed, lit windows, the moon |
| `hot` | 1 | One thing at a time: an accent in a banner, a flash, the lamp of a lighthouse |

## The medium, and how the kit makes it

- **The tube.** `monitor(canvas, {width, height, seed})`, once per scene in `once()`. Its beam canvas goes black at `M.begin()`; every grid draws characters into it in additive light, one intensity per cell. `M.end(time, opts)` turns the beam into a lit tube in one WebGL2 pass: the phosphor ramp from low through mid to hot, a sideways beam spread, bloom at four sizes and a wide halo, scanlines that narrow where the light is strong, a still phosphor grain, flicker on a 12/s step, the barrel curve and rounded corners of the glass, vignette, a soft reflection of a window across the top, and the case. `power` (0 → 1) is the power-on: a dot, a line, the raster opening; `off` (0 → 1) the power-off.
- **Grids.** `M.grid()` is the text grid: cells 16 px wide at 1080p and 2.5 times as tall, over the safe area that keeps clear of the curve: 111 × 23 cells at 16:9, 58 × 44 at 9:16, 58 × 23 at 1:1 (cells scale with the short side). Pictures use a finer grid (`M.grid({cw, ch: 2 * cw, area})` with `cw` 9–10 px at 1080p), titles a coarser one. Grids may overlap; they share the beam.
- **Characters.** Letters, figures and punctuation are VT323, cut from a real terminal's dot matrix. Box drawing (light, heavy, double, round), blocks, eighths, quadrants, shades, arrows, `●`, `✓` and the wave `~` are drawn by the kit (`atlas()`), so lines join across cells.
- **Intensity and inverse.** `put`, `text` and `line` take an intensity; `inv` lights the cell and cuts the character out of it. `line()` draws `*word*` in inverse video.
- **Big letters.** `banner()` builds title letters from quadrant blocks (`▘ ▝ ▖ ▗ ▀ ▄ ▌ ▐ ▚ ▞ ▛ ▜ ▙ ▟ █`) by reading VT323 back on its own dot grid: five cells to a letter, capitals three and a half cells tall. `headline()` takes the largest cell that fits an area in a few lines and decodes the letters into place.
- **Pictures from a negative.** For one subject with tone (a moon, a planet, a dish): paint it as light into `negative()`, white brightest, with the painters of `motifs.js` or plain fills and gradients. `toCells()` converts it cell by cell: edges take the outline character whose shape matches the light in the cell, flat areas a density ramp (`' .,:;-~=+*#%@'`), dark cells stay blank. `show()` draws the cells with a reveal: `scan` (a teletype), `decode`, `expose`, `wipe`.
- **Line art.** For scenes: `crest()` draws hills and rooflines as one line of `¯ - _ ' . / \ |`, chosen by slope and by where the line crosses the cell; `disc()` and `moonArt()` round things; `building()`, `sprite()` with `SPRITES`, `waterRows()`, `beam()` and `starfield()` the rest.
- **Printing.** `upTo(G, row)` is a view of a grid that draws only down to a fractional row, the current line brighter: any picture drawn through it prints itself, with `█` as the print head.
- **Words for Studio.** Each text prop also stands in HTML in transparent ink, laid on its grid by `proxy()`, so Studio finds it and the user can retype it. What is seen is always the beam.

## Shapes, line and light

- Everything sits in a cell. Nothing turns, scales between cell sizes or stands between cells. A line is characters: rules `─`, double rules `═`, frames in box drawing that close at every corner, outlines in `/ \ _ ¯ | ( )`.
- Light is ordered: one bright thing per frame, reading text at `text`, frames `dim`, what stands behind `ghost`. The unlit glass is the ground.
- Solids are block characters (`█ ▓ ▒ ░` and the eighths). Never fill a large area with letters.
- A window clears the cells under it (`box(…, {clear: true})`, `clear()`), so text never stands on a busy ground.
- Glow, bloom, scanlines and curvature come from the pass. A scene never paints them.

## People, places and things

- **People** are line-art sprites a few cells tall (`person`, `walk1`, `walk2`, `wave`, `desk`); a walk alternates two sprites on a step and moves a whole cell at a time. A person is never bigger than the things around them, and never has a face.
- **Places** are line art across the whole glass, built in planes that each keep their own intensity: stars, the moon, hills at `dim`, a town of buildings whose windows switch on and off, a quay, water with broken reflections under every light, vehicles (`loco`, `carriage`, `car`, `boat`) moving a cell at a time. `blocks/place.html`, a harbour at night with a lighthouse, is the example: draw a new place the same way, not as a negative.
- **Subjects with tone** (a moon or a planet seen close, a radio dish, a rocket on its pad) are painted into a negative and printed: one subject, big, with dark glass around it. Small round things are line art.
- **Machines** are sprites: terminals, a dish, a rocket, a factory, a locomotive.
- **Data** is what a terminal shows anyway: box-drawn windows and tables, block bars, hex dumps (`backlog()`), a boot log answered `OK`, progress bars `[▓▓▓   ]`, counters, prompts.

## Type

- VT323 is the one typeface, always at the size of a grid: every letter on the glass is a character of some grid. Three sizes per frame at most: the text grid, double size (cells twice as wide and tall, for a statement), and banner letters (quadrant blocks on cells of 9–24 px) for titles, figures and the end.
- Kickers are a few capitals in inverse video. Reading text keeps capitals and lower case, since German nouns need them; banner titles are capitals.
- `*word*` marks one word per sentence: inverse video in text, the hot level in banner letters.
- Flush left on the grid. Text wraps at words (`wrap()`) and keeps to `M.safe`, clear of the curve. The cursor `█` stands after the last character typed.

## Motion

- Text arrives as it would on a terminal. A person at the prompt types unevenly (`typeTimes()` with `human: true`, 14–26 characters a second, pauses at punctuation); the machine prints evenly and fast (30–110). The cursor is steady while typing and blinks afterwards (`blink()`).
- Pictures print line by line (`upTo()`, `show()` with `scan`); the signature prints coarse blocks first and fine characters over them. Titles decode: every cell spins through random blocks and settles, left to right.
- Light has afterglow. A character that goes out fades in the phosphor's decay (`decay()`, a tenth of a second); one that is written flashes a little brighter first (`flash()`).
- Whatever changes by jumps changes on a step of 12 a second (`step12()`) or slower: spinners, decoding blocks, flicker, a walk, stars that twinkle. Things move by whole cells, never by pixels.
- The first scene warms the tube up (`power`), the last switches it off (`off`): the raster squeezes to a bright line and the line to a dot. No scene in between.
- `out` is the second at which a scene's light goes out (0 holds to the cut); in the outro it is the moment the tube is switched off.
- Every scene is a pure function of time: no `Math.random`, no CSS animation, no clocks, no state carried between frames. Afterglow is computed from when a light went out.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the tube warms up, a boot log prints and answers OK, the title is typed at the prompt and answered in banner letters that decode into place over a double rule; a new prompt blinks | `kicker`, `title`, `out` |
| `blocks/statement.html` | One sentence at double size, printed into a window that clears itself over a scrolling hex dump; the source in the window's corner | `kicker`, `text`, `source`, `out` |
| `blocks/number.html` | One figure in banner digits counting up while a progress bar fills and answers OK; unit, label and source printed under it | `value`, `decimals`, `unit`, `kicker`, `label`, `source`, `out` |
| `blocks/steps.html` | Four steps as windows that light one after another, each with its number in banner digits and a ✓ when done, joined by arrows along which a packet runs; side by side at 16:9, stacked at 9:16 and 1:1 | `kicker`, `caption`, `step1`–`step4`, `word`, `stepSeconds`, `out` |
| `blocks/chart.html` | Bars of block characters growing in a box-drawn frame with a dotted scale; one highlighted bar solid and bright, the others shaded | `kicker`, `caption`, `values`, `labels`, `unit`, `highlight`, `decimals`, `out` |
| `blocks/place.html` | A harbour town at night in line art that prints itself down the glass: moon, hills, a lighthouse sweeping its beam over the water, windows switching, a train on the quay, boats, walkers; the name typed in a box | `kicker`, `name`, `detail`, `out` |
| `blocks/picture.html` | Signature: a picture received over the line, printed first in coarse blocks and then in fine characters over them while a counter in the header counts the lines; the moon, a planet or a radio dish | `kicker`, `caption`, `subject`, `out` |
| `blocks/outro.html` | The end: the closing line decodes in banner letters, the sign-off is printed, `logout` is typed, the tube switches off | `kicker`, `line`, `sign`, `out` |

`values` and `labels` are lists separated by commas; `highlight` is the number of the bar to mark (1 for the first, 0 for the largest). Copy a block into `scenes/` and change it freely: its layouts are examples of the medium, not a template to repeat. A new composition starts from what the terminal would show (a session, a window, a printout, a picture) and the one brightest thing in it.

## Kit

| File | What it holds |
| --- | --- |
| `kit/crt.js` | The tube and its grids: `monitor` (with `grid`, `begin`, `end`; a grid has `put`, `text`, `line`, `fill`, `hline`, `vline`, `box`, `clear`, `bar`, `cursor`, `rect`), `PHOSPHORS`, `LV`, `phosphorOf`, `atlas`, `coverage`; time `step12`, `ramp`, `clamp`, `lerp`, `decay`, `flash`, `blink`; typing `typeTimes`, `typed`, `typedEnd`; text `runs`, `plain`, `wrap`; big letters `banner`, `bannerText`, `headline`; output `dumpLine`, `backlog`; Studio `proxy` |
| `kit/ascii.js` | Pictures in characters: `SETS`, `negative`, `grey`, `toCells`, `show`, `boxOf`, `upTo`; line art `sprite`, `starfield`, `slopeChar`, `edgeChar`, `crest`, `disc`, `moonArt`, `building`, `waterRows`, `beam` |
| `kit/motifs.js` | Painters for negatives: `lin`, `rad`, `stars`, `skyGlow`, `moon`, `planet`, `ridge`, `water`, `skyline`, `dish`, `lighthouse`, `rocket`, `person`, `train`, `boat`, `tree`; line art `SPRITES` |
| `kit/kit.js` | Scene helpers shared with other presets: `fontsReady`, `once`, `count`, `between`, `markup`, `splitWords` and more |
| `kit/theme.css` | The phosphor and case tokens, VT323, the monitor canvas `.crt`, the transparent words `.words` |

A new scene: in `once()`, `const M = monitor(canvas, {width, height, seed})` and the grids it needs (`M.grid()` for text, finer ones for pictures). Every frame call `M.begin()`, draw back to front (backlog at `ghost`, pictures, windows that clear their cells, text, the cursor), then `M.end(time)`. Lay every text prop's element on its grid with `proxy()`, and return the main pieces as `{ actors: [...] }` from `G.rect()`. Give every scene its own seed.

## Beside its neighbours

`oscilloscope` draws with the beam itself: vector light, traces and figures at any angle, smooth curves. `ascii-crt` is a raster terminal: only characters on a grid, and a line exists only as characters. Take `oscilloscope` when the idea is a curve or a signal; take this one when it is text, windows, tables, a typed session or a picture made of type.

## Don't

- No real operating system, computer, program or game: no real prompt, boot screen, logo, error screen or command name that belongs to a product. No famous ASCII art.
- No hacker clichés: no rain of falling code, no skulls, no ACCESS GRANTED in big letters.
- No colour but the phosphor, and one phosphor per film.
- Nothing off the grid: no smooth moves, no turned or scaled characters, no sub-cell positions.
- No glyph soup: no picture filled from edge to edge with dense characters, no random letters as texture, no scene converted from one big negative.
- No CSS glow, blur, text shadow or painted scanlines: the pass makes them.
- No more than one hot thing at a time, and no long text at `hot` or `bold`.

## Pitfalls

- The power-on lit the whole glass for a frame. GLSL's `smoothstep` is undefined with its edges reversed; the pass uses its own `ss()`, and the power-on line is drawn in pixels with its glow only on the beam's own light.
- A small moon painted as a negative came out as a ball of glyphs. Small round things are line art (`disc()`, `moonArt()`); negatives are for one big subject.
- A glyph ramp sorted by direction hatched flat areas with `\\\\` and `???`. Tone takes the plain ramp, and its steps only ever go up with the light.
- Hills drawn one character per column read as dashed stairs. `edgeChar()` picks `¯ - _` by where the line crosses the cell and `' .` on shallow slopes, and a steep stretch takes one character per row.
- VT323's `~` turned into an `N` on small cells, and banner letters sampled from the font lost the middle strokes of M, W and 0. The kit draws its own wave, and those three letters have their own dot patterns.
- A sentence typed at a person's pace took five seconds and its source never appeared. Long text is printed by the machine; a person only types short commands.
- Clearing the coarse picture also wiped its stars: draw the stars after the clear.
- A grid's position is fixed when it is made: to move a headline, make a new one in the shifted area.
- A moon's night drawn as an offset disc looked like a bitten biscuit. The terminator is half an ellipse.
- The town ran on over the lighthouse. In a place, every plane keeps to its own columns.

## Lineage

Inspired by the CRT ASCII Terminal style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused. Parts of `kit/crt.js` adapt its MIT code.
