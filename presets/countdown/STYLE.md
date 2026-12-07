# countdown: art direction

The last minutes before a launch, shown the way a launch broadcast shows them: a wall of camera cells, all live on the same moment, and one mission clock counting down through zero. The launch is our own and made entirely in code. The vehicle is the Lerche (German for lark), a slim white two-stage rocket of 50 metres with five engines, a black interstage and two thin amber rings. It stands on Rampe 2 at Möwenkap, a coastal pad of our own: a concrete mount over a flame trench, a lattice service tower with three swing arms, lightning masts, flood lights, a hall, scrub and a tree line, and the sea to the east. Nine cameras watch it, each from its own place with its own lens and finish: the pad from the press site 1.3 km away on a long lens, the engines from the mount, down the vehicle from the tower, a long-range tracker in monochrome with its reticle (a second station up the coast takes the climb over at T+45 s), an onboard camera on stage two, a drone, a corner of the mount, the top of a lightning mast and the beach a kilometre up the coast. Every cell renders the same instant of one simulation, so the vapour, the arms swinging back, the sparks, the fire, the steam and the climb happen in every cell at once, and the clocks on all the slates agree to the tenth. The film's facts become a launch day: a sentence is a statement beside two pad cameras with the countdown's status; a number is telemetry beside the tracker; steps are the launch sequence ticking off; a series is the ascent drawn on a chart; a place is a map of the site with every camera on it; the end is the cameras going dark one by one.

Beside its neighbours: `visual-investigation` also puts several cameras on one clock, but its cameras are evidence of something that happened, gathered afterwards and lined up; these are a broadcast's own cameras on an event that is staged, live and invented. `news-package` is a channel's studio with b-roll labelled as symbolic; here there is no studio and no presenter, the event is the picture. `hologram-hud` turns a product or a launch into cyan projections in a science-fiction interface; this preset aims for real cameras in real light. `launch` is a product launch (an app, a feature), not a rocket.

This file is the look contract: palette, medium, shapes, people, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a frame of a live launch broadcast: a near-black ground; camera cells with square corners, a hairline edge and an even gutter, each a picture from one of the nine cameras with that camera's finish; on each cell a slate with the camera's number in amber, its name and the running clock; the mission clock large in B612 Mono with its sign in amber; white type in B612; one amber for the clock's sign and its ten bars, the slates, emphasis, data lines and the flight path; green only for "go" and steps that are done, red only for a hold and the closed zone; every figure with a source line that calls it an example. A cell without a slate, two slates that disagree about the time, a second accent colour, a picture from no camera, or words on a picture without a shade under them is a defect.

The reference style fell short in ways this one must not repeat. It filled its cells with footage of a real agency's launch, with that agency's marks, vehicle and staff, so it could only ever show that one launch. Its cells were not in sync, and a label on one of them admitted it. Its grid stood still while the clock ran down to zero, and it crowded the frame with panels, labels in two languages and a transcript, with orange on almost everything. Here the launch is our own and every cell shows the same instant; the wall grows as zero comes and gathers into one picture as the vehicle lifts off; the frame holds the cells, the clock and one band; and one amber does all the pointing.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#05070b` | The film's `background`; the wall between the cells; a cell gone dark. |
| `--panel` | `#0a0e15` | Panels and rows; the slates' backing at 74 %; the map's land is a shade lighter (`#0a0f17`). |
| `--line` | `rgba(206,220,255,.13)` | Hairlines round cells, between rows, chart grids, the frame a dark cell leaves. |
| `--ink` | `#eef1f5` | Words and the clock's digits. |
| `--dim` | `#8c95a5` | Captions, units, axis labels, the slates' clocks, the source line, a stopped clock. |
| `--amber` | `#ffb000` | The clock's sign and its ten bars, slate numbers and edges, `*emphasis*`, a chart's line and its value tag, the flight path and the pad on the map, the step that is now. Also the two rings on the vehicle. |
| `--go` | `#38d98a` | "Start frei", "Countdown läuft", the check on a step that is done. |
| `--hold` | `#ff4d3d` | A hold, the closed zone round the pad. |
| Morning (default) | sky `#1d4b98` to `#b4c9de`, haze `#b9c8d6`, sun `#fff0da` low over the sea | A clear morning, hazy at a distance, long shadows from the east. |
| Dawn | sky `#29457c` to `#f0b88f` with the sun's disc, haze `#c9b2a4` | Warm low light behind the pad. |
| Night | sky `#03050b` to `#141c32` with stars, floods `#ffe2b5` | The pad lit by its floods, then by the fire. |
| The site | paint `#ecebe6`, interstage `#151618`, copper-brown bells, galvanised steel, grey concrete, scrub and sand, sea `#1d3a4f` | Plain working colours, nothing branded. |

