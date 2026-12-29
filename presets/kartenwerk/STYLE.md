# kartenwerk: art direction

One continuous engraved paper map computed in code (`scenes/lib/map.js`, `geo.js`, `paper.js`) with a camera that flies smoothly across it as the story unfolds: seas rendered in fine wavy lines, hatched landmasses, the story's focal region highlighted in warm yellow, and a tactile editorial collage pinned directly to real locations — black-and-white halftone cutouts, felt-marker arrows and underlines, yellow paper tags, and cut-out ransom-note headlines — all animated cleanly on twos.

**Adapting to any topic:** This preset defines the *engraved-map editorial collage medium* (four-colour palette, continuous map camera, pinned halftone cutouts, felt-marker callouts, paper tags, stepped animation on twos). Use it for **any story anchored in space, routes or regions** — history, trade networks, supply chains, climate, infrastructure, migration, travel, energy, global markets or regional explainers. Replace the starter Iberia route (`scenes/plan.js`, `scenes/cues.js`, `scenes/coast.js`) with the coordinates, regions, cutouts and annotations of your film's topic.

Follow `brief.md` for content and the workflow skill (`superint-explainer` by default) for pacing and cuts.

## The frame test

Pause any frame. It must read like an editorial documentary map filmed under a rostrum camera: warm cream paper grain, engraved wavy sea contours, hatched terrain, a single saturated yellow focus highlight, crisp black ink borders, and pinned monochrome halftone cutouts or marker annotations casting subtle paper shadows. A frame fails if it looks like a flat digital web map, adds neon glows or smooth 60 fps UI tweens instead of stepped motion on twos, or introduces colours outside the four-colour print palette.

## Palette & Kit

- **Tokens (`kit/theme.css`):** warm paper ground, deep engraving ink `#1D1C20`, muted coastal hatch, saturated editorial yellow for the active region and tags, and one stark contrast accent for markers.
- **Scene library (`scenes/lib/`):** `geo.js` (projection & coordinates), `map.js` (engraved coastlines, hatching, wavy water), `paper.js` (paper tooth & overlay), `ink.js` (felt-marker arrows & underlines), `pieces.js` (pinned halftone cutouts & tags), `words.js` (cut-out headlines & notes), `events.js` & `film.js` (camera choreography and timing on twos).
- **Starter scene (`scenes/film.html`, `scenes/main.js`, `scenes/plan.js`, `scenes/cues.js`):** demonstrates a continuous multi-stop camera flight across one map; adapt `plan.js` and `cues.js` to your film's narration and locations.
