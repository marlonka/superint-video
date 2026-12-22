---
name: superint-miniature
description: Build or refine scenes for the miniature-3d preset in Superint Video, including scale, camera travel, materials and lighting.
---

# Code-rendered miniature

Use `superint-video` for project operations. For a complete film, follow the chosen story workflow and build a single WebGL2 world with a moving camera. For a shot correction, keep the approved camera path and timing unless the brief changes them. Compare the same frame and a neighboring frame before and after the edit, including the contact shadow and focus plane.

The film this comes from is in [example/videos-aus-code/](example/videos-aus-code/): every room, the voice, the sound tools. Read a room there before building something similar. It shows how things were solved; it is not a template for the next film's ideas. It is a record of one real production (German, November 2026): names, prices and products in its script are as they were then, and the film speaks about its own maker. A new film follows the rules below and never puts the user's own words, feedback or limits on screen.

## Start

```sh
superint-video new --preset miniature-3d --workflow superint-explainer --topic "<topic>" --message "<the one sentence>" --seconds 180 --language de
```

The project starts with one finished room: a study with a desk, a photographic coffee cup, a metronome, a pull-back from close-up to room (`scenes/set.js`, `scenes/camera.js`). It renders right away, so you can see the quality bar before you change anything. Replace the room, the hero and the camera with what the film needs. Keep `engine.js`, `shaders.js`, `geo.js`, `m.js`, `kit.js`, `props.js` and `paint.js`, and extend them when a film needs more; a project owns its copy.

The look contract is the project's `STYLE.md`, the yardstick is `references/`.

## Which file for which step

| Step | Read |
| --- | --- |
| Concept, script, beats, sound, order of work, render | [references/film-recipe.md](references/film-recipe.md) |
| Building anything: engine, geometry, materials, lights, mirrors, screens | [references/renderer.md](references/renderer.md) |
| Making it look real: hero shots, props, light, what went wrong before | [references/craft.md](references/craft.md) |
| A concrete solution: typewriter, neon sign, rain, film strip, card index, self-showing monitor | [references/film-recipe.md](references/film-recipe.md#what-is-where-in-the-example), then that file in the example |

## What makes this look work

1. **One place, one journey.** Rooms of one building (or ship, or machine) that the camera travels through. Each room is a real trade or step of the topic, with its own colour. That gives the film a map the viewer learns.
2. **The opening holds up as a photograph.** Viewers decide in the first seconds. Build the first close-up against a real photo of such an object, at full size, and work down the differences. If the user sends a reference image, it is the measure. The recipe is in `craft.md`.
3. **For narrated films.** The voice comes first; every camera key and every mechanical action is `cue(paragraph, 'word')`, never a typed second. A wrong word time shows immediately, so fix it there, not in the scene. With the user's own voice and no transcription route the word times are estimated: cue camera keys and mechanisms on paragraph starts and on words next to a pause, and letter-exact effects (the typewriter) need measured times.
4. **The world acts, nobody is in it.** No people drawn in code. Typewriters, valves, stamps, lamps and rails do the work, and they are built so a viewer can see how they would work.
5. **Real things in real units.** Metres. A desk top at .76. A cup 8 cm high. If the numbers are real, the light and the depth of field behave.
6. **Detail with a reason.** A room earns wow through what stands in it and why: every prop belongs to that trade. Dim and calm behind, sharp where the voice points.

## Rules from the people who watched the films

These came from feedback on real renders. They hold unless the brief says otherwise.

- Never put the user's prompts, dictated words, feedback, audience description, working hours or rate limits into a film: not in the voice, not on screen, not in on-screen source code, not in baked contact sheets. Anything baked from an earlier render can carry old text, so rebake and search before the final render. Saying that the user spoke a brief into a microphone, and what the task was in your own words, is fine.
- Nothing that looks like style sheets from other channels' films.
- No people or faces in code, and the cast stays open. Images of people quoted from older films follow the same casting rules as new ones.
- Music and SFX far under the voice. Review the mix using the Ears section of `superint-audio`.
- Lines look joined, objects grounded, cards readable. A cable leaves through the back of a plug. A diagram shows every part the sentence names. Nothing on screen anticipates a metaphor the voice has not made yet.
- Spoken bridges at chapter turns, real pauses, no kids' feel, no source footnotes in the picture.
- End on the message, then an end card.
- A real company's logo (Claude's mark is Anthropic's) may refer to that product where the film talks about it; it never suggests an endorsement. The preset ships no logos.
- After the render, hand over and stop: report, thumbnail and cleanup wait until the user has watched and accepted.

## Model for the closest view

Decide which object carries the action and what the nearest lens will resolve. Build its section in real units. Give the rim thickness and a bevel, seat moving parts on pivots, and light the contact patch. A grazing light should track along the edge during the camera move. Check the diffuse material and the reflection separately before adding bloom.

In `scenes/shaders.js`, wood, paper and brushed metal filter detail against the pixel footprint. Align the grain with each part's long axis. Keep the material in local coordinates on moving parts. A dial needs a stationary plate, raised indices that cast shadows and a hand pivoting on the pin. Give them separate geometry in `scenes/props.js` and sample moving parts on the subframe clock in `scenes/set.js`. Look for glints that skip between adjacent frames as the lens passes the rim.

## Before rendering

Check the same prop in an establishing shot and close-up. Look for floating bases, implausible scale, unreadable screens and reflections without a source. Compare a moving frame with the intended focus plane. Use the narration timings when present. For silent work use the planned reading holds and action beats. Estimate render time from a sample of this project on this machine. [Past measurements](references/benchmarks.md) give context only.