## The medium, and how the kit makes it

Three layers, back to front. (1) The pictures. `kit/site.js` is a WebGL2 renderer of a few instanced shapes (boxes, cylinders, a nose, engine bells, flame plumes) and beams between two points for the lattice tower, lit by a low sun with a shadow map, by light from the sky and the ground, by flood lights and by the engines' own fire. Materials are worked out per pixel: the vehicle's livery comes from a painted canvas (`paintLivery`), with frost on the tanks that thins after ignition; galvanised steel; concrete that darkens as the water deluge starts; scrub that turns to sand near the pad; the sea. The fire is a soft volume worked out along each ray through the plume's mesh, white at the core and orange outside, with shock diamonds under the bells; it swells as the air thins. Steam and smoke are soft balls (sphere impostors) whose optical depth is integrated exactly and broken up by a baked noise volume, cut softly where they meet the ground and lit by the sun (the puffs shade each other, worked out in JS), the sky and the fire. Behind everything a sky with a sun glow, low cloud bands and stars at night; height fog in front; a simple exposure curve on top. `kit/launch.js` builds the site and the vehicle and writes the moment: `stateAt(t)` returns the vapour from the vents, the arms swinging back, the igniters' sparks, the fire, the steam from the trench and round the mount, the climb and the trail, as pure functions of the time from zero. (2) The cameras. Each cell renders into its own rectangle of one canvas; `kit/cells.js` then finishes it with its camera's look: contrast and colour, bloom, a vignette and grain that changes with every frame but is the same for the same frame; the tracker in monochrome, the onboard camera with a dark round edge. (3) The wall's graphics: HTML from `kit/theme.css` and `kit/mission.js` (slates, clock, band, rows, tags, map labels) over canvases for hairlines, charts and the map.

The simulation is the medium's centre. Because every cell is a camera on the same moment, what makes a camera wall believable comes free: the clocks agree, the fire appears in all nine cells in the same frame, and the tower camera sees an arm swing back while the pad camera sees the same arm from a kilometre away.

## Shapes, line and light

Rectangles with square corners: cells, slates, rows, panels; a slate hangs from an amber left edge. Lines are hairlines (cells, rows, grids), an amber line of 0.3–0.4 vmin with a soft glow for data, dashed amber for the flight path and dashed red for the closed zone. Light is the place's: a clear morning sun low over the sea, warm on the vehicle's east side; haze that takes the far coast; at night, floods. The fire lights the steam and the pad orange from below. Bloom only on the brightest things (the fire, sunlit steam). The fire is bright but never whites out the frame: its hot core is narrow, and the cameras close to it (engines, mount, tower) stop down as the thrust rises.

## People, places and things

No people. The site is shown as it is on a launch day, empty: everyone is in a bunker kilometres away. The vehicle, its name and livery, the pad and its place are our own; no real agency, launch company, vehicle, pad, mission patch, flag or logo appears, and nothing a viewer would take for one (no orange tank between white boosters, no famous tower, no real coastline). The vehicle's name is lettered on its side; the defaults call the event "Erstflug der Lerche" (the Lerche's first flight). Figures in the defaults are invented and match the picture (11.6 km at one minute, the speed of sound at about forty seconds), and every source line says "Erfundener Start" with "Beispieldaten" or "Beispielbilder".

## Type

