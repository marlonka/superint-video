# city-symphony: art direction

One day in one city, told as a piece of music in black and white. The city is invented and built in code: a grid of avenues and cross streets, setback towers in the centre, low districts and parks further out, a river along the south with three bridges. The film follows the sun from first light to midnight. Clouds race over in time-lapse and drag their shadows across the roofs, the shadows of the towers swing round and shorten, traffic is drawn out into rivers of light by long exposures, crowds pulse over a crossing each time the lights change, and the same street is shown at four hours side by side. Split screens fold on the beat from nine panels to four, to a mirrored pair, to one picture. The type is a light grotesque printed into the picture, with one word in bold. Everything is filmed onto a black-and-white print that weaves, flickers and carries grain, halation and dust. Use it for city portraits and location films, a day in the life of a place, music and rhythm pieces, openers and trailers, transport, energy and anything that runs around the clock.

The city is the only actor. `silent-film` stages people in front of the camera, a comedy or a newsreel of the 1920s, and speaks through intertitle cards with ornamental borders. Here there is no cast, no intertitle and no ornament: the camera watches a modern city from rooftops, bridges and the air, and the words are printed into the picture. `text-flash-cuts` cuts words on flat black and white cards, with a few flat drawings in between, and has no world behind the type. Here every frame is a photographed place, and the rhythm comes from what the city does (lights changing, cars streaming, panels folding), not from word cards. The city is filmed from a human height or a low aircraft and is never annotated. Take `city-symphony` when the place and its pulse are the subject; `silent-film` for a story with people in it; `text-flash-cuts` when the words alone carry the film. Do not recreate a known city film or one of its shots: the city, the shots and the cutting here are our own.

Follow `brief.md` for content and the workflow skill for pacing. Use `superint-explainer` for explainers.

## Make the cut carry a rhythm

Follow an outer bridge at deck height until the trusses cross the lens on a beat. Cut to the vertical hangers of the central suspension bridge at half that tempo. Keep travel in the same direction. Use `LAYOUT.bridges` for the three centre lines and `LAYOUT.RIVER` for the banks. In a time lapse, advance `hour` and `t` together in `City.view`. Check the last hour for blown water highlights behind pale lettering.

## The frame test

Pause any frame. It must pass for a frame of a black-and-white film print of a real city: a full tonal range from a dense black to a warm white, with the light coming from somewhere you can point to (a low sun, a lit window, a street of headlights); depth through haze, so far towers are paler than near ones; grain in the shadows and the mid-tones; halation, so a bright window or a sun on the water bleeds a little into the dark round it; a slight weave and flicker; now and then a speck of dust. Every frame shows the city: an aerial, a street, the river, a facade, a crossing, or several of them in panels. A frame fails if it is flat grey without a light source, if something is in colour, if the picture is clean digital black without grain, if a light trail breaks into beads or zig-zags, if a panel shows nothing that reads as a place, if type stands in the busiest part of the picture, or if the smallest words cannot be read at 1080p.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--black` | `#0c0c0d` | The ground of the film, the gutters between panels, the fade to black |
| `--silver` | `#8d8b87` | The middle of the print: haze, water, stone in daylight |
| `--white` | `#efece6` | The top of the print, the type over dark pictures |
| `--font` | Space Grotesk | Every sentence, title, label, value and figure |

The print is silver-toned: its black is lifted a hair and a little cool, its white a little warm. There is no colour anywhere. The type is the white of the print over dark pictures and `#121212` ink over bright ones (water in the sun, a white sky). In both cases a soft halo in the opposite tone is burnt in under it, so it holds over any picture.

## The medium, and how the kit makes it

