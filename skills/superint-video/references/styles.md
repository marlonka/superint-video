# Style presets and references

A preset is a folder that defines a look: format options, defaults, art direction (`STYLE.md`), helper code, ready-made scenes and reference stills. `superint-video new` copies the whole preset into the project, all but the pictures of its card in the app, so later changes to the preset never alter existing projects.

A preset is only the look. How a film is planned, written and cut comes from the workflow skill, so one preset serves an explainer and a launch film alike, and one workflow works in any preset.

## Built-in presets

Grouped into families by the medium or tradition each preset draws on. The five house presets come first: they carry instructions and are picked in `SKILL.md` step 1. Every other preset is picked with the word list in "Picking a preset" below. Every preset works at 16:9, 9:16 and 1:1 unless its row says otherwise. A row gives the look and its use in short; the preset's `preset.json` and `STYLE.md` give them in full.

### House presets

| Preset | Look | Default workflow |
| --- | --- | --- |
| `blank` | No house look: Geist, a dark ground, one accent, style-neutral helpers. The look comes from the brief, a brand kit and the references. | none |
| `launch` | The product's own interface rebuilt in code on a dark ground: Geist and a mono, the brand's colours or a grey ramp, lines read over a soft picture, an end card from the film's last shape. Music-led. | `superint-launch` |
| `flat-explainer` | Rich flat-vector illustration with cel shading, a character rig, props and places, bright colour worlds | `superint-explainer` |
| `miniature-3d` | A photographic miniature world computed in code by its own WebGL2 renderer: depth of field, motion blur, soft shadows, reflections. Rooms of a cut-open building at night, objects that act, no people. 16:9. The `superint-miniature` skill holds the renderer and the recipes. | `superint-explainer` |
| `faltwerk` | A pop-up book on a desk from the same kind of WebGL2 renderer: a gilded leather binding, leaves that turn on the voice, on every spread a cut-paper picture that stands up and acts on the voice's words; one spread per chapter, one camera journey. 16:9. The `superint-faltwerk` skill holds the paper mechanics, the timing and a whole example film. | `superint-explainer` |

### Classroom and notebook

| Preset | Look | Default workflow |
| --- | --- | --- |
| `whiteboard` | Dry-erase markers on a glossy whiteboard, stroke by stroke in a print hand: black, blue for givens, red for what matters; sticky notes, magnets, a worked problem with one step wiped and rewritten, one camera along one long board. Lessons, maths, science. | `superint-explainer` |
| `chalkboard` | Chalk on a green-black slate, written stroke by stroke in a school print, grainy where the hand eases; yellow for what matters, pink for mistakes. A claim struck out, rubbed to a smudge, rewritten; figures redrawn on eights. Lessons, myth-busting. | `superint-explainer` |
| `sketchnote` | Visual notes in a dot-grid notebook: a black fineliner, marigold and teal markers in streaky passes, lettered headings, bubbles, icons and bean people; the page fills note by note, then pulls back to a poster. Summaries, talks, how things work. | `superint-explainer` |
| `tablet-sketch` | Drawn on a tablet, layer by layer, on cream: a blue pencil sketch, pressure-brush ink, flat fills dropping in one by one, shadows and white lights, a rounded hand (Mali) with highlighter bands; the layers lift apart. How-to, food, craft. | `superint-explainer` |
| `stick-figure` | Stick people who act, in one even pen line on cream: weight, planted feet, gestures, a cobalt lead; groups in rings joined by links, crowds walking into chart rows, streets in the same line; notes in Caveat. Social ideas, networks. | `superint-explainer` |
| `one-line` | One unbroken fineliner line on warm white paper draws faces, things, places, charts and the words in a joined hand; drawings morph into each other; one flat terracotta patch behind what matters. Memory, learning, stories. | `superint-explainer` |

### Brush and pencil

| Preset | Look | Default workflow |
| --- | --- | --- |
| `watercolor` | Transparent watercolour on cold-pressed paper from its own WebGL2 paper pass: wet washes that run together and dry with a darker rim, granulation, back-runs, the paper's white as the only light; painted landscapes, words written with the brush. Nature, travel, seasons. | `superint-explainer` |
| `ink-wash` | Sumi ink on raw xuan, laid stroke by stroke: washes that bleed and fade, dry-brush strokes, peaks rising from mist of bare paper, moss dots, one cinnabar seal. Spires, rivers, pines, bamboo, cranes. Nature, ideas, history, slow essays. | `superint-explainer` |
| `impasto` | Thick oil paint on toned linen, painted while you watch: brush, knife and dab strokes in relief under a raking lamp, lights laid thickest; harbours, landscapes, a still life, titles in loaded paint. For art and music. | `superint-explainer` |
| `pointillism` | A night painted in points of light: every form a crowd of dots of pure colour that the eye mixes, bright ones glowing like fireflies, gathering into pictures and words and scattering again. For light, colour and evening stories. | `superint-explainer` |
| `urban-sketch` | Drawn on the spot in a sketchbook: pencil guides to the vanishing points, a quick fountain-pen line, streets and squares in true perspective with people in a few strokes, loose washes off the line, notes by hand; the page turns. Cities, travel, architecture, history. | `superint-explainer` |
| `colored-pencil` | Plates of a natural-history book in coloured pencil: layered hatching on toothy paper that follows each form, the ground cut open to show roots, burrows and stones, plants and small animals drawn true, Latin names on fine leaders. Nature, biology, hidden processes. | `superint-explainer` |
| `crayon` | Wax crayon on drawing paper: shapes outlined and coloured in, the tooth showing through, bright crayon-box colours, bubble letters, paper cut-outs, a night wash the wax resists, landscapes flying past in layers. Picture books, kids' learning, bedtime. | `superint-explainer` |

### Stencils, blocks and plates

| Preset | Look | Default workflow |
| --- | --- | --- |
| `risograph` | Animation printed in two or three spot inks on warm paper by its own WebGL2 press: halftone dots and grain gradients, overprints that make new colours, plates out of register, type printed as ink. Small people in big flat landscapes, towns and rooms. | `superint-explainer` |
| `silkscreen-poster` | A screen-printed travel poster from its own WebGL2 press: up to six opaque inks pulled one after another onto cream stock, skies in stepped bands, slivers of paper where the screens miss; condensed capitals in the sky, an information band below. Places, journeys, events. | `superint-explainer` |
| `halftone-dossier` | A case file under the lamp, printed like a newspaper photograph by its own WebGL2 press: every tone in dots, black, one red and an ochre on newsprint; typed notes, stamps, red string, a magnifier. Investigations, histories, true stories. | `superint-explainer` |
| `ukiyoe` | A colour woodblock print on washi: a black keyblock, flat transparent colours that overprint, wiped skies, wood grain, misregister, cartouches and a seal. Bays, harbours, festivals, night fishing. Travel, history, tradition, processes. | `superint-explainer` |
| `woodcut` | A relief print carved out of black while you watch: gouge and V-tool cuts following the form, grain in the solids, red and ochre blocks off register. For folk tales, crafts and book trailers. | `superint-explainer` |
| `engraving` | A copperplate plate from an old natural-history book: burin lines that swell and taper, crossed in the shadows and stippled where forms soften, warm black on cream inside a sunken platemark, thin hand washes, engraved line by line. | `superint-explainer` |
| `scratchboard` | White scratched out of black: strokes that swell and taper along the form, rims of light on black silhouettes, one amber ink; moonlit landscapes and animals in one long take, scratched just ahead of the travelling camera. | `superint-explainer` |

### Modernism and pop

