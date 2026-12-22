---
name: superint-explainer
description: Plan and produce an illustrated explainer, lesson or narrated story in Superint Video. Use for teaching an idea, including voice-free explanations.
---

# Explainer workflow

Use `superint-video` for project operations. This skill covers the explanation and its evidence. Use the project’s `STYLE.md` for the look and [composition](references/composition.md) for staging and pacing.

## What the viewer learns

Choose one question the viewer should be able to answer after watching. Build the explanation around an observable change in the real subject. With the sound off, check that the viewer can follow the cause and the result. With sound, check that each unfamiliar term lands while the relevant part is visible.

## Message

The film argues one message: the sentence under `## Message` in `brief.md`, from `new --message` or written there from the user's request before research. When the request takes a position ("why X is not a good idea"), that position is the message: research looks for the strongest supported reasons for it and for the strongest objection; the film gives those reasons, answers the objection in a line, and ends on the message. Never swap the message for a side question that seems more surprising. If the evidence cannot carry the message, tell the user before writing the script.

For a question with no supplied conclusion, let the evidence decide the answer. In `research.md`, connect each important claim to a source and the passage or data supporting it. Stop researching a claim once its scope and strongest relevant objection are resolved. Qualify or omit claims that still lack support. Keep corrections to a supplied script separate for approval.

## Prove the explanation in one shot

Pick the step a viewer is most likely to misunderstand. Build it with the actual mechanism, material and viewpoint before expanding the scene list. For a windmill, follow one sail past the tower, cut through the wall on the same rotation, then show how the axle turns the stones. Preserve direction and relative speed across the cut. For a software lesson, keep the same record selected while its state changes.

Mute the shot and cover the label. Check whether the cause, change and result can be followed. Resolve a weak read with a clearer angle, separation or timing before adding arrows. Check that the marks and materials survive a later close-up.

## Steps

For a new film, use these project files to keep evidence and decisions available across sessions. For an edit, start at the affected step and preserve approved work. A supplied final script stays verbatim.

| # | Step | Writes | Gate |
| --- | --- | --- | --- |
| 0 | Brief | `brief.md` with its message, project skeleton | Brief, message, `STYLE.md` and every reference read |
| 1 | Research | `research.md` | Topic memo holds up; the message's reasons and every load-bearing claim are in the claim register as supported or conditional |
| 2 | Concept | `concepts.md`, `direction.md` | The requested concepts differ in their set pieces and key images, one chosen with reasons; direction spec with a colour script, in numbers, and what it takes from each reference |
| 3 | Script | `script.md` | For a supplied script, check wording against the original and keep claim IDs in the register. For a new script, fit the word budget and land the message |
| 4 | Beats | `beats.md` | The picture develops every 2–4 s through camera travel and action inside one world; a cut to another world only at chapter changes (typically every 10–30 s); the aha has the strongest image; an end card after the last word |
| 5 | Style frames | opening, mechanism and result scenes, `renders/frames/` | Compare the three shots at output size and as thumbnails. Play the central movement in context |
| 6 | Build | `scenes/*.html`, `video.json` | `check` passes; every beat is on screen |
| 7 | Review | `renders/review/<n>/`, `process/review.md` | A pass at a new grid offset finds nothing left to fix; the contact sheet holds up next to the references; every measured flag fixed (only the end card may stand still) |
| 8 | Polish | `renders/polish/<n>/`, `process/polish.md` | Fresh eyes have walked the film one still at a time, fixed what a viewer would spot and added detail, in as many rounds as `polishRounds` sets; `polish --accept` has recorded the last round |
| 9 | Render and hand over | `renders/<slug>.mp4` | The render's own numbers check out; the user has the MP4 and the Studio address and watches before anything else happens |
| 10 | After acceptance | `renders/thumbnail.png`, `report.md` | Thumbnail made; report written in the brief's language; working files cleaned up |

Read for each step:

- [references/production.md](references/production.md): file formats, checks and rubrics for every step.
- [references/storytelling.md](references/storytelling.md): editorial angle, claims, teaching design, narrative architectures, language and rubrics. Read before steps 1–4.
- [references/composition.md](references/composition.md): shots, worlds, transitions, pacing. Read before steps 2 and 4–7.
- [references/visual-devices.md](references/visual-devices.md): devices from reference films. Read before steps 2 and 4.
- The project's `STYLE.md` and `references/`: the look. Read before steps 2 and 5–7.
- Use `superint-audio` for the requested audio work. Follow recorded speech when present. For a voice-free explanation, time the action and reading holds in frames.
- With the preset `miniature-3d`: the `superint-miniature` skill. Its scenes are one WebGL2 world with a camera instead of HTML scenes per shot; the steps stay the same.
- With the preset `faltwerk`: the `superint-faltwerk` skill. The film is a pop-up book, one spread per chapter, timed by the voice's paragraphs and words; the steps stay the same, with a book plan before the script.
- With the preset `lernwerk`: its `STYLE.md` and `example/`. A lesson that follows one thing through several steps is one scene with one white workspace and one camera; every moment comes from one time table written from the voice (`example/tools/cues.py`). The steps stay the same, with the two looks at the product below.
- A film about a website, an app or a tool, in any preset: look at the live product twice, on your own, as soon as the request names it (the superint-video skill's [live-interface.md](../superint-video/references/live-interface.md)). The first look belongs to step 1: walk the path the film will teach, and take the lessons, the names of what is clicked and the film's example from what the product really does; `research.md` keeps what you saw apart from what its maker's own pages say. The second look comes before the style frames: measure every state in `beats.md` at the window size the film shows. Every click and key the voice names is tried live once. An interface needs time to act, so give the voice room where a page loads, an answer is read or the camera travels (`example/tools/pauses.py` in the `lernwerk` preset).

Revisit decisions when the evidence changes. If a viewer needs the narration to identify what moved, change the framing, timing or contrast and check the new shot. Record unresolved issues with frame numbers in `process/review.md`.

**Stops** this workflow knows (`new --stop concept,script,frames,contact`): `concept` after `concepts.md`, `script` after `script.md`, `frames` after the style frames, `contact` after the first review contact sheet. At each, show the result briefly and wait.

## Rules for explainers

- Facts come from the claim register in `research.md`. No invented statistics, quotes, sources or expert reviews.
- Sources stay out of the picture; they go into `report.md` and the video description, mapped to claim IDs.
- Length follows the voice. The target is a guide: never cut a film to hit it, never speed up the voice.
- **The user's own voice:** write the script for that person's mouth (their words, sentences they can say in one breath, nothing a TTS tag would have carried) and show it before the recording (stop `script` is worth it here: a re-recording costs their time). With estimated word times (`voice assemble` says so), put triggers on paragraph starts and on words next to a pause.
- **No voice:** when the user wants none, the film is no longer voice-led. The script becomes the on-screen text (lines of at most seven words, one thought per card, every claim still tagged), `beats.md` carries frame ranges instead of trigger words, and each text stands long enough to be read (about a second per three words, at least 1.5 s). Research, concepts, reviews and the message stay as they are.
- The film ends on its message, then an end card while the music resolves.
