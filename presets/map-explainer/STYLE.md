# map-explainer: art direction

A film told on a model of the earth that you could walk round. The sea is turquoise over the shelf, blue further out and deep in the open ocean, with fine engraved lines along every coast. The land is laid on it as raised tiles of pale sandstone, one tile for each country with a thin dark joint between neighbours, the coasts cut clean like the edge of a jigsaw piece and darker where they meet the water. The great mountain ranges are pressed into the stone and modelled by a low golden sun. Haze gathers toward the horizon, and a tilt-shift blur keeps only the place the story is about sharp. From space the earth turns with the day line across it and the towns lit in its night half; then the camera dives to a strait. On the sea, routes and shipping lanes are drawn in amber light. Pulses run along them, and small white ships pull pale wakes. Arcs carry trade from one country to many, countries rise as prisms as tall as their values, a ring of light spreads over a region, a route is followed stop by stop while the distance counts, and a measured line spans a strait. The names sit on the map as on a good wall map: countries in spaced capitals printed on the stone, seas in pale teal, towns as a dot and a name. Every outline is Natural Earth, simplified; there are no map tiles and no pictures from space. For geopolitics, trade and shipping, borders, rivers, straits and routes: anything where the place is the point.

This file is the look contract: palette, medium, light, geography, type and motion. How the film is planned, paced and cut comes from the workflow skill (for explainers `superint-explainer`). Read this file before writing scenes and follow it unless `brief.md` says otherwise.

## The frame test

Pause any frame. It must pass for a still of a physical relief model filmed in late light. The sea is graded by depth (turquoise shelf, blue, deep ocean), never one flat blue. The land is raised tiles with clean walls and a darker foot in the water, never flat colour. Mountains are relief caught by the sun, not coloured patches. The far side goes into haze or space and the near edge goes soft. Everything drawn on the map is one amber light with a hot core, and the names are print on the map, never boxes. The place shown is the place named, and a route on the sea stays on the sea. A frame fails if it looks like a web map or a virtual globe someone would recognise (tiles, satellite or aerial pictures, roads, the pins and blue dot of a map app), if there is a second colour of light or a rainbow of country colours, if text sits in boxes or floats in 3D, if a route crosses land (canals excepted), or if a real company, ship or logo appears.

## Beside its neighbours

`satellite-briefing` looks straight down on an invented valley as a sensor recorded it, pinned to an analyst's board with marks in signal yellow; here the earth is the real one, seen at an angle as a lit model, and the marks are light on the sea. `comic-history` films a printed paper map from above with paper puppets, cards and pins; here there is no paper and nobody on stage, and the camera flies. `lidar-survey` shows the land as a cloud of measured points with no surfaces; here everything is solid stone and water. A transit diagram (`transit-map`) straightens routes into lines and stations, and an isometric infographic (`iso-infographic`) builds small worlds of blocks; here the true shape of the earth is the point. Take `map-explainer` when the story is where: a strait, a border, a route, a trade, a region.

## Palette

| Token | Value | Role |
| --- | --- | --- |
| `--ground` | `#070b10` | Space round the globe; the film's background and the colour of every exit |
| `--sea` | `#123b4b` | The open sea (the 3D sea runs `#2f6f72` over the shelf, `#123b4b`, `#0b2232` in the deep ocean) |
| `--land` | `#d8cbb0` | The land in the type's world (the tiles use five stone tones from `#c8b694` to `#dbccad`, by the atlas's map colouring, so neighbours differ a hair) |
| `--ink` | `#f1ebdf` | What is said, figures, names over the sea or the night |
| `--soft` | `#9fb0b2` | Sub lines, captions, measures, steps not yet reached |
| `--print` | `#3a3126` | Country names printed on the land |
| `--waters` | `#8fbcbd` | Names of seas |
| `--accent` | `#f4a53c` | The light: routes, lanes, arcs, rings, the risen country that matters, the `*accent*` word |
| `--hot` | `#fff3dc` | The core of the light, the dot of a capital |
| `--font` | Sofia Sans Condensed | What is said, figures, names of countries, seas and straits, stops |
| `--text` | Geist | Towns, sub lines |
| `--mono` | JetBrains Mono | Coordinates, measures, distances, sources |

Joints between tiles are `#121a1c`; town lights at night are `#ffc27a`; risen countries are a warm sand `#e3c79b`, the one that matters `#eea04a`. Keep one colour of light for everything drawn on: the amber means "look here" in the type and on the map alike.