B612, a face made for cockpit screens, for everything in words: bold for headlines, the slates' camera names (uppercase, tracked) and the status; regular for sublines and facts. B612 Mono for everything that counts: the mission clock, the slates' clocks, telemetry, axis labels, numbers on the map, units. B612 Mono sets the colon, comma and point at the left of their cell, so `mono()` wraps them and pulls them into place. A real minus sign and German separators (11,6 km; 2.231 km/h). Sizes in vmin: the clock 4.6–10.4, headlines 4.4–9.6, slates 1.15–1.7, labels 1.2–2.

## Motion

Monitors, not slides. A cell opens from a bright line through its middle, like a monitor coming on (0.45 s), and shuts the same way; it never slides in. Text types on at a steady rate behind an amber block cursor, then holds still. Figures count up with an ease out; a chart's line draws on with its value riding at the tip. The clock runs and never jumps: a block starts it at its `from` prop and it counts in real time, tenths included, and in the last ten seconds ten bars under it light one by one. Cameras stand on tripods and mounts: the ground cameras tilt up to follow the climb up to a limit, hold there, and settle back on the pad; the cameras near the fire shake a little with the thrust; the tracker keeps the vehicle near the middle with a slight lag.

The signature is the wall itself. Four cells at T−12 s, six at T−10 s (the new cells switch on where they will sit while the others slide over), nine at T−5 s; then at liftoff the gutters close, the cells go out one after another from the hero camera's cell outward, and the hero's picture is left filling the frame under the band. Nothing flashes: ignition is light rising in nine cells at once over a second.

## Blocks

| Block | What it shows | Props |
| --- | --- | --- |
| `scenes/title.html` | The open: one camera full frame (the pad on its long lens by default) pushing in slowly; LIVE blinking, the kicker, the title and the subline typing on, the clock running. | `title`, `kicker`, `sub`, `live`, `from`, `cam`, `light`, `source`, `out` |
| `blocks/liftoff.html` | **Signature.** The last seconds and the liftoff on a wall that grows from four cells to six to nine, then gathers into the hero camera's picture as the vehicle lifts off. The band carries the clock with its ten bars, the title, the status ("Start frei", then "Abgehoben") and the vehicle's height and speed. | `from`, `cams`, `hero`, `title`, `go`, `liftoff`, `split1`, `split2`, `light`, `out` |
| `blocks/statement.html` | A sentence beside two cameras, one large and one small, with the countdown's clock and its status: green while it runs, red on `hold`. | `kicker`, `text`, `sub`, `cams`, `from`, `status`, `hold`, `light`, `source`, `out` |
| `blocks/number.html` | Telemetry: one figure large in B612 Mono counting up, its label and note, and a curve under it drawing up to the value, beside the tracker or another camera. | `kicker`, `label`, `value`, `unit`, `note`, `curve`, `cam`, `from`, `light`, `source`, `out` |
| `blocks/steps.html` | The launch sequence: up to five steps with their times on the clock. Each turns from next to now to done as the clock passes it, with a check and a short amber glow; one camera beside. | `kicker`, `items`, `times`, `cam`, `from`, `light`, `source`, `out` |
| `blocks/chart.html` | The ascent: a series over flight time drawn on in amber as the clock runs, marks where things happen (labelled on the side away from the line), the live value at the tip, an inset camera. | `kicker`, `title`, `values`, `labels`, `unit`, `marks`, `draw`, `cam`, `from`, `light`, `source`, `out` |
| `blocks/place.html` | The site from above: the coast, the pad, roads and the hall, the closed zone, the flight path with its heading, and every camera where it stands with its number and what it sees (one off the map waits at the edge with its distance); beside it a camera, the place's name and its facts. | `kicker`, `name`, `facts`, `heading`, `cams`, `cam`, `from`, `light`, `source`, `out` |
| `blocks/outro.html` | After the launch: up to four cameras on the pad and the trail, the last sentence; then the cells go dark one after another, each leaving its frame and "KEIN SIGNAL", and the clock stops and dims under "Übertragung beendet". | `kicker`, `text`, `sub`, `cams`, `from`, `dark`, `stop`, `light`, `source`, `out` |

