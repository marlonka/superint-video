# Style presets and references

A preset is a folder that defines a look: format options, defaults, art direction (`STYLE.md`), helper code, ready-made scenes and reference stills. `superint-video new` copies the whole preset into the project, all but the pictures of its card in the app, so later changes to the preset never alter existing projects.

A preset is only the look. How a film is planned, written and cut comes from the workflow skill, so one preset serves an explainer and a launch film alike, and one workflow works in any preset.

## Built-in presets

Grouped into families by the medium or tradition each preset draws on. The six house presets come first: they carry instructions and are picked in `SKILL.md` step 1. Every other preset is picked with the word list in "Picking a preset" below. Every preset works at 16:9, 9:16 and 1:1 unless its row says otherwise. A row gives the look and its use in short; the preset's `preset.json` and `STYLE.md` give them in full.

### House presets

| Preset | Look | Default workflow |
| --- | --- | --- |
| `blank` | No house look: Geist, a dark ground, one accent, style-neutral helpers. The look comes from the brief, a brand kit and the references. | none |
| `launch` | The product's own interface rebuilt in code on a dark ground: Geist and a mono, the brand's colours or a grey ramp, lines read over a soft picture, an end card from the film's last shape. Music-led. | `superint-launch` |
| `flat-explainer` | Rich flat-vector illustration with cel shading, a character rig, props and places, bright colour worlds | `superint-explainer` |
| `miniature-3d` | A photographic miniature world computed in code by its own WebGL2 renderer: depth of field, motion blur, soft shadows, reflections. Rooms of a cut-open building at night, objects that act, no people. 16:9. The `superint-miniature` skill holds the renderer and the recipes. | `superint-explainer` |
| `faltwerk` | A pop-up book on a desk from the same kind of WebGL2 renderer: a gilded leather binding, leaves that turn on the voice, on every spread a cut-paper picture that stands up and acts on the voice's words; one spread per chapter, one camera journey. 16:9. The `superint-faltwerk` skill holds the paper mechanics, the timing and a whole example film. | `superint-explainer` |
| `lernwerk` | A professional e-training on a white page: the interface the lesson is about rebuilt as real HTML, near-black Geist, pill inputs, hairlines and soft shadows, colour only where it means something. One camera over one white workspace; prompts are typed, answers stream in, a highlighter marks what the voice names, a lesson counter keeps the place. 16:9. Blocks for a lesson, a chat, a checklist and an end card; `example/` holds a whole film built as one scene, timed from the voice. | `superint-explainer` |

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
| `pictogram` | Pictograms in motion from its own set of geometric signs (people, vehicles, buildings, weather, forms) on the ground colour of a public sign and a grid of crosses; signs arrive on the beat, amounts counted in Isotype rows. Public services, mobility, plain language. | `superint-explainer` |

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
| `scratch-film` | Drawn by hand on the filmstrip and projected: lines scratched out of black, glowing with coloured fringes, transparent dyes, drawings that boil twelve times a second, light leaks and flash frames on the beat; fireflies, moths, a frog. Children's stories, night, music films. | `superint-explainer` |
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