- **The city.** `new City(canvas, W, H, { seed })` in `kit/city.js` builds the city once. Avenues run north and south, 120 m apart. Cross streets run every 72 m. The centre rises to setback towers with podiums, crowns and masts, mid-rise blocks surround it, and low districts and parks lie beyond. A quay runs along a river, crossed by three bridges at x = −360, 0 and 480 (`LAYOUT`). Facades have floors and windows: glass mirrors the sky by day, and at night a share of the rooms are lit, floor by floor in the glass towers. The streets carry lane paint, zebra crossings and pools of lamp light. The water has ripples and a sun glitter.
- **The hour.** Every view has an `hour` (0–24). `hourLight(hour)` turns it into the sun's bearing and height, the sky, the ambient light and how many windows are lit. Dawn comes from the east over the river, noon is short-shadowed, the evening sun goes down behind the bridges, and the night is lamps and windows.
- **Time-lapse and exposure.** A view's `t` is city time. Pass clip time multiplied by a factor and clouds race, their shadows sweep the roofs and the crowds pulse: 240 for clouds over an aerial, 12 for the crossing. `exposure` is how long the shutter stays open, in city seconds. At 5–8 the cars become trails of light: twin bright lines for the headlamps coming towards the camera, dim ones for the cars driving away. At 0.3–0.6 the walkers smear a little.
- **Shots.** `C.view({ rect, eye, at, fov, roll, mirror, hour, t, exposure, cloud, fog, haze, traffic, crowd, upright, crossing, cycle, lit, gain, extra, clear, quiet, streaks })` films one shot into a rectangle of the frame. Call it several times per frame for a split screen (`panels(W, H, cols, rows, gap)`). `extra` adds boxes to the city (the chart's towers, a mast), `clear` empties a plot for them, and `quiet` keeps the avenue in front of a label free of cars. `streaks` adds lines of light of your own: a beacon, a reflection in the river. `C.tower(near, radius, k)` finds a tall facade to aim at, and `C.project(point)` tells where a point of the city lands in the frame, so a label can sit on a roof.
- **The print.** `C.print({ exposure, grain, hal, vig, con, soft, weave, flicker, dust, white, black })` is the last pass. It adds the gate weave, a soft lens, halation drawn from the bright parts, a filmic curve and contrast, grain in two sizes, a flicker of a few percent, a vignette, silver toning, and fades to white or black. Before it, `dust` lays specks, and now and then a hair or a scratch. Grain, weave, flicker and dust change twelve times a second.
- **Type.** `kit/type.js` sets and prints type into the overlay that the print films, so the type takes the grain and weave too. `setType({ text, x, top, w, max, min, lines, align, weight, bold })` fits a sentence in Space Grotesk Light with `*word*` in Bold. `printType(g, T, time, { at, beat, out, color, burn })` cuts the words in one after the other on the beat, each with a one-frame flare. `label({...})` sets the small spaced capitals, `clock(hour)` gives "06:21", `setNumber` and `printNumber` set figures in fixed slots for a count, `ghost(el, T)` lays the HTML stand-in (`.ghost`, `data-prop`) for Studio, and `typeBox()` gives the actor.

## Shapes, light and the city

- One light source leads each shot, and you can see where it is: the sun low in the frame at dawn and in the evening, the sun high and behind the camera at noon, windows and headlamps at night. Shoot against the light when you can: towers become silhouettes with bright edges, and the water turns into a sheet of light.
- Geometry is the composition. Use avenues as vanishing lines, the grid seen straight down, a facade flat on as a grid of windows, towers converging into the sky from the pavement, bridges in a row against the sun. Keep horizons level, except in the shots looking straight up or straight down, which may roll.
- Repetition is the music. The same shot mirrored in the next panel, the same street at four hours, a crossing that fills and empties on a cycle, a grid of panels that folds on the beat.
- Haze gives the depth: near things are dark and hard, far things pale and soft. Never light the whole city evenly.
- Light trails are smooth, continuous lines. Headlamps are white, rear lamps dim, and the river doubles the lit towers as trembling columns. Lamps along the streets make a grid of points from the air at night.

## People, places and things

- People are a crowd, never a cast. From above they are dark dots with sun shadows. From the street they are dark upright figures smeared by the exposure. Nobody is ever seen close enough to have a face, and no person is ever the subject of a shot.
- The city is invented. No real skyline, landmark, bridge, sign, logo, shop name or vehicle make. There are no flags, emblems or slogans on the buildings.
- Topics become things of the city. A number is the crowd crossing at an intersection seen from above, counting up with each wave. Steps are one avenue at four hours in four panels. A chart is a row of lit towers rising by the river, a beacon on the tallest, with their reflections in the water. A place is the river at sunset seen from the water, the bridges against the sun. The signature block is the split screen in rhythm.

## Type

- Space Grotesk (bundled, OFL). Light (300) for sentences, titles, captions, names and figures, with the marked word in Bold (700). Medium (500) in spaced capitals (tracking 0.24 em) for kickers, clocks, step numbers, chart labels, details and the thanks. Leading 1.02, a hair of negative tracking on the large sizes. The main face follows the film's font when the user picks another one in Studio.
- Sizes in vmin: titles 11.5–14, sentences 7.2–9, closing lines 8.4–10, place names 9.5–11, captions 5–6.4, labels under a figure 4.6–5, step words 2.2–3.6, chart values 3.4–4.9; figures 20–24; kickers, clocks and details 1.7–2.6, never under 1.2.
- White over dark pictures, `#121212` ink over bright ones, always with the burnt-in halo. Set type over the quiet part of the picture: the sky, the dark mass of the roofs, the water, the black ground at the foot of a chart, never over the brightest light or the busiest geometry.
- Keep 6 vmin clear at the edges. Sentences are set ragged right and left-aligned. Only chart values and labels are centred, on their towers.

## Motion

- The city moves fast and the camera moves slowly. Clouds, shadows, traffic and crowds run in time-lapse, while the camera creeps (a dolly up the river, a crane over the roofs, a slow turn) by a few metres over a scene. There are no shakes and no whip pans.
- Cuts land on the beat. The beat is 0.54 s unless the music says otherwise. Panels fold every two beats, each fold flashes one white frame like a splice, and words cut in on the beat with a one-frame flare.
- The first frame is a full picture with its words. Type starts before 0 s, so a paused first frame already reads, and the city is in place from frame 0.
- Steps light up one panel at a time on the beat and then all together. Chart towers grow from three fifths of their height to their full height one after the other, and the count runs with the crossing's waves.
- The film lives at twelve frames a second: grain, weave, flicker and dust change on every frame of the print.
- Leaving: with `out`, the words go out the way they came, word by word, and the picture fades to black. In the outro, the city's windows go dark first. With `out` 0 everything holds to the cut, which is a hard cut.
- Every scene is a pure function of time and seed: no `Math.random`, no CSS animation, no state between frames.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the city from the air at first light, looking along the river into a low sun. The towers throw long shadows over the roofs, clouds race over in time-lapse and the river carries the sun's sheen. A clock in the corner runs with the time-lapse, and the title is cut in over the dark roofs | `kicker`, `title`, `hour`, `out` |
| `blocks/statement.html` | One sentence over the evening: from the middle bridge up the avenue, rivers of headlamps streaming towards the camera, walkers on the pavements, the towers lit floor by floor | `kicker`, `text`, `out` |
| `blocks/number.html` | A figure that counts with a crowd: a crossing seen straight down in the afternoon sun, people waiting at the kerbs and streaming over the zebras each time the lights change, the number rising with each wave | `value`, `decimals`, `prefix`, `suffix`, `label`, `out` |
| `blocks/steps.html` | Three or four steps as one avenue at four hours, side by side (strips in the wide frame, bands in the tall, a 2×2 grid in the square). Each panel has its clock, and the light passes from panel to panel on the beat | `kicker`, `caption`, `step1`–`step4`, `hours`, `out` |
| `blocks/chart.html` | Up to six values as lit towers standing by the river at night, rising one after the other. Their reflections tremble in the water, the tallest (or the chosen one) carries a beacon, values stand over the roofs and labels lie on the ground in front of them | `kicker`, `caption`, `values`, `labels`, `decimals`, `highlight`, `out` |
| `blocks/place.html` | A place: low on the water at sunset, the bridges dark against the sun and the river a sheet of light. The name is in dark ink on the bright water, the detail under it | `kicker`, `name`, `detail`, `out` |
| `blocks/symphony.html` | Signature: the city in rhythm. Nine panels of the same day (towers straight up, the crossing from above, rivers of light, a wall of windows, the bridges against the sun, the roofs under racing cloud, the dawn aerial, the avenue at noon, the night aerial), the outer columns mirrored. Every two beats the grid folds to four panels, to a mirrored pair and to one picture, with a white splice frame at each fold, while the line stands over it | `line`, `beat`, `out` |
| `blocks/outro.html` | The answer to the title: the city from the air at midnight, a grid of lamps and lit windows and a clock in the corner. The closing line and the thanks stand over it; on `out` the windows go dark one after another, the traffic thins and the film fades to black | `kicker`, `line`, `sign`, `out` |

Every block is complete in its first frame. The steps have passed the light along all four panels by about 3.2 s, the chart towers stand by about 2 s, and the symphony needs ten beats to fold down to one picture (5.4 s at the default beat). Give a block 5–6 s, and the symphony at least 10 × `beat`. Copy a block into `scenes/` and change it freely: choose the hour first, then the camera, then where the type goes.

## Kit

| File | What it holds |
| --- | --- |
| `kit/city.js` | `City` (`begin`, `view`, `tower`, `project`, `dust`, `print`, `F` for the format, `u` = 1 vmin, `g` the overlay), `hourLight`, `panels`, `LAYOUT`, `rng`, `cached` |
| `kit/type.js` | `setType`, `printType`, `label`, `clock`, `setNumber`, `printNumber`, `ghost`, `typeBox`, `runs`, `plain`, `DISPLAY`, time helpers `ramp`, `E`, `clamp`, `lerp` |
| `kit/m.js` | Vectors and matrices for the camera (`v3`, `M`), easing and noise |
| `kit/kit.js` | Scene helpers: `fontsReady`, `count` and the shared motion helpers |
| `kit/theme.css` | Tokens, the face, `.film` canvas, `.ghost` stand-ins |
| `kit/fonts/` | Space Grotesk (latin and latin-ext, weights 300–700) and the OFL |

A new scene: in a memoised setup, `new City($('cv'), W, H, { seed: 'city' })` and the type. Every frame, `C.begin(time)`, one `C.view({...})` per panel, the type with `printType(C.g, ...)`, then `C.print({...})`. Place the stand-ins with `ghost()` and return `{ actors }`. Keep the city's seed at `'city'` so every scene shows the same city.

## Don't

- No colour, no tint, no sepia: black and white with a silver tone only.
- No faces and no people in close-up; no person as the subject of a shot; no cast and no intertitles.
- No real city, skyline, landmark, logo, sign, shop name or vehicle make; no flag, emblem or slogan.
- No recreation of a known city film or of a famous shot from one.
- No flat, shadowless daylight: every shot has a light you can point to.
- No type in the brightest part of the picture or over the busiest geometry; no type without its burnt-in halo.
- No shaky camera, no whip pan, no zoom punch. The city moves; the camera creeps.
- No clean digital frame: grain, weave and flicker always run.

## Pitfalls

- With even daylight and little haze, the first city read as flat grey, and the river read as land. The low sun, the haze that starts a few hundred metres out, darker roofs and a broad sheen on the water fixed that.
- Lane paint glowed in the aerials like neon. The paint fades out where it gets smaller than a pixel, and lamps light the streets only at night.
- Light trails came out as strings of beads. The cause was the halation: blurred from coarse mip levels with plain bilinear sampling, it turned every bright line blocky. A tent filter over two levels makes it smooth. Trails are also never drawn thinner than about a pixel and a half.
- Crowds were invisible from above until each walker became a dot of 0.7 m with a sun shadow and the camera came lower. The crossing's cycle is given in city time, multiplied by the time-lapse factor.
- Dark car bodies floated over the road when seen from the street. Bodies are only drawn from above (eye over 25 m), and only the lamps from below.
- Chart towers placed on the x = 0 axis were cut in two by the middle bridge's pylons. The chart stands at x = 240, and the avenue in front of the middle label is kept free of cars (`quiet`).
- In the tall chart, the edge labels ran off the frame and the top value collided with the caption. Each format has its own span and height, and a value never rises above the caption.
- White type on bright water disappeared in the place block. Bright pictures get dark ink with a white halo.

## Lineage

Inspired by the City Symphony style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it. `kit/m.js` comes from this project's own `lowpoly-island` renderer.