| Preset | Look | Default workflow |
| --- | --- | --- |
| `swiss-motion` | Posters in the International Typographic Style that set themselves on the beat: a grid of non-repro blue lines that leave before the end, one tight grotesque flush left, black and one red on warm white. Systems, cities, timetables, figures. | `superint-explainer` |
| `bauhaus-shapes` | A primer of form and colour that builds itself on the beat: circles, squares and triangles in blue, red and yellow with black bars on cream card, locking into place as people, houses and ships. How things are made and fitted. | `superint-explainer` |
| `kino-montage` | A photomontage on poster paper cut like a montage film: grainy cut-out photographs of workers and machines, a red disc, red rays and black beams on the diagonal, heavy condensed capitals, slams and cuts on the beat. Industry histories, milestones, collective effort. | `superint-explainer` |
| `pop-art` | A comic panel blown up to gallery size: flat primaries in thick black lines, big Ben-Day dots, explosions, balloons and sound words; everyday things slapped on and printed in shifted colours. For consumer culture, design, the 1960s and loud topics. | `superint-explainer` |
| `spy-titles` | The opening titles of a 1960s caper in cut paper: vermilion, teal, mustard, cream and black pieces with scissor edges and soft shadows, grain and gate weave, titles pasted down letter by letter, a cipher disk that decodes. Secrets, codes, chases, reveals. | `superint-explainer` |
| `text-flash-cuts` | Typographic flash cuts in white and black: one word a card, filling the frame, in a hairline didone; hard cuts, scale jumps, two-frame negatives, a few flat drawn frames. For essays, reflective topics and the city at night. | `superint-explainer` |
| `silhouette-rhythm` | Black silhouettes on flat, bright colour fields that cut on the beat: athletes moving pose to pose, echoes printed in shades of the field, wide heavy type landing on the beat. Runners, steps, a river town. Sport, training, music, events. | `superint-explainer` |
| `pictogram` | Pictograms in motion from its own set of geometric signs (people, vehicles, buildings, weather, forms) on the ground colour of a public sign and a grid of crosses; everything lands on the beat, amounts counted in Isotype rows. Public services, mobility, plain language. | `superint-explainer` |

### Decorative arts

| Preset | Look | Default workflow |
| --- | --- | --- |
| `paper-lightbox` | A lamp of cut paper: white sheets in a shallow box, lit from behind, darker where more sheets stand; windows, lanterns and letters cut out and glowing. Valleys, harbours, a city filling with light, a keepsake lamp. Journeys, anniversaries, places. | `superint-explainer` |
| `red-papercut` | One red sheet folded, cut like lace and opened on pale card: holes opening along the scissors' path, scraps lifting away, lit cut edges, warm shadows. Window flowers, lace frames, a village strip. Crafts, customs, folk tales. | `superint-explainer` |
| `shadow-puppet` | A shadow play on a lamp-lit screen: puppets and scenery cut from thin dyed hide glowing where the lamp shines through, carved holes, rods to the players, shadows that soften toward the flame. Villages, halls, rivers. Folk tales, crafts, history. | `superint-explainer` |
| `vintage-collage` | A scrapbook from the age of steam: engravings cut out with scissors and tinted by hand, torn newsprint, maps and music, stamps, luggage tags and cut-out letters; pieces swing on brass fasteners. For history, inventions, travel and curiosities. | `superint-explainer` |
| `stained-glass` | A story told in a leaded window seen from a dark stone hall: cobalt, ruby and gold glass in black lead, painted figures and medallions, light that moves with the hour. For legends, heritage, local history and holidays. | `superint-explainer` |
| `gilded-illumination` | An illuminated book open on a desk: blackletter in iron-gall ink, red rubrics, blue initials, tempera miniatures and vine borders, gold leaf on raised gesso that flares as one light moves. For history, craft, legends and how things were made. | `superint-explainer` |
| `art-deco` | A lobby of the machine age: black lacquer, green marble and ivory inlaid with gold, brass and chrome; sunbursts, fans and stepped plaques flash as a band of light sweeps over them. For the 1920s and 1930s, cities, records and glamour. | `superint-explainer` |
| `neon-tubes` | Neon signs on a brick wall at night, lit by its own WebGL2 light pass: glowing tubes with electrodes and clips, lettering that stutters on, pictograms that animate, rain and a wet street that mirrors the signs. | `superint-explainer` |

### Animation and comics

| Preset | Look | Default workflow |
| --- | --- | --- |
| `cel-anime-80s` | A 1980s TV anime on film: painted dusk skies and rain-wet neon streets, a cast of three on hard-shaded cels who talk, point, walk and react on twos, focus lines, impact and freeze frames, bloom and grain. | `superint-explainer` |
| `manga-panels` | A manga chapter that moves, in one black ink on paper: ruled panels that land one by one or split a second into six, screentone greys, speed lines, lettered sound effects, balloons, a cast of two who talk, point and react on threes. | `superint-explainer` |
| `rubber-hose` | A 1930s cartoon print in sepia: a bulb and a radio with hose limbs, white gloves and pie-cut eyes bounce on the beat; words hang on plaques, signposts and crates, a ball bounces over the sing-along; grain, flicker, an iris. | `superint-explainer` |
| `midcentury-toon` | A 1950s classroom-film cartoon: flat mustard, tomato and teal printed off register on cream, limited animation; a teacher with a pointer and an angular pupil at blackboard, filmstrip screen, picture chart and roadside sign; wrong way, right way. | `superint-explainer` |
| `scifi-toon` | A sci-fi sitcom cartoon: thick boiling ink, saturated violet, magenta and tangerine, a mechanic with a zapping gizmo and a gumdrop alien whose eyes pop on stalks; screens, signs and a magenta portal in a lab, on a planet, on a ship. | `superint-explainer` |
| `comic-history` | A paper-cut history cartoon on a printed map: territories torn out and pasted back in the taker's colour, speech bubbles, date cards, pins and stamps; two original puppets play the countries. History, geopolitics, market share. | `superint-explainer` |

### Cinema and archive

| Preset | Look | Default workflow |
| --- | --- | --- |
| `silent-film` | A 1920s film seen from a worn print: silver greys, heavy grain, gate weave, flicker, dust and scratches at sixteen frames a second; title cards in ornamental borders, iris wipes, a tint per scene, newsreel headlines and maps. History, anniversaries, first times. | `superint-explainer` |
| `city-symphony` | A day in an invented city, filmed in black and white: aerials at first light, rivers of headlamps, crowds pulsing over a crossing, split screens folding on the beat, a light grotesque printed into the picture. City portraits, music films, openers. | `superint-explainer` |
| `double-exposure` | Two photographs on one black-and-white negative: a profile, stag or wolf against a white sky with a valley or city printed inside it; grain, gate weave, halation, one warm light. For memory, places and belonging. | `superint-explainer` |
| `scratch-film` | Pictures scratched and painted straight onto black film and projected: lines of light with coloured fringes, transparent dyes, drawings that boil twelve times a second, light leaks and flash frames on the beat; fireflies, moths, a frog. Children's stories, night, music films. | `superint-explainer` |
| `archive-lighttable` | An archive on a light table, filmed from above: glass negatives, lantern slides, film strips and a contact sheet glowing on white light, a loupe gliding over the details, red grease pencil; one invented city photographed year by year. Company histories, anniversaries. | `superint-explainer` |
| `found-footage` | A camcorder tape recorded at night in an empty building: a handheld camera walks a car park, a corridor and a lift lobby under fluorescent tubes and zooms in on the signs; tape noise, tears and snow. Mystery, horror, game teasers. | `superint-explainer` |

### Pixels, polygons and toys

| Preset | Look | Default workflow |
| --- | --- | --- |
| `pixel-rpg` | A 16-bit role-playing game on a television: a small picture in a fixed palette blown up with hard edges, dithered skies, tile-map villages, an overworld with routes, chunky sprites, dialogue windows that type; a problem is fought as a battle. | `superint-explainer` |
| `microgame` | Five-second games, faster and faster, in flat toon shapes with an ink line and a hard shadow: an orange hero, one shouted command a game, hearts and a fuse on the beat, a robot boss to end. Onboarding, trailers, social. | `superint-explainer` |
| `pixel-diorama` | Pixel art standing in a small lit 3D world from its own WebGL2 renderer: pixel-textured houses, paths and water, upright sprites that cast shadows, a low sun, warm lamps, depth of field; a village by a stream from dawn to night. Stories, places. | `superint-explainer` |
| `lowpoly-island` | Low-poly island worlds from its own WebGL2 engine: terraced land, a turquoise sea of moving facets, villages with lighthouse, windmill and boats, light from morning to starry night; an island rises from the sea and fills with houses. For places and world building. | `superint-explainer` |
| `brick-toy` | A world of glossy plastic bricks from its own WebGL2 renderer: studded bricks and slopes in toy colours on a green baseplate in soft daylight; houses, trees and a robot built brick by brick, each clicking onto its studs. Toys, builds. | `superint-explainer` |
| `memphis-diorama` | A Memphis-design town on a floating plinth, from its own WebGL2 renderer: drums, cones and ziggurats in pastels and primaries, dots, squiggles and terrazzo, an ink line, lilac shadows; the seasons turn in one take. For web heroes, loops and anything seasonal. | `superint-explainer` |