Props name cameras by key or German name: `pad` (Rampe), `engines` (Triebwerke), `tower` (Turm), `track` (Verfolgung), `onboard` (Bordkamera), `drone` (Luftbild), `deck` (Starttisch), `mast` (Blitzmast), `beach` (Strand). A camera keeps its number on every slate and on the map (Rampe is always 01). Times are on the mission clock: `T-00:04:30`, `-12` or `T+00:01:00`. All blocks work in 16:9, 9:16 and 1:1 with layouts of their own (in the tall frame the wall goes 2×2, 2×3, 3×3 under a header with the title, and the title block sits low on a shade) and report their parts as actors.

## Kit

| File | What it does |
| --- | --- |
| `kit/theme.css` | Tokens, B612 and B612 Mono, and the wall's graphics: slates, the clock with its bars, the cursor, rows with their marks, the status, telemetry, chart tags and axes, map labels, facts. |
| `kit/kit.js` | Style-neutral helpers: fonts ready, easing, words split for reveals, text fitting. |
| `kit/m.js` | Small maths: clamps and easing, 3-vectors, 4 × 4 matrices (with a pose turned about z), a sine hash, colours. |
| `kit/site.js` | `World`: the WebGL2 renderer (instanced shapes and beams, materials, the sun's shadow map, a depth pass for soft smoke, the fire, steam and smoke, sky and fog); `Parts` to build a scene; `camera()`. |
| `kit/launch.js` | The site, the vehicle and its livery, three lights (`morning`, `dawn`, `night`), the moment (`stateAt(t)`), the flight (`altitude`, `speed`, `poseAt`) and the nine cameras (`CAMS`, `camOf`). |
| `kit/cells.js` | `Cells`: renders camera cells into a 2D canvas and finishes each with its look (`LOOKS`). |
| `kit/mission.js` | Frame and margins, the wall (`grid`, `wall` with its stages and merge, `opened`), slates and camera numbers, the clock and its parser (`tOf`), `typeOn`, `fit`, overlays (the tracker's reticle and bearing, the onboard camera's readouts), German numbers, actors. |

## Don't

- Don't show a real agency, launch company, rocket, pad, mission patch, flag or logo, or anything that could pass for one; the vehicle and the site are ours, keep them ours.
- Don't put a real launch's date, crew, payload or figures in the defaults; figures are examples and the source line says so.
- Don't put people in the pictures; nobody stands at the pad on launch day.
- Don't let two cells show different moments or two slates different times; the wall is one instant.
- Don't flash the frame white at ignition or liftoff, and don't flicker the fire; light rises, it does not strobe.
- Don't add a second accent colour; amber points, green means go, red means hold.
- Don't set changing numbers in proportional figures; whatever runs is in B612 Mono.
- Don't slide or zoom cells like slides; they open and shut like monitors, and the wall moves only when it grows and when it merges.

## Pitfalls

- B612 Mono puts `:`, `,` and `.` at the left of their cell; wrap them with `mono()` (the `s.p` margins pull them in), and on a canvas draw with `monoFill()`, or the clock looks gappy. Numbers in a label set in B612 go in an element of their own in the mono face first: `mono()` in a proportional face eats the comma.
- A tracker kilometres away sees the fire from the side: measure the ray's closest approach to the plume's axis from the fragment, not from the eye, or float error eats the fire.
- Work a far puff's optical depth out in offsets from the ray's closest approach to its centre, or the cubed terms cancel into rings.
- The noise volume has no mipmaps: fade each octave out by the pixel's footprint, or distant smoke shimmers.
- Size the trail by its spacing behind the vehicle, not by altitude: puffs that grow with height swallow the vehicle in the tracker.
- From near the pad, the vehicle late in the climb flies almost straight away from the camera; the tracker hands over to a station up the coast at T+45 s to keep the climb side-on.
- One depth buffer cannot hold 50 m to 150 km: the tracker moves its near plane out once the ground has left its frame.
- Draw stars as points a pixel or two wide; as cells of a grid of directions they turn into squares through a long lens.
- In the monochrome look the fire is white against a bright hazy sky; the tracker stops down early on so the sky stays grey.
- Ground cameras that keep following the vehicle end on an empty sky: they follow up to a limit and settle back on the pad between T+20 and T+34 s.
- During the merge the hero camera is on the wall twice, as its tile and as the picture underneath; its slate goes with whichever is more open, or two slates show.

## Lineage

Inspired by the Countdown style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused.