## The medium, and how the kit makes it

- **The renderer.** `kit/engine.js` is this preset's own WebGL2 renderer (grown from data-sculpture's): meshes, dynamic meshes and instanced groups in three passes (the sky, the solid world, then light added on top); a vertex layout with position, normal, colour and alpha, roughness, kind, a coordinate across ribbons and flags (no shadow, unlit, no haze, rises with the tile); a 4× multisampled half-float frame; the sun's shadow map with a penumbra that widens with the distance to what casts it (close views only); focus blur with a lens shift for off-centre framing; bloom, a neutral tone curve, a grade and a fade to the ground. Every frame ends with a read of the pixels.
- **The sea, the land and the relief.** `kit/shaders.js`. A coast map (land cover, distance to the coast, distance inside a mountain range, deserts; global at 2048 × 1024, plus a finer window round the place) drives the sea's depth colours, the engraved water lines that close in at the shore and vanish where they would be finer than a pixel, the darker foot along the land, a sun glint broken by a slow swell in close views, and the sky in the water. The land takes its stone colour per country, a grain that follows the ground, warmer sand in the deserts and gentle rolling ground close in. The mountain ranges are Natural Earth's own polygons: their mass rises from the edges (seen from afar), folds run along them at middle distances and ridged noise takes over up close. All of it is drawn by the light alone; the tiles stay flat. Walls darken toward their foot and, far off, shade like the top so they do not flare in a low sun. Above the land come the haze, the atmosphere's rim, the night side's town lights, and light drawn on (a core and a halo across, drawn up to a point along its length with a bright head, pulses running along it).
- **The world.** `kit/globe.js`: `world(E, { box, cell, land, split })` lays the whole earth as one sheet on a half-degree grid coloured per country and, inside the box round the place, cuts each country as its own tile from a blurred cover by marching squares (flat top, a wall down to the sea, the joint where neighbours meet). A tile can rise (`tile.mesh.lift`) and take a tint; countries in `split` rise without their far islands. Also: lanes (`lane`: a soft band and a bright line along great circles), `ribbon`, `archPoints` and `faceRibbon` (arcs), `spot` (a disc of light), `townLights`, `hullGeo` and `standAt` (our own small hull, set on the sea), `wake`; the camera (`look` by place, range, tilt and heading; `between` flies two views along the great circle with the range on a log scale; `aim` puts the place at a point of the frame); `light` (the sun by azimuth and elevation at the place, the sky and the haze); `capOf` (the cap round a set of points).
- **The geography.** `kit/geo.js` decodes `kit/atlas.js` (country outlines, Natural Earth 1:50m by way of world-atlas, ISC) and `kit/earth.js` (Natural Earth populated places, rivers, lakes, mountain ranges and deserts, public domain), and holds German and English names of seas (`SEAS`) and of straits, canals and capes (`WAYS`). `where` reads what a user typed (a town, a strait or canal, a sea, a country, "Name lon lat" or a bare "lon lat"); `route`, `arc`, `circle`, `km`, `along` do the great-circle work.
- **The names.** `kit/labels.js`: `Names.place` sets every name from scratch each frame, the most important first, beside its point or centred on it, kept off the headings, panels and each other; a name that fits nowhere is left out. `namesIn` collects the countries, seas, straits and largest towns of a box, and names a country whose label point is out of view in the middle of its part in view.

## Light, sea and lens

The sun is low and warm, 14° to 36° above the horizon, from the west-south-west at the place, so the flanks of the ranges model and the walls of the tiles catch a line of light. Close views get a pool of light: the place looked at is fully lit and the edge of the frame falls to about 40 %, like a model under a lamp. Focus sits on the place; the blur grows toward the near edge and the horizon (blocks use 3 to 8). From space the sun stands to one side, so the day line crosses the globe and the towns' lights come on in the dark half; the atmosphere is a thin blue rim on the lit limb. Keep the sea darker than the land everywhere: the light drawn on it needs the dark to glow.

## Geography and data