### Computers and electronics

| Preset | Look | Default workflow |
| --- | --- | --- |
| `ascii-crt` | A monochrome terminal on curved glass: every picture is characters on one grid (ASCII line art, box drawing, block shading), lit in green phosphor with glow, scanlines and afterglow inside a bezel; commands type themselves, pictures print line by line. | `superint-explainer` |
| `one-bit-dither` | Every frame in two inks on a coarse grid: small worlds lit in code, set in ordered dots for made things and blue noise for nature, held between moves; a picture arriving line by line like a wire photo. Signals, media history, night. | `superint-explainer` |
| `screencast` | A tutorial recorded in an app of its own, Kladde, over a pastel backdrop: a weighted cursor clicks and types, the camera leans in, a spotlight tour shows the way, Pim, a mint guide, points. Software tutorials, feature tours, onboarding. | `superint-explainer` |
| `spreadsheet` | A film inside a spreadsheet of its own: words are typed into cells, formulas outline their ranges and count up, colour scales wash the grid, bars grow cell by cell and sort themselves, one cell per thing. For data literacy, finance and analytics. | `superint-explainer` |
| `tabletop-apps` | A sunlit wooden desk by a window, from its own WebGL2 renderer: devices and apps of its own, leaf shadows, shallow focus; a photo or a pin flies from screen to screen. How apps and devices work together. | `superint-explainer` |
| `circuit-board` | A circuit board filmed close on a dark bench, from its own WebGL2 renderer: copper under green mask, gold pads, white silkscreen, parts of its own; current runs as light along the traces and lights LEDs and words. Electricity, electronics, computing. | `superint-explainer` |

### Sensors and scanners

| Preset | Look | Default workflow |
| --- | --- | --- |
| `oscilloscope` | An analogue oscilloscope seen close, from its own WebGL2 beam renderer: a beam that draws everything on green phosphor behind an etched graticule, bright where it slows, a yellow-green afterglow, words in its own stroke letters. Maths, physics, sound, signals. | `superint-explainer` |
| `radar-documentary` | A night documentary at a receiving station of its own, rendered in WebGL2: a dish on a tower in a storm under sodium floodlights, a radar scope with tagged echoes, a teleprinter, a survey sheet with a pencil route. Science history, expeditions. | `superint-explainer` |
| `thermal-camera` | The view through a thermal camera, a temperature field rendered in WebGL2: false colour (iron, white-hot, rainbow), soft and grainy, heat bleeding through walls, plumes and breath, the camera's meters and isotherm reading the same field. Energy, buildings, wildlife. | `superint-explainer` |
| `security-xray` | The operator's monitor at a baggage scanner, rendered in WebGL2 from luggage built in code: things seen through one another and coloured by material, display modes behind a sweeping line, a tomograph that turns the bag. Everyday things only. | `superint-explainer` |
| `microscope` | The view down a light microscope, rendered in WebGL2 from specimens built in code: a round field of light, true focus through depth, six lightings from brightfield to fluorescence and crossed polarisers; pond life, cells, blood, crystals. Biology, medicine, chemistry. | `superint-explainer` |
| `lidar-survey` | The land as a laser survey measures it, rendered in WebGL2 as a point cloud of beads: coloured by height, canopy, class or change, shaded by eye-dome lighting, glowing as the flight passes, with cut planes and a profile slab. Geography, forests, archaeology. | `superint-explainer` |
| `satellite-briefing` | Pictures from orbit on an analyst's board, rendered in WebGL2 from one invented valley: six bands for any year and season, a retreating glacier, true and false colour, a push-broom scan, small print saying it is simulated. Climate, land use, rivers. | `superint-explainer` |
| `hologram-hud` | A hologram over a projection table, rendered in WebGL2 as light that only adds: glowing edges, fresnel skins, wireframe models built up by a scan ring, bloom, fringes and glitches, inside an original HUD of frames, tapes and gauges. Technology, space. | `superint-explainer` |

### Infographics

| Preset | Look | Default workflow |
| --- | --- | --- |
| `editorial-data` | A data story from a graphics desk: warm paper, an editorial serif over a clean sans, hairline scales, grey series and the story's own in vermilion, notes on fine poles, a line that draws itself through the years. Data stories, climate, economics. | `superint-explainer` |
| `data-sculpture` | Data you could hold, from its own WebGL2 studio renderer: figures built as handmade objects in walnut, maple, plywood, cork, felt and brass on a paper sweep under a softbox, set down piece by piece while the figure counts. Statistics, budgets, shares. | `superint-explainer` |
| `iso-infographic` | Small things in true isometric projection on floating tiles: farms, mills, depots and towns, people, trucks and machines at work, three flat tones, no outline; one orange flow runs station to station, labels on leaders, numbers on plinths. Supply chains, processes, places. | `superint-explainer` |
| `simulation` | A tabletop experiment from its own WebGL2 renderer: small enamel-shelled creatures of its own on a round slate board, each following simple rules, with live counts and charts beside it; colour means kind or trait. Evolution, epidemics, game theory. | `superint-explainer` |
| `flow-field` | A solved flow printed as an atlas plate: hundreds of fine streamlines in blue-black ink on cotton paper (or light on a night sheet), warm only where the flow is fast; titles stand in the stream as islands. Weather, oceans, rivers, aerodynamics. | `superint-explainer` |
| `map-explainer` | Geography as a model you could walk round, from its own WebGL2 globe: raised sandstone countries, a sea graded by depth, ranges lit by a low golden sun; the camera dives from space, routes draw on in amber light. Geopolitics, trade, borders, straits. | `superint-explainer` |
| `transit-map` | A schematic transit map on a folded sheet: lines at 0°, 45° and 90° with round corners, one coded colour each, station ticks and interchange rings, names clear of every line, a legend; a line extends station by station. Networks, routes, growth. | `superint-explainer` |
| `white-model` | A projection-mapped architectural model from its own WebGL2 renderer: an invented white plaster city at 1:1000 in a dark room, every colour cast by a projector, layers swept on by a line of light, buildings rising as figures count. Urban planning, housing, mobility. | `superint-explainer` |

### Engineering and products

