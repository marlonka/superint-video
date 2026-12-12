---
name: superint-faltwerk
description: Build or refine physical paper folds, pop-up spreads and page turns for the Superint Video faltwerk preset.
---

# Faltwerk: the pop-up book

Read the `superint-video` skill first, then the workflow skill (usually `superint-explainer`), then this one. This skill replaces the drawing part of a production: the film is one WebGL2 scene, a book on a desk that opens leaf by leaf, and every chapter is a spread whose paper stands up by itself. Research, message, concepts, script, review and polish work as in the workflow skill.

The film this comes from is in [example/code-mode/](example/code-mode/): its seven spreads, the title page with a pop-up, the timing tools with the film's moments, the sound script, script, voice, beats and direction. Read a spread there before building something similar. It shows how things were solved; it is not a template for the next film's ideas. It is a record of one real production (German, November 2026): names and products in its script are as they were then. A new film never puts the user's own words, feedback or limits on screen.

## Start

```sh
superint-video new --preset faltwerk --workflow superint-explainer --topic "<topic>" --message "<the one sentence>" --seconds 180 --language de
```

The project starts with a finished small book: cover, title page, two sample spreads ("Die Stadt" and "Der Fluss") and the back cover, on test seconds until the voice exists. It renders right away, so you see the quality bar before you change anything. Replace the sample spreads with the film's chapters, the words in `scenes/texts.js`, the binding in `scenes/look.js`. Keep `engine.js`, `shaders.js`, `geo.js`, `m.js`, `book.js`, `popup.js`, `paper.js`, `paperkit.js`, `world.js` and the desk; extend them when a film needs more. A project owns its copy.

The look contract is the project's `STYLE.md`, the yardstick is `references/`.

## Which file for which step

| Step | Read |
| --- | --- |
| Concept, book plan, script, beats, order of work, render | [references/film-recipe.md](references/film-recipe.md) |
| Building a spread: book, folds, stands, flats, the paper kit, the camera, test frames | [references/mechanics.md](references/mechanics.md) |
| The voice decides: pauses, moments, turns, the timeline, sound effects | [references/timing.md](references/timing.md) |
| Making it hold up: what went wrong before and how it was fixed | [references/craft.md](references/craft.md) |

## What makes this look work

1. **A book is a structure the viewer already knows.** One spread is one chapter, the turn of a leaf is the chapter change, the chapter's name is printed on its near left page. Nobody needs a map.
2. **Paper engineering, not animation.** Every piece is a fold, a layer on tabs or a token on a pull-tab, and it stands up because the pages open. Build it so a paper engineer could cut it: nothing floats, nothing passes through anything, nothing sticks through the facing page when the book shuts.
3. **For narrated films.** Moments are words of the voice (`tools/after_voice.py`); leaves turn in the pause after their paragraph. A piece stands up, slides or glows on its word, never on a typed second.
4. **One idea per spread, readable as a picture.** Places in section on the folds, the hero piece at the front of the page, at most two things moving clearly at once. A viewer who mutes the film can still tell the chapter.
5. **Real things in real units.** The page is 300 × 236 mm, figures 20 to 37 mm, a monitor 96 mm wide. If the numbers are real, the shadows and the depth of field behave.
6. **Light as a colour of the chapter.** The lamp and the desk stay; each spread's sky and walls carry its own time of day, from a golden afternoon into the night.

## Rules from the people who watched the films

- Never put the user's prompts, dictated words, feedback, audience description, working hours or limits into a film.
- Text only in the book, printed or on a paper sign; nothing printed before the voice says it; what is to be read stands for its read-aloud time plus a second.
- The opening answers the film's question early. In the example the book opens under the running voice and the title page already shows both ways in one small pop-up; a long, slow opening about the book itself was the first thing to be cut.
- The last sentence states the message and answers the opening question; then the book shuts and the back cover is the end card.
- Music and sound effects far under the voice; paper sounds, nothing tinkly, no tuned effects.
- After the render, hand over and stop: report, thumbnail and cleanup wait until the user has watched and accepted.

## Make the construction visible

Choose a cut that reveals how the page works. Draw its opening through the sheet and attach the moving piece to the actual crease. Look along the page halfway through the turn. Correct an exposed tab, intersecting edge or floating shadow in the geometry before refining print textures.

Use a motif from the story as a small binding die, a printed mark on the title leaf and a larger structure that finally stands up. Share cut paths across the foil and ink passes in `scenes/spreads/s00_book.js`. Under a moving lamp the foil catches the light, while the ink keeps its colour. Check thin and heavy stock against the same backlight. The thickness belongs to the material in `scenes/shaders.js`.

## Before rendering

Inspect a closed, half-open and settled spread. Tabs should stay attached, folds should clear the spine and the next page should hide its contents until the turn. Recheck the transition in motion. Use the narration timings when present. For silent work use the planned reading holds and action beats. Estimate render time from a sample of this project on this machine. [Past measurements](references/benchmarks.md) give context only.
