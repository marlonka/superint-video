---
name: superint-launch
description: Plan and produce a Superint Video product demo, feature loop, launch or release video from real product material and brand assets.
---

# Launch and product film workflow

Read the `superint-video` skill first: it covers the tool, presets, references, the CLI, the live status for Studio and the making-of. Its rule holds here too: everything below is a floor, not a ceiling. This skill plans the film: copy, structure, composition, sound and review. The look comes from the project's `STYLE.md`, a brand kit and `references/`.

The rules are adapted from [cinetic](https://github.com/Leonxlnx/cinetic) by Leonxlnx (MIT), rewritten for Superint Video's engine: HTML scenes and a `video.json` timeline instead of Remotion, `check`/`review` instead of its scripts, and its house taste moved out of the workflow so the style preset can set it. The motion principles, the remix operators, the sound measurements and the pre-flight check in [references/motion.md](references/motion.md) are adapted from [motion-library-skill](https://github.com/ronkenx9/motion-library-skill) (MIT), measured on 82 brand motion films.

## The bar

A film a product team would post on launch day: a stranger knows **what the product is by 3 s** and **what it does by the end**, every picture shows the product doing the thing its line says, and the film feels designed, not assembled from components. Priorities, in order: **clear → shown → designed → finished.**

Use [intake and formats](references/intake.md) for ambiguous briefs, brand material and product evidence. Treat suggested runtimes and export variants as options. Deliver the formats requested. A small edit to a finished film needs only the affected steps.

## Rehearse the decisive interaction

Use one real input and follow it through to a visible result. Reconstruct the controls around that path with the measured typeface, spacing, cursor hotspot, focus ring and clipping. Compare the still before the click and the settled result with the product at equal scale. Use safe sample data.

In a slow pass, check approach, contact, pressed state and reaction. In a normal pass, check that the viewer can read the outcome before the next move. Keep the point of interest in the same part of the frame through a cut. Let the product's actual output occupy the best light and the largest area. Reserve the preset's foil for transitions or a name card.

## Steps

| # | Step | Writes | Gate |
| --- | --- | --- | --- |
| 0 | Intake | `brief.md`, `assets/brand/` | Product, format, length known; brand kit or "invent one"; every reference read. At most three questions, only for what is missing. |
| 1 | Product inventory | `inventory.md` | What it is in one line, its real objects, screens, numbers and strings, from the user's material or its website; nothing invented |
| 2 | Copy | `script.md` | The lines pass the line test in [references/standard.md](references/standard.md#copy); read aloud with the picture off, they tell a stranger what it is and why |
| 3 | Direction and spine | `concepts.md`, `direction.md` | Three directions from [references/directions.md](references/directions.md) dealt, one chosen with reasons; the spine written ([references/structure.md](references/structure.md)): one sentence, 3–5 acts, one case, one element and its forms; a storyboard with each beat's use, move, line and sound, every borrowed move changed by a remix operator, and the pre-flight check of [references/motion.md](references/motion.md) passed on paper |
| 4 | Track | `audio/music/`, `beats.md` | A track picked and its bars and downbeats measured; every act and seam on the grid |
| 5 | Ending and style frames | end card, two key frames, `renders/frames/` | The end card reads at thumbnail size; frames hold up next to the references and the brand |
| 6 | Build | `scenes/*.html`, `video.json` | `check` passes; every line and every act on screen; the product's UI built in code with its real strings |
| 7 | Review | `renders/review/<n>/`, `process/review.md` | One director pass ([references/review.md](references/review.md)) finds no P0, the pre-flight check holds on the sheet; a second pass only when the first changed something big |
| 8 | Polish | `renders/polish/<n>/`, `process/polish.md` | Fresh eyes have walked the film one still at a time (`references/polish.md` of the superint-video skill; `--every 2` for a film under 20 s, so every scene is seen), fixed what a viewer would spot and added detail, in as many rounds as `polishRounds` sets; `polish --accept` has recorded the last round |
| 9 | Render and hand over | `renders/<slug>.mp4` | The render's own numbers check out; the user has the MP4 and the Studio address and watches before anything else happens |
| 10 | After acceptance | variants, `renders/poster.png`, `report.md` | The variants reframed, not cropped, each with its own accepted polish pass; the report names the direction and why, the track and its licence or prompt, and ends with the making-of |

**Open on a move.** Frame 0 is the thumbnail and the first second is the hook: content on the first frame (the product, a result, the first line) and one signature move inside the first second (anticipation, fast action, overshoot, settle). Never a fade-in from an empty ground. Frame 0 is this film's poster, so it shows what the product makes together with the claim (a wall of real results, all playing, under the first line); one still borrowed from an earlier film reads as that film's poster. The first line names what the product makes in plain words (videos, not pictures), and when the product works inside other tools, the film names them on screen (the coding agents by name), so the viewer knows where they meet it.

**Read soft, act sharp.** A line is read over the product it names, softly blurred and dimmed behind a dark pool; as the line leaves, the product sharpens and does the thing. The viewer never reads and watches at once, and no frame is a bare text card after the first line.

**Show the output.** The strongest proof of a product is what it made: real results on screen (a wall of them, or the one the film followed), never a progress bar, spinner or check mark standing in for the result.

**Whole film early.** Get a complete rough version on the timeline before polishing any scene: blocked-in scenes cut to the track by about 45 % of the time you have, then polish. A finished film beats a perfect opening.

**Stops** this workflow knows (`new --stop direction,script,frames,contact`): `direction` after `concepts.md`, `script` after `script.md`, `frames` after the style frames, `contact` after the first review sheet.

## Sound

Use `superint-audio` and [track timing](references/sound.md) for a music-led cut. For a silent loop, time the action for reading, then inspect the last-to-first frame transition. If using audio, check a draft around the main interaction for synchronization and masking. Prefer direct listening when the session accepts audio.

## Rules for product films

- Every word, number, name and screen shows the real product. No fake metrics, no stand-in UI text, no invented customers or logos. Other products' marks only in their current official form, from the brand's own site.
- No invented features. When the material does not say it, it is not in the film.
- Length follows the content: a format's range is a guide, a film is delivered whole, never cut to hit a number.
- The first frame is the thumbnail on GitHub, in players and in feeds: open on content (the first line, the product), never on an empty ground. When an entrance leaves frame 0 empty, trim whole beats off the start of picture and music together (`sourceOffsetFrames` on both clips, the SFX moved by as much), so every time stays on the grid.

## Example

[example/superint-video-launch/](example/superint-video-launch/) is the launch film of Superint Video itself (33 s, German, music-led): one scene that rebuilds the start page, a neutral terminal, Studio and the render view in code; the bar of the logo carried from the first line to the end card; the music cut to the film on bar lines. It holds the scene, the plan from inventory to beats and the audio's text files; the case pictures and the music are not included (they show other brands), so it is for reading, not for rendering. Read it before building a similar handover, camera or end card. It shows how things were solved; it is not a template for the next film's ideas.