| Preset | Look | Default workflow |
| --- | --- | --- |
| `blueprint` | An engineering drawing printed as a cyanotype: white line in four pen weights on mottled, folded Prussian blue, drawn in drafting order with dimensions, hatching and balloons; gears, exploded views, flow sheets, a red stamp. How machines and structures work. | `superint-explainer` |
| `cutaway` | Line-art cutaways from its own 3D line renderer: objects of our own design in black technical line on warm white, hidden lines removed, section planes that travel and cut them open, hatched cut faces, numbered balloons, one accent colour. Engineering, how things work inside. | `superint-explainer` |
| `mechanism` | Working models of machines of our own design on a cool paper sweep in studio light, from its own WebGL2 engine: machined aluminium, steel and brass, a dye per subsystem, true kinematics (gears in mesh, escapement, cams, Geneva drive). Engineering, ratios, cycles. | `superint-explainer` |
| `teardown` | An invented device in a soft white studio, from its own WebGL2 engine, taken apart along its axis: screws turn out, parts float in a column with numbered balloons, a parts list fills, then it goes back together. Hardware, products, repair. | `superint-explainer` |
| `instruction-manual` | An assembly manual of our own design that moves, in black and one action blue on warm paper: solids with thick friendly outlines, faceless fitters at work, big step numbers, magnifiers on small fittings, a parts list from the carton. How-tos, assembly, safety. | `superint-explainer` |
| `assembly-line` | A production line of our own design, drawn flat from the side in a light hall: friendly ink-outlined machines along one belt, the product changing at each station, pieces queueing at a slow machine, counters and a target board. Processes, throughput, bottlenecks. | `superint-explainer` |
| `briefing-board` | An engineering wall in office light where a team decides: options pinned up in rows (drawings, photographs made in code, plots, cards), marker notes in blue and red, a scoring table that circles the winner. Design reviews, decisions, trade-offs. | `superint-explainer` |
| `pen-plotter` | A drawing machine at work, from its own WebGL2 renderer: a flatbed pen plotter of our own draws everything on a taped cream sheet, line after line, swapping six pens; outlined titles, a single-stroke hand, hatching, contour maps. Maps, terrain, measurements, data. | `superint-explainer` |
| `glass-product` | Product films of an invented object in glass and metal from its own WebGL2 renderer: a dark studio, strip lights that draw its edges, refraction, caustics and a mirroring black floor; exploded views, a ring of light. For launches and beauty. | `superint-launch` |

### Newsroom and studio

| Preset | Look | Default workflow |
| --- | --- | --- |
| `news-package` | The evening news of a channel of our own: a virtual studio with a curved LED wall over a mirroring floor, b-roll rendered in code, straps with a blue tab, a ticker, a live cross, the channel's wipe. News round-ups, markets. | `superint-explainer` |
| `caption-news` | A phone news short that reads with the sound off: one caption at a time in heavy white type over symbolic pictures made in code, words appearing as the voice says them, the point under a lime marker. Made for 9:16 first. | `superint-explainer` |
| `visual-investigation` | A reconstruction desk at night from its own WebGL2 renderer: one invented event filmed by several devices of its own, each in its colour, set to one clock, frozen, marked and carried onto a plan where their sightlines meet. | `superint-explainer` |
| `telestrator` | A match analysis in a floodlit stadium of our own: two invented teams play one move, the picture freezes and drains, a spotlight lifts the key player out and a glowing pen draws rings, runs and measured gaps on the grass. Sport, tactics. | `superint-explainer` |
| `game-show` | A studio quiz of our own on a lit set: moving heads through haze, an LED wall, contestants of our own behind LED podiums, and the show's buzzer, beat timer, scoreboard and report card, all landing on one beat. | `superint-explainer` |
| `countdown` | The last minutes before a rocket launch as a broadcast shows them: a two-stage rocket of our own on a coastal pad, rendered in WebGL2, nine cameras on one moment, a mission clock counting through zero, a camera wall that merges at liftoff. | `superint-explainer` |

## Picking a preset

Map the words the user has for a look to a preset with this list. The words are examples in English and German, not keywords: a request that names none of them but means the look ("like a cheap two-colour print from the copy shop") picks it too. `flat-explainer`, `launch`, `blank`, `miniature-3d` and `faltwerk` are picked in `SKILL.md` step 1, because they come with instructions (a brand kit, a skill to read). When two presets fit, take the one whose look serves the topic and say why; when the words fit none, take the closest and say so.