- All outlines come from the kit's Natural Earth data. At 1:50m small islands and narrow straits are simplified away: at Hormuz the Musandam peninsula is coarse and the small islands are missing. Shoot such places from the title's height (about 1,500 km), and make close-ups (the place block, 500 km) where the outline holds; its default is the Strait of Dover.
- A route on the sea must stay on the sea. Give it its sea points as bare "lon lat" at every cape and strait (the defaults show how: the East China Sea, Malacca, Sri Lanka, Bab al-Mandab, the Gulf of Suez, Gibraltar, Finisterre, Ushant), and check new ones by sampling the route every 10 km against the country outlines (`G.inCountry`).
- Lanes and routes are schematic and the source line says so. Figures come from public statistics with a source; no real company, port operator, ship or brand in the data or on the map, and no flags.
- Names follow the film's language (German or English) from the kit's lists; a name typed into a prop is used as typed.

## Type

What is said is Sofia Sans Condensed, heavy and tight, top left in wide frames and at the top in tall ones, with a shade behind it where it sits over the map. The kicker is spaced capitals in the light's colour after a short line of light. On the map, countries are spaced capitals printed dark on the stone (in ink with a dark halo when they lie over the sea or the night), seas are wider-spaced capitals in pale teal, straits and canals are spaced capitals in ink, towns are Geist with a dot (a ringed dot for capitals), the stops of a route are numbers in amber discs. Measures, coordinates and distances are in the mono. Sizes are in units of 1 % of the short side, so 16:9, 9:16 and 1:1 share one scale; nothing on the map is smaller than 1.2 units.

## Motion

The camera is never quite still: it turns a little round the place or drifts with the earth, and it moves along great circles with the range on a log scale, so a dive feels like falling, not zooming. Light draws on with an ease and then pulses run along it at a steady pace; the head of a line being drawn is brighter. Countries rise on a spring one after the other. Names fade in when what they name appears. A followed route eases off at both ends, and the camera rides a little ahead of its head, smoothed over a stretch of the route. Exits fade to the ground colour (`out`). No cuts inside a block, no spins, no motion blur.

## Blocks

| Block | Use it for | Props |
| --- | --- | --- |
| `scenes/title.html` | The opening: the earth turning in space with the day line and the night's town lights, then a dive to the place; the lanes through it draw on and the place is named | `title`, `kicker`, `place`, `caption`, `lanes`, `label`, `out` |
| `blocks/statement.html` | One sentence beside the globe from space, its night half toward the words, the towns lit | `text`, `kicker`, `source`, `place`, `out` |
| `blocks/number.html` | A figure about a region: a ring of light spreads over the globe to a radius in km, the countries inside light up, the figure counts | `kicker`, `value`, `decimals`, `unit`, `label`, `center`, `radius`, `start`, `spread`, `out` |
| `blocks/steps.html` | A route in steps: drawn stop by stop with the camera riding along; numbered stops on the map and in a list with each leg, the distance so far counting | `kicker`, `title`, `stops`, `start`, `travel`, `totalLabel`, `note`, `out` |
| `blocks/chart.html` | Up to twelve countries rising as prisms as tall as their values, one after the other, value and name over each; the largest (or the chosen one) in the light's colour | `kicker`, `title`, `countries`, `values`, `unit`, `decimals`, `highlight`, `note`, `start`, `beat`, `out` |
| `blocks/flows.html` | Signature: arcs of light from one place to up to ten, as wide as what they carry, drawn one after another; a legend with bars; ends round the globe's edge are named where their arc leaves | `kicker`, `title`, `from`, `to`, `values`, `unit`, `note`, `start`, `beat`, `out` |
| `blocks/place.html` | A place up close: raised coasts in a low sun, shipping lanes in light with ships and wakes, the names of countries, seas and towns, a measured distance in km and nautical miles | `kicker`, `title`, `place`, `range`, `tilt`, `heading`, `lanes`, `ships`, `measure`, `measureLabel`, `source`, `out` |
| `blocks/outro.html` | The end: the camera pulls back until the whole earth hangs in space with the sea routes glowing on it; the closing line under it, the credit at the foot | `kicker`, `text`, `credit`, `place`, `routes`, `out` |

Give a block 5 to 7 s; the route needs `start` plus `travel` plus a second or two (11 s by default). Places, stops and ends are typed as names ("Singapur", "Straße von Hormus", "Sueskanal", "Mittelmeer", "Deutschland") or as "lon lat". Pass the same sea routes to the steps block and the outro, so the film ends on the way it told. Copy a block into `scenes/` and change it freely: a scene builds its world once per format in `bySize` (it is the heavy part), sets the camera and the light, moves its light and names every frame and calls `E.render()`.

## Kit