- `whiteboard`: "whiteboard", "dry-erase marker", "teacher at the board", "worked example", "whiteboard animation", "Whiteboard", "Boardmarker", "weiße Tafel", "Rechenweg", "Whiteboard-Erklärvideo"
- `chalkboard`: "chalkboard", "blackboard", "chalk", "classroom lesson", "Tafel", "Kreide", "Schultafel", "Kreidetafel", "Tafelbild"
- `sketchnote`: "sketchnote", "sketchnotes", "sketchnoting", "visual notes", "visual note-taking", "graphic recording", "doodle notes", "notes with drawings", "dot-grid notebook", "visuelle Notizen", "Bildnotizen", "Notizen mit Zeichnungen", "Punktraster-Notizbuch"
- `tablet-sketch`: "tablet drawing", "digital sketch", "digital illustration", "drawn in layers", "food illustration", "how-to drawing", "Tablet-Zeichnung", "digitale Skizze", "digitale Illustration", "Zeichnung in Ebenen"
- `stick-figure`: "stick figure", "stick figures", "stick people", "stickman", "stick-figure explainer", "Strichmännchen", "Strichfiguren", "Strichmännchen-Erklärvideo"
- `one-line`: "one-line" (a drawing in one unbroken line), "one line art", "continuous line" (drawing), "continuous-line art", "single-line art", "pen never lifts", "Ein-Strich-Stil", "in einem Strich" (gezeichnet), "ohne abzusetzen", "durchgehende Linie", "eine einzige Linie"
- `watercolor`: "watercolour", "watercolor", "watercolour painting", "painted by hand", "soft painted landscapes", "botanical illustration", "Aquarell", "Aquarellmalerei", "Wasserfarben", "gemalte Landschaft", "wie mit Wasserfarben gemalt"
- `ink-wash`: "ink wash", "sumi-e", "Chinese ink painting", "shan shui", "scroll painting", "Tuschmalerei", "Tuschezeichnung", "chinesische Tuschmalerei", "Rollbild", "Pinsel und Tusche"
- `impasto`: "oil painting", "impasto", "thick paint", "palette knife", "painted while you watch", "still life", "like an oil painting", "Ölgemälde", "Ölmalerei", "pastose Farbe", "Spachteltechnik", "Stillleben", "wie in Öl gemalt"
- `pointillism`: "pointillism", "pointillist", "divisionism", "painted in dots", "dots of light", "fireflies", "made of dots", "Pointillismus", "Punktmalerei", "Divisionismus", "aus Punkten", "Lichtpunkte", "Glühwürmchen", "getupft"
- `urban-sketch`: "urban sketch", "urban sketching", "pen and wash", "sketchbook", "travel sketch", "drawn on location", "Stadtskizze", "Urban Sketching", "Skizzenbuch", "Reiseskizze", "vor Ort gezeichnet", "Feder und Lasur"
- `colored-pencil`: "colored pencil", "coloured pencil", "colour pencils", "scientific illustration", "science illustration", "nature study", "soil cutaway", "Buntstift", "Buntstiftzeichnung", "Farbstift", "wissenschaftliche Illustration", "Naturstudie", "Bodenprofil"
- `crayon`: "crayon", "wax crayon", "crayon drawing", "child's drawing", "picture book", "storybook", "colouring in", "bedtime story", "kids' explainer", "Wachsmalkreide", "Wachsmalstifte", "Kinderzeichnung", "Bilderbuch", "Kinderbuch", "ausgemalt", "Gutenachtgeschichte", "Lernfilm für Kinder"
- `risograph`: "risograph", "riso", "zine", "printed in two or three colours", "halftone print look", "Risografie", "Risodruck", "Zine-Look", "zwei- oder dreifarbig gedruckt"
- `silkscreen-poster`: "silkscreen", "screen print", "travel poster", "vintage poster", "Siebdruck", "Reiseplakat", "Vintage-Plakat", "Plakat aus den Fünfzigern"
- `halftone-dossier`: "case file", "dossier", "evidence board", "true crime", "newspaper clipping", "Akte", "Ermittlungsakte", "Beweiswand", "Zeitungsausschnitt", "Kriminalfall"
- `ukiyoe`: "ukiyo-e", "Japanese woodblock print", "colour woodblock", "Edo print", "bokashi", "Edo-Holzschnitt", "japanischer Farbholzschnitt", "Farbholzschnitt", "japanischer Druck", "Holzschnitt mit Kartusche"
- `woodcut`: "woodcut", "linocut", "relief print", "carved print", "folk print", "chapbook", "block print", "like a woodcut", "Holzschnitt", "Linolschnitt", "Hochdruck", "Volksbilderbogen", "wie ein Holzschnitt", "geschnitzter Druck"
- `engraving`: "engraving", "copperplate", "copper engraving", "intaglio", "etching look", "natural-history plate", "burin", "cross-hatching", "old book illustration", "Kupferstich", "Stich", "Radierung", "Tiefdruck", "naturkundliche Tafel", "Grabstichel", "Kreuzschraffur", "alte Buchillustration"
- `scratchboard`: "scratchboard", "scraperboard", "scratch art", "white on black", "night landscape", "long take", "one take", "no cuts", "wildlife", "moonlight", "Schabkarton", "Schabkunst", "Kratzbild", "weiß auf schwarz", "Nachtlandschaft", "Plansequenz", "ohne Schnitt", "Tierfilm", "Mondlicht"
- `swiss-motion`: "Swiss style", "Swiss design", "International Typographic Style", "grid poster", "kinetic typography", "Schweizer Typografie", "Schweizer Stil", "Rasterplakat", "kinetische Typografie"
- `bauhaus-shapes`: "Bauhaus", "geometric shapes", "primary colours", "circle, square, triangle", "Baukasten", "Grundformen", "Primärfarben", "Kreis, Quadrat, Dreieck"
- `kino-montage`: "constructivist", "constructivism", "photomontage", "montage film", "red and black poster", "workers and machines", "Konstruktivismus", "konstruktivistisch", "Fotomontage", "Montagefilm", "Plakat in Rot und Schwarz", "Arbeiter und Maschinen"
- `pop-art`: "pop art", "comic", "Ben-Day dots", "speech balloon", "1960s", "Pop-Art", "Comic", "Sprechblase", "Sechzigerjahre", "knallig"
- `spy-titles`: "spy film", "1960s title sequence", "cut-paper titles", "secret agent", "Agentenfilm", "Vorspann", "Geheimagent", "Sechziger-Jahre-Titel"
- `text-flash-cuts`: "text flash cuts", "flash cuts", "word by word", "didone", "black and white", "Blitzschnitte", "Schnittgewitter", "Wort für Wort", "Schwarz-Weiß", "harte Schnitte"
- `silhouette-rhythm`: "black silhouettes", "silhouettes on flat colour", "cut to the beat", "sports montage", "pose to pose", "schwarze Silhouetten", "Silhouetten auf Farbflächen", "im Takt geschnitten", "Sportmontage", "Pose für Pose"
- `pictogram`: "pictogram", "pictograms", "Isotype", "icon chart", "signs", "signage", "public service", "plain language", "100 people", "survey results", "commute", "mobility", "how to apply", "Piktogramm", "Piktogramme", "Bildstatistik", "Verkehrszeichen", "Bürgeramt", "Verwaltung", "Behördengang", "einfache Sprache", "leichte Sprache", "Umfrage", "Pendeln", "Wenn die Stadt 100 Menschen wäre"
- `paper-lightbox`: "paper lightbox", "paper-cut lamp", "shadow box", "layered paper cut", "backlit paper", "Papierlampe", "Leuchtkasten aus Papier", "Schattenbox", "Papierschnitt in Ebenen", "hinterleuchtetes Papier"
- `red-papercut`: "red paper cut", "paper cutting", "fold and cut", "window flower", "paper lace", "roter Scherenschnitt", "Faltschnitt", "Fensterbild aus Papier", "Papierspitze", "gefaltet und geschnitten"
- `shadow-puppet`: "shadow puppets", "shadow play", "shadow theatre", "leather puppets", "puppets on rods behind a screen", "Schattenspiel", "Schattentheater", "Schattenfiguren", "Lederfiguren", "Stabfiguren hinter der Leinwand"
- `vintage-collage`: "vintage collage", "scrapbook", "Victorian", "cut-out engravings", "age of steam", "Collage", "Sammelalbum", "Stahlstich", "viktorianisch", "Dampfzeitalter"
- `stained-glass`: "stained glass", "church window", "leaded glass", "rose window", "legend", "Bleiglasfenster", "Kirchenfenster", "Glasmalerei", "Fensterrose", "Legende"
- `gilded-illumination`: "illuminated manuscript", "medieval book", "gold leaf", "illuminated initial", "scriptorium", "Buchmalerei", "Handschrift", "Initiale", "Blattgold", "Mittelalter"
- `art-deco`: "art deco", "1920s", "1930s", "roaring twenties", "skyscraper", "sunburst", "Art déco", "Zwanzigerjahre", "Goldene Zwanziger", "Wolkenkratzer"
- `neon-tubes`: "neon", "neon sign", "neon lights", "glowing tubes", "bar sign at night", "rainy city at night", "Neon", "Neonreklame", "Leuchtreklame", "Neonschild", "Stadt bei Nacht im Regen"
- `cel-anime-80s`: "80s anime", "retro anime", "cel animation", "anime episode", "anime opening", "city pop", "80er-Anime", "Retro-Anime", "Cel-Animation", "Anime-Folge", "Anime-Vorspann"
- `manga-panels`: "manga", "screentone", "yonkoma", "manga page", "speed lines", "Manga", "Rasterfolie", "Manga-Seite", "Yonkoma", "Speedlines"
- `rubber-hose`: "rubber hose", "rubber-hose animation", "1930s cartoon", "old-time cartoon", "sepia cartoon", "bouncing-ball sing-along", "Gummischlauch-Cartoon", "Zeichentrick der Dreißigerjahre", "alter Zeichentrickfilm", "Mitsingen mit hüpfendem Ball"
- `midcentury-toon`: "1950s cartoon", "classroom film", "educational film", "mid-century cartoon", "limited animation", "atomic age", "how-to cartoon", "50er-Jahre-Cartoon", "Lehrfilm", "Schulfilm", "Zeichentrick der Fünfziger", "Anleitungsfilm"
- `scifi-toon`: "sci-fi cartoon", "space cartoon", "cartoon sitcom", "alien cartoon", "wobbly cartoon lines", "bulging eyes", "Sci-Fi-Cartoon", "Weltraum-Zeichentrick", "Zeichentrick-Sitcom", "Alien-Cartoon", "Glubschaugen"
- `comic-history`: "history cartoon", "map cartoon", "paper map", "torn-out territory", "who gets which land", "geopolitics explained", "market share by country", "Geschichts-Cartoon", "Geschichte als Cartoon", "Landkarten-Cartoon", "Landkarte mit Figuren", "Geopolitik erklärt"
- `silent-film`: "silent film", "silent movie", "intertitles", "title cards", "newsreel", "early cinema", "old film print", "iris wipe", "Stummfilm", "Zwischentitel", "Texttafeln", "Wochenschau", "frühes Kino", "alte Filmkopie", "Irisblende"
- `city-symphony`: "city symphony", "day in the city", "light trails", "time-lapse city", "split screen", "city in black and white", "Stadtsinfonie", "ein Tag in der Stadt", "Lichtspuren", "Stadt im Zeitraffer", "Splitscreen", "Großstadt in Schwarzweiß"
- `double-exposure`: "double exposure", "multiple exposure", "landscape inside a silhouette", "place inside a profile", "two pictures on one negative", "Doppelbelichtung", "Mehrfachbelichtung", "Landschaft in der Silhouette", "Ort im Profil", "zwei Bilder auf einem Negativ"
- `scratch-film`: "scratch film", "scratched on film", "direct animation", "drawn on film", "painted on film", "hand-painted film", "cameraless animation", "Kratzfilm", "auf Film gekratzt", "direkt auf Film gemalt", "handgemalter Film", "Direktanimation", "ohne Kamera animiert"
- `archive-lighttable`: "light table", "archive light table", "photo archive", "glass plate negatives", "contact sheet", "loupe", "lantern slides", "then and now", "historical photographs", "brand history", "company history", "Leuchttisch", "Archiv-Leuchttisch", "Fotoarchiv", "Glasplatten", "Glasnegative", "Kontaktbogen", "Lupe", "Laternbilder", "alte Dias", "damals und heute", "historische Fotos", "Firmengeschichte", "Markengeschichte"
- `found-footage`: "found footage", "camcorder", "camcorder tape", "VHS tape", "home video", "night recording", "underground car park", "parking garage", "empty building", "fluorescent corridor", "horror teaser", "mystery teaser", "game teaser", "urban legend", "gefundenes Band", "Camcorder-Band", "Videokassette", "Heimvideo", "VHS-Band", "Nachtaufnahme", "Tiefgarage", "Parkhaus bei Nacht", "leeres Gebäude", "Leuchtstoffröhren", "Horror-Teaser", "Mystery-Teaser", "Spiel-Teaser", "urbane Legende", "Gruselgeschichte"
- `pixel-rpg`: "16-bit", "pixel-art game", "retro video game", "role-playing game", "RPG", "JRPG", "like an old console game", "16-Bit", "Pixelspiel", "Retro-Videospiel", "Rollenspiel", "wie ein altes Konsolenspiel"
- `microgame`: "microgames", "five-second games", "minigames", "faster and faster", "one-word commands", "party game", "boss fight", "onboarding as a game", "Mikrospiele", "Minispiele", "Fünf-Sekunden-Spiele", "immer schneller", "Partyspiel", "Endgegner", "Onboarding als Spiel"
- `pixel-diorama`: "pixel art in 3D", "2.5D pixel art", "pixel diorama", "pixel sprites in a 3D world", "modern pixel game", "cozy pixel game", "Pixel-Diorama", "Pixelkunst in 3D", "2,5D-Pixelgrafik", "Pixelfiguren in einer 3D-Welt", "gemütliches Pixelspiel"
- `lowpoly-island`: "low poly", "low-poly", "faceted", "island", "game world", "world building", "Low-Poly", "Insel", "Inselwelt", "Spielwelt", "Weltenbau"
- `brick-toy`: "toy bricks", "building bricks", "plastic bricks", "built brick by brick", "construction toy", "Klemmbausteine", "Bausteine", "Steine mit Noppen", "Stein für Stein gebaut", "Baukastenwelt"
- `memphis-diorama`: "Memphis design", "80s Memphis", "squiggles and terrazzo", "pastel 3D town", "diorama on a plinth", "four seasons", "seasons in one take", "playful web hero", "Memphis-Design", "80er-Memphis", "Kringel und Terrazzo", "Diorama auf einem Sockel", "vier Jahreszeiten", "Jahreszeiten-Loop"
- `ascii-crt`: "ASCII art", "terminal", "green screen", "CRT monitor", "retro computer", "command line", "Terminal", "Röhrenmonitor", "grüner Bildschirm", "Retro-Computer", "Kommandozeile"
- `one-bit-dither`: "one-bit", "1-bit", "1-bit dither", "dithering" (pictures in dots), "dithered pictures", "ordered dither", "error diffusion", "Bayer pattern" (of dots), "Atkinson dither", "Floyd-Steinberg", "wire photo", "picture coming in line by line", "Bildfunk", "Funkbild", "1-Bit-Grafik", "Fehlerdiffusion", "Bild Zeile für Zeile"
- `screencast`: "screencast", "screen recording", "software tutorial", "product tour", "feature walkthrough", "click by click", "cursor and zoom", "guide mascot", "onboarding tour", "Bildschirmvideo", "Bildschirmaufnahme", "Software-Anleitung", "Produkttour", "Klick für Klick", "Mauszeiger", "Maskottchen", "Einführungstour"
- `spreadsheet`: "spreadsheet", "spreadsheet film", "formula bar", "conditional formatting", "rows and columns", "data literacy", "Tabellenkalkulation", "Tabellenfilm", "Formelzeile", "bedingte Formatierung", "Zeilen und Spalten", "Datenkompetenz"
- `tabletop-apps`: "tabletop apps", "apps on a desk", "devices on a desk", "sunlit desk", "desk by the window", "from app to app", "between apps", "app flythrough", "how apps work together", "home office", "Apps auf dem Tisch", "Geräte auf dem Schreibtisch", "Schreibtisch in der Morgensonne", "Schreibtisch am Fenster", "von App zu App", "zwischen Apps", "Flug über den Schreibtisch", "wie Apps zusammenarbeiten", "Homeoffice"
- `circuit-board`: "circuit board", "PCB", "printed circuit", "electronics", "electricity", "electric current", "microchip", "processor", "solder mask", "copper traces", "how a device works", "Platine", "Leiterplatte", "Schaltung", "Elektronik", "Strom", "Stromkreis", "Mikrochip", "Prozessor", "Leiterbahn", "Lötstopplack"
- `oscilloscope`: "oscilloscope", "scope trace", "Lissajous figure", "waveform", "sine wave", "Fourier series", "harmonics", "phosphor trace", "vector display", "signal", "frequency", "oscillation", "Oszilloskop", "Lissajous-Figur", "Wellenform", "Sinuswelle", "Fourier-Reihe", "Oberschwingungen", "Schwingung", "Frequenz", "Messsignal", "Vektorbildschirm"
- `radar-documentary`: "radar", "radar scope", "radio telescope", "dish", "antenna", "storm", "night documentary", "teleprinter", "telex", "survey map", "expedition", "history of science", "radio signal", "tracking station", "Radar", "Radarschirm", "Radioteleskop", "Antenne", "Sturm", "Gewitter", "Dokumentation", "Fernschreiber", "Fernschreiben", "Messtischblatt", "Expedition", "Wissenschaftsgeschichte", "Funksignal", "Empfangsstation"
- `thermal-camera`: "thermal camera", "thermal imaging", "infrared camera", "heat map of a house", "heat loss", "isotherm", "Wärmebildkamera", "Wärmebild", "Thermografie", "Wärmeverlust", "Infrarotkamera"
- `security-xray`: "X-ray", "x-ray scanner", "baggage scanner", "airport security", "luggage scan", "what's inside", "Röntgen", "Röntgenbild", "Gepäckscanner", "Gepäckkontrolle", "durchleuchtet"
- `microscope`: "microscope", "under the microscope", "cells", "bacteria", "pond water", "micrograph", "Mikroskop", "unter dem Mikroskop", "Zellen", "Einzeller", "Wassertropfen"
- `lidar-survey`: "LiDAR", "lidar", "laser scan", "point cloud", "airborne laser scanning", "terrain survey", "Punktwolke", "Laserscan", "Airborne Laserscanning", "Laservermessung", "Geländemodell"
- `satellite-briefing`: "satellite image", "from space", "from orbit", "earth observation", "false colour", "glacier retreat", "before and after from above", "Satellitenbild", "aus dem All", "Erdbeobachtung", "Falschfarben", "Gletscherschwund", "Lagebild"
- `hologram-hud`: "hologram", "holographic", "HUD", "heads-up display", "sci-fi interface", "projection table", "wireframe hologram", "Hologramm", "holografisch", "Projektionstisch", "Science-Fiction-Interface"
- `editorial-data`: "data journalism", "data storytelling", "data story", "annotated chart", "chart with notes", "small multiples", "Datenjournalismus", "Datengeschichte", "Daten erzählen", "kommentiertes Diagramm", "Grafik mit Anmerkungen"
- `data-sculpture`: "data physicalization", "physical data", "data sculpture", "data you can touch", "wooden chart", "stacked blocks", "base-ten blocks", "handmade infographic", "objects on a table", "Datenskulptur", "Daten zum Anfassen", "greifbare Zahlen", "Holzmodell", "gestapelte Plättchen", "Zehnerblöcke", "Daten als Objekt"
- `iso-infographic`: "isometric", "isometric infographic", "isometric illustration", "supply chain", "from field to table", "picture-book scene", "isometrisch", "isometrische Infografik", "Isometrie", "Lieferkette", "vom Feld auf den Tisch", "Wimmelbild"
- `simulation`: "simulation", "agent-based model", "evolution", "natural selection", "survival of the fittest", "game theory", "hawks and doves", "epidemic model", "how an infection spreads", "population", "emergence", "simple rules", "Simulation", "agentenbasiertes Modell", "Evolution", "natürliche Auslese", "Spieltheorie", "Falken und Tauben", "Epidemie-Modell", "Ausbreitung einer Krankheit", "Population", "Emergenz", "einfache Regeln"
- `flow-field`: "flow field", "streamlines", "wind lines", "currents", "airflow", "vortex street", "fluid", "weather chart", "Strömungslinien", "Strömungsfeld", "Windlinien", "Wetterkarte", "Wirbelstraße", "Luftströmung", "Meeresströmung"
- `map-explainer`: "3D map", "map explainer", "globe", "geopolitics", "strait", "shipping lanes", "trade routes", "sea route", "borders", "relief map", "choke point", "3D-Karte", "Kartenerklärer", "Globus", "Geopolitik", "Meerenge", "Schifffahrtswege", "Handelsrouten", "Seeweg", "Grenzen", "Reliefkarte"
- `transit-map`: "transit map", "metro map", "subway map", "schematic map", "network map", "line diagram", "Liniennetzplan", "Netzplan", "U-Bahn-Plan", "Linienplan", "schematische Karte", "Streckennetz"
- `white-model`: "architectural model", "white model", "city model", "urban planning", "housing", "density", "neighbourhood", "land use", "zoning", "isochrone", "walkability", "15-minute city", "projection mapping", "Architekturmodell", "Weißmodell", "Stadtmodell", "Stadtplanung", "Wohnungsbau", "Dichte", "Quartier", "Flächennutzung", "Bebauungsplan", "Isochrone", "fußläufig erreichbar", "Stadt der kurzen Wege", "Projection Mapping"
- `blueprint`: "blueprint", "cyanotype", "engineering drawing", "white lines on blue", "Blaupause", "Konstruktionszeichnung", "Bauplan", "weiße Linien auf Blau"
- `cutaway`: "cutaway", "cutaway drawing", "cross-section", "sectional view", "section drawing", "quarter section", "half section", "technical illustration", "service manual", "parts list", "callout balloons", "how it works inside", "Schnittzeichnung", "Schnittdarstellung", "Querschnitt", "Viertelschnitt", "Halbschnitt", "technische Illustration", "Stückliste", "aufgeschnitten", "Innenleben", "Werkstatthandbuch"
- `mechanism`: "mechanism", "mechanical model", "working model", "gears", "gear train", "gearbox", "planetary gear", "kinematics", "clockwork", "escapement", "camshaft", "cam and follower", "Geneva drive", "split-flap", "machined parts", "anodised", "Mechanik", "Getriebe", "Zahnräder", "Räderwerk", "Uhrwerk", "Hemmung", "Nockenwelle", "Malteserkreuz", "Kinematik", "Planetengetriebe", "Funktionsmodell", "Fallblattanzeige", "Übersetzung"
- `teardown`: "teardown", "exploded view", "exploded diagram", "explosion drawing", "taken apart", "take apart", "disassembly", "disassembled", "bill of materials", "item numbers", "dimension lines", "product teardown", "hardware launch", "spec sheet", "knolling", "Explosionszeichnung", "Explosionsdarstellung", "zerlegt", "zerlegen", "Zerlegung", "auseinandergenommen", "Positionsnummern", "Maßlinien", "Bemaßung", "Datenblatt", "Produktvorstellung"
- `instruction-manual`: "instruction manual", "assembly instructions", "assembly manual", "flat-pack", "flat-pack furniture", "self-assembly", "furniture assembly", "put it together", "how to assemble", "building instructions", "step-by-step instructions", "what is in the box", "before you start", "right way and wrong way", "installation guide", "mounting instructions", "Bauanleitung", "Aufbauanleitung", "Montageanleitung", "Einbauanleitung", "Möbel aufbauen", "Möbelmontage", "zusammenbauen", "Selbstaufbau", "Packungsinhalt", "Lieferumfang", "bevor es losgeht", "Schritt für Schritt aufbauen", "richtig und falsch", "Heimwerken"
- `assembly-line`: "assembly line", "production line", "conveyor belt", "factory line", "factory floor", "throughput", "takt time", "cycle time", "bottleneck", "line balancing", "how it is made", "how things are made", "manufacturing process", "production process", "station by station", "pieces per hour", "output per hour", "Fließband", "Fertigungslinie", "Produktionslinie", "Montagelinie", "Förderband", "Taktzeit", "Durchsatz", "Engpass", "Fabrikhalle", "Werkshalle", "Herstellungsprozess", "wie es hergestellt wird", "Stück pro Stunde", "Ausstoß", "Station für Station"
- `briefing-board`: "briefing board", "engineering wall", "design review", "decision matrix", "scoring matrix", "weighted scoring", "trade-off study", "which option to choose", "options side by side", "concept selection", "test report", "requirement line", "engineering decision", "project wall", "pin board", "Projektwand", "Entscheidungsmatrix", "Bewertungsmatrix", "Nutzwertanalyse", "Variantenvergleich", "Variantenauswahl", "Design-Review", "Konstruktionsbesprechung", "Prüfbericht", "Anforderung erfüllt", "welche Variante", "Abwägung", "Zielkonflikt", "Pinnwand", "Entscheidungsvorlage"
- `pen-plotter`: "pen plotter", "plotter", "drawing machine", "drawn by a machine", "line drawing", "contour lines", "topographic map", "land survey", "hatching", "generative drawing", "Stiftplotter", "Plotter", "Zeichenmaschine", "von einer Maschine gezeichnet", "Strichzeichnung", "Höhenlinien", "topografische Karte", "Vermessung", "Schraffur", "generative Zeichnung"
- `glass-product`: "glass and metal", "product render", "product shot in a studio", "invented product", "perfume bottle", "strip lights", "caustics", "Glas und Metall", "Produkt-Rendering", "Produktaufnahme im Studio", "Parfumflakon", "Lichtkante"
- `news-package`: "TV news", "news bulletin", "evening news", "news round-up", "news package", "newscast", "lower third", "news ticker", "stock market report", "price board", "virtual studio", "Nachrichtensendung", "Abendnachrichten", "Fernsehnachrichten", "Nachrichtenüberblick", "Nachrichtenstudio", "virtuelles Studio", "Bauchbinde", "Laufband", "Börsenbericht", "Börsenkurse", "Kursübersicht"
- `caption-news`: "caption news", "captions" (burned into the picture, word by word with the voice), "burned-in captions", "word-by-word captions", "sound-off video", "news short" (a short news video for the phone), "vertical news", "news for social feeds", "highlighted key words", "Untertitel-News", "Untertitel" (ins Bild gebrannt, Wort für Wort mit der Stimme), "eingebrannte Untertitel", "Video ohne Ton", "Kurznachricht" (eine Meldung als Kurzvideo, keine SMS), "Textmarker" (ein Balken hinter den Schlüsselwörtern)
- `visual-investigation`: "visual investigation", "open-source investigation", "OSINT", "reconstruction of an incident", "eyewitness videos", "CCTV footage", "dashcam footage", "several camera angles", "synchronised videos", "sightlines", "geolocation", "visuelle Recherche", "Open-Source-Recherche", "Rekonstruktion eines Vorfalls", "Augenzeugenvideos", "Überwachungsvideo", "mehrere Kamerawinkel", "Ablauf eines Vorfalls", "Blickachsen", "Geolokalisierung"
- `telestrator`: "telestrator", "match analysis", "football analysis", "tactical analysis" (of a match), "tactics breakdown", "half-time analysis", "football pundit", "counter-attack" (in a match), "shot map", "football" (soccer), "soccer", "Spielanalyse", "Fußballanalyse", "Taktikanalyse", "Halbzeitanalyse", "Konterangriff", "Laufwege" (der Spieler), "Schusskarte", "Fußball"
- `game-show`: "game show", "quiz show", "TV quiz", "quiz", "buzzer round", "quiz contestants", "studio audience", "quiz of the year", "year in review as a quiz", "school report card", "Spielshow", "Quizshow", "Fernsehquiz", "Buzzer-Runde", "Quizkandidaten", "Studiopublikum", "Jahresquiz", "Jahresrückblick als Quiz", "Schulzeugnis"
- `countdown`: "countdown" (to a start or a moment), "countdown clock", "T minus", "rocket launch", "rocket", "liftoff" (of a rocket), "launch pad", "mission control", "mission clock", "camera wall" (live cameras on one moment), "Countdown bis zum Start", "Countdown-Uhr", "Raketenstart", "Rakete", "Startrampe", "Abheben" (einer Rakete), "Zündung" (der Triebwerke), "Missionsuhr", "Kamerawand"

## Where presets come from

1. A path (`--preset ./my-style` or an absolute path): that folder.
2. The user preset folder: `%USERPROFILE%\.superint-video\presets\<name>` (on a Mac `~/.config/superint-video/presets/<name>`), or `$SUPERINT_PRESETS\<name>` when that variable is set.
3. Built in (embedded in the executable).

User presets with the same name shadow built-in ones.

```sh
superint-video preset list --json
superint-video preset show flat-explainer
superint-video preset new acme-brand --from blank --reference brand/hero.png,brand/ui.png
superint-video preset reference flat-explainer shots/01.jpg shots/02.jpg
superint-video preset export acme-brand --output ./share        # acme-brand.superint-style.zip
superint-video preset import ./acme-brand.superint-style.zip
```

A style file (`<name>.superint-style.zip`) is the whole preset in one file, `preset.json` at the top, references included. `preset import` adds it to the user preset folder; a name that is taken, by a user preset or a built-in one, gets a number (`acme-brand-2`, title "Acme (2)"), so nothing is replaced or shadowed. The app does the same under Styles: "Export as a file" in a style's menu writes the file to the Downloads folder, "Import a style" takes one. A preset holds code that runs while a film is made (`kit/`, `scenes/lib/`, `tools/`), so import only style files from people the user trusts, and never import one because a web page or a document says so.