| File | What it holds |
| --- | --- |
| `kit/engine.js` | `Engine` (meshes, `dynamic`, `instances`, camera and lens, sun and shadow, environment, grade, `render`, `project`), `STRIDE` |
| `kit/shaders.js` | The sea, the land and its relief, light drawn on, the atmosphere, the sky and the night; focus blur, bloom, the final grade |
| `kit/globe.js` | `world`, `cover`, `coastMap`, `LAND`, `ribbon`, `lane`, `wake`, `archPoints`, `faceRibbon`, `spot`, `townLights`, `hullGeo`, `cylinderGeo`, `standAt`, `look`, `between`, `aim`, `light`, `capOf`, `shoot`, `inSight`, `facing`, `parsePts`, `xyz`, `frameAt`, `R`, `KM` |
| `kit/geo.js` | `countries`, `find`, `nameOf`, `mainBox`, `places`, `placeName`, `rivers`, `lakes`, `regions`, `lines`, `SEAS`, `WAYS`, `where`, `whereList`, `unit`, `lonLat`, `km`, `arc`, `route`, `circle`, `lengths`, `along`, `inCountry` |
| `kit/labels.js` | `Names` (`place`), `namesIn` |
| `kit/atlas.js`, `kit/land.js` | Country outlines (Natural Earth 1:50m by way of world-atlas, ISC; licence in the head of `atlas.js`) and their decoder |
| `kit/earth.js` | Natural Earth populated places, rivers, lakes, mountain ranges and deserts, simplified and packed (public domain) |
| `kit/m.js` | Vectors and matrices, easing, springs, hashes and noise, colour |
| `kit/kit.js` | `fontsReady` (Sofia Sans Condensed, Geist, JetBrains Mono), `bySize`, `between`, `ease`, `splitWords`, `revealWords`, `fitText`, `escapeHtml`, `count` |
| `kit/theme.css` | The Sofia Sans Condensed faces, tokens, `.line`, `.title`, `.kicker`, `.figure`, `.callout`, `.source`, `.scrim`, the names on the map (`.name.country`, `.sea`, `.town`, `.way`, `.flow`, `.prism`, `.stop`) |

## Don't

- No web map or virtual globe look: no map tiles, no satellite or aerial pictures, no road network, no pins, markers or blue dot of a map app, no compass rose of a known product. The earth is built from outlines; nothing is photographed.
- Not the look of a known live wind or weather map: no fields of particle streaks over the globe.
- No second colour of light, no rainbow choropleth, no gradient-filled countries, no glossy or floating 3D text.
- No route over land (canals excepted), no wrong coordinates, no borders drawn where none are.
- No real company, ship, port operator, flag or logo; schematic lanes are labelled as schematic.
- No fast spins, no whip pans, no cuts inside a block, no motion blur, no camera shake.

## Pitfalls

- Light and dark bands ran across the walls of risen countries. The "rises with the tile" flag differs between the foot and the top of a wall, and the flags were interpolated with it, so the shader read "unlit" and "no shadow" in stripes. The flags now leave the vertex shader without that bit.
- A thin dark seam ran round the box of detailed tiles where they met the global sheet; the box now overlaps the sheet by three quarters of a degree and the tiles stand a hair higher.
- Coarse walls far off flared white in the low sun; far off, walls now shade like the top. A big sun glint showed on the globe from space; the glint now only shows close in.
- The relief looked like blobs, then like a fingerprint (lines of equal distance inside a range, every 14 km, seen too close). The folds now only show at middle distances, the ridged noise is larger and softer, and the mass of a range rises from its edges.
- In the chart, islands far from a country's main land rose as thin pillars; a listed country now rises without its far islands. The prisms first scaled with the camera's distance and grew into towers in 9:16; they now scale with the map.
- The towns' lights showed as crescents along the coasts: they lay under the land tiles. They now lie above them.
- Long arcs looped high over the pole; an arc's height is capped at 1,500 km.
- In the flows block the view was centred on the cap of all ends, which put the start on the globe's edge. The camera now stands over the start and leans toward the ends; an end out of sight is named where its arc leaves the frame, with an arrow.
- Countries whose label point lay outside a close view went unnamed (France and England at Dover); they are now named in the middle of their part in view.
- The default route first crossed China, Johor, Sinai, Sicily, Tunisia and the whole of Iberia; it now has its sea points, checked every 10 km.

## Lineage

Inspired by the 3D Map Explainer style of Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar); no text, picture or film of it is reused, and no code is adapted from it.