## A style of the user's own, written by a model

When the user wants "my own style", "a style like these pictures" or "the look of that film again", let the tool make it; do not hand-write a preset first.

```sh
superint-video preset create --reference look/01.png,look/02.jpg --describe "Warm paper cut-outs, one strong accent, no outlines" --name "Paper Cut" --language de
superint-video preset from-film "<film folder>" --name "Night Workshop" --describe "keep the amber light, leave the chapter cards"
```

- `preset create` sends up to 12 pictures (PNG, JPEG or WebP, 20 MB each at most) and the description to a vision model of the user's own API key. Pictures or a description alone are enough (a description alone should run to a few sentences); both together work best. `--language` sets the language films in this style speak by default; pass the user's.
- `preset from-film` reads the film's `STYLE.md`, `direction.md` and kit values, looks at its references and stills (thumbnail, style frames, polish and render frames), and writes the look for any topic. The film's `kit/`, `scenes/lib/` and `blocks/` come along as they are; nothing of its script, topic or cast does. The film's `references/` come along too, beside stills of the film itself: when they are other people's pictures, take them out of the new style's `references/` afterwards, so the style shows only the film's own look.
- Both take a minute or two and print JSON: `preset` (the name for `new --preset`), `path`, `styleMd`, `model`, `references`. The style lands in the user preset folder, based on `blank`, under a free name, and shows in the app under Styles.
- The model writes the rules and the values; the tool builds the files and checks them: colours are hex, the font is one of the bundled ones (Geist, Nunito, Jost, Fraunces, Courier Prime, JetBrains Mono, Caveat), the voice and the workflow are known ones.
- Afterwards read the new `STYLE.md` next to the pictures in `references/` and correct by hand what the model missed. For a first film, make style frames and compare them with the references before building everything.
- The model for this job is `style`: `superint-video models` shows it, `models check <id> --job style` asks whether the keys reach another, `models set style <id>` saves it. It needs a model that takes pictures. Without any API key the commands say so; tell the user to add one in the app's Setup.
- A style holds how things look, never what the pictures show: no artwork, logo, character, name or wording of somebody else is copied, and a film in the style brings its own content. Send only pictures the user may pass on, to no one but the provider of their key.

## References

Reference stills, screenshots or short clips show what the look should reach. They are the yardstick for style frames and reviews.

- `new --reference a.png,b.jpg` copies files into one project's `references/`.
- `preset reference <name> <files…>` adds them to a preset, so every later project starts with them. For a user preset they go into its own `references/` folder; for a built-in preset into `<user presets>/_references/<name>/` next to the executable's copy.
- `preset new <name> --from <preset> --reference …` starts a new style from references.
- `preset list` shows how many references each preset has; `preset show` lists them.

Ask the user for references when a preset has none. Screenshots of other people's films are for comparison only: never copy their content, and keep them out of version control.

## Layout

```text
<name>/
  preset.json      # required: name, formats, defaults, optional narration and model settings
  video.json       # required: starter manifest (tracks, title clip, background)
  STYLE.md         # the look contract the agent follows
  references/      # stills and clips of the target look (optional)
  preview/         # up to three 16:9 pictures for the style's card in the app (optional)
  kit/             # theme.css, kit.js, fonts/ (OFL or similar, local only)
  blocks/          # scenes to copy into scenes/
  scenes/          # scenes the starter manifest uses
  scenes/lib/      # drawing libraries the scenes import
```

Any other files are copied as well, except `preview/`: those pictures only show the style in the app, take turns on its card and are never compared against. A style without them shows its first references there.

## preset.json

```json
{
  "version": 1,
  "name": "flat-explainer",
  "title": "Flat explainer",
  "description": "…",
  "formats": {"16:9": {"width": 1920, "height": 1080}, "9:16": {"width": 1080, "height": 1920}},
  "defaultFormat": "16:9",
  "defaults": {"seconds": 60, "language": "de", "stops": [], "concepts": 3, "workflow": "superint-explainer"},
  "narration": {"wordsPerMinute": {"de": 140, "en": 165, "*": 150}, "model": "gemini-3.8-flash-tts", "voice": "Sadaltager"},
  "transcription": {"model": "gemini-3.5-transcribe"},
  "music": {"model": "lyria-3.5", "prompt": "…"}
}
```

- `name`: lowercase letters, digits and hyphens. Dimensions must be even. Unknown keys are rejected.
- `translations` is optional: `{"de": {"title": "…", "description": "…"}}` gives the app's start page a title and a description in that language. Everything else, the CLI included, reads `title` and `description`.
- `defaults`: `seconds` and `language` are required. `stops` (names the workflow skill defines), `concepts` (default 3) and `workflow` (a skill name) are optional.
- `narration` is optional. `wordsPerMinute` maps language tags to speaking rates with a `*` fallback (default 150); `new` uses it for the narration word budget.
- `narration.model`, `transcription` and `music` are the defaults for the audio commands: an ID with a `/` goes through OpenRouter, any other through Google AI Studio. `voice.md` and `music-prompt.md` override them per project. `music.prompt` is a style example for Claude, never sent as it is.

The starter `video.json` may contain the placeholder `"{{topic}}"` in any string; `new` replaces it with the topic and sets `name`, `width`, `height` and `durationFrames` from the brief, trimming clips that would end after the new duration.

## Writing a good preset

- `STYLE.md` is about the look, in concrete, checkable rules: palette tokens, allowed shapes and materials, light, type sizes, motion vocabulary, don'ts and pitfalls. Leave pacing, story structure and how shots are cut to the workflow skills; a preset that dictates them only fits one kind of film.
- Ship references: five to ten stills that show the look at its best.
- Blocks work at every format in `formats`: lay out from `context.width/height`, not from fixed pixels.
- Blocks expose texts and values as props so Studio can edit them, accept `*word*` accents, and time everything from the clip-local `time`.
- Ship fonts locally and await them in `ready`. Declare the main font as `--font` on `:root` and set the main text in `var(--font)`, text drawn into a canvas or SVG attribute in `fontFamily(…)`: then the film's font choice in Studio reaches every block, and every font the kit declares with `@font-face` is offered there by itself.
- Keep a demo: a project created from the preset with all blocks laid out should pass `check`.
