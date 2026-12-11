---
name: superint-launch
description: Workflow for short product films with Superint Video - launch and update videos, feature demos, UI walkthroughs, logo stings and social ads, 4-90 s, music-led, with the product's real UI built in code. Use with superint-video when the user wants to launch, announce, promote or demo a product, feature or release. Adapted from Leon's cinetic (MIT).
---

# Launch and product film workflow

Read the `superint-video` skill first: it covers the tool, presets, references, the CLI, the live status for Studio and the making-of. Its rule holds here too: everything below is a floor, not a ceiling. This skill plans the film: copy, structure, composition, sound and review. The look comes from the project's `STYLE.md`, a brand kit and `references/`.

The rules are adapted from [cinetic](https://github.com/Leonxlnx/cinetic) by Leonxlnx (MIT), rewritten for Superint Video's engine: HTML scenes and a `video.json` timeline instead of Remotion, `check`/`review` instead of its scripts, and its house taste moved out of the workflow so the style preset can set it. The motion principles, the remix operators, the sound measurements and the pre-flight check in [references/motion.md](references/motion.md) are adapted from [motion-library-skill](https://github.com/ronkenx9/motion-library-skill) (MIT), measured on 82 brand motion films.

## The bar

A film a product team would post on launch day: a stranger knows **what the product is by 3 s** and **what it does by the end**, every picture shows the product doing the thing its line says, and the film feels designed, not assembled from components. Priorities, in order: **clear → shown → designed → finished.**

## Formats

| Format | Length | Script | Deliverables |
| --- | --- | --- | --- |
| Launch film | 15–30 s (to 45) | what it is, 3–5 things it does, the close | 16:9 master, 9:16 and 1:1 variants, poster |
| Update film ("vX is out") | 8–20 s | name and version, one line per change, the close | master, 9:16, poster |
| Product or feature video | 8–30 s | what it is, what it does, 3–6 lines | master, poster |
| UI walkthrough | 20–90 s | what it is, one line per step | master, captions |
| Feature loop | 4–15 s, whole bars | 1–2 lines, reads muted | MP4, last frame flows into frame 0 |
| Logo sting | 3–8 s | the name and at most one line | MP4, poster |
| Social ad | 15–22 s | the opener, what it holds, the claim, the close | 9:16 and 1:1 masters |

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

## Intake

- **Brand kit** (logo, colours, fonts, screenshots, tone) wins over the preset's tokens and over every default here. Copy it into `assets/brand/`, fonts into `kit/fonts/` with their licence. Write what the brand bans into `brief.md` under Avoid.
- **No brand:** design one from three personality words the user gives (or you propose): a name if missing, one sans face, a ground, one accent, a simple mark built from the film's last element. Write it into `direction.md`.
- **The product's real material:** screenshots, the website, the changelog, real UI strings, real numbers. Rebuild screens in code at film size from them; never show a blurred screenshot where the product acts.
- **A website as the source:** when the Chrome DevTools MCP server is connected (the app's Setup offers it under Optional), open the site with `navigate_page`, set the viewport to the film's size, and save `take_screenshot` pictures (full page too) into `references/`. Read the real strings, colours and fonts from the page. The screenshots are what you rebuild from, not footage. Without the server, ask the user for screenshots or the site's address and the brand kit. An address in the request is the instruction to open it; nobody has to ask. For a product that is already live, walk every state the film shows and measure it: the superint-video skill's [live-interface.md](../superint-video/references/live-interface.md) has the pass.
- **A program on the computer as the source:** a product that is an installed program has no page to open. `superint-video capture window <app> --project <film>` takes a picture of its window, on Windows and once the user has allowed it under Setup in the app (`doctor --json`, `capabilities.capture`). Ask the user to bring up each state with neutral content, look at every picture and rebuild from them; the same [live-interface.md](../superint-video/references/live-interface.md) has the pass. Elsewhere, ask for screenshots.
- **Preset:** `launch` when the film shows the product (its interface rebuilt in code; the brand kit sets its colours), `blank` for a film without the product on screen, `flat-explainer` for an illustrated product story.
- **The case from a real run:** where the product makes something, use a real result as the case (a film it rendered, a document it wrote) with the real numbers from its logs, so every picture and count is true. Where that result shows other brands, hold a frame, crop or push past it so their names stay unreadable.

## Sound

Launch films are music-led: the track is chosen before the timeline and the picture is cut to it. A voice is optional and short: an AI voice, or the user's own (`voice own`, or spoken over the finished film in Studio; see `superint-audio`).

- Prefer a licensed track the user supplies (`assets/`, with its licence noted in `report.md`). Otherwise generate one with the `superint-audio` skill (`music`), with a prompt that states BPM, bars, the lift on the reveal and a real ending on the end card. Three pieces per film at most (one run of three variants): take the best and cut it to the film; generate more only when the user asks for more music. The music sets the price of the film: tinkly motifs (felt piano, mallets, glockenspiel, plucked arpeggios) read as cheap stock. Ask for weight (low strings, a real kit, a deep bass, wide chords) and name only the instruments that play: "no piano, no vibraphone" brought both in.
- Lyria keeps the tempo and key you ask for but not the length: a 32 s prompt came back as 66–83 s pieces built from 16 s (8-bar) sections. Cut the cue on bar lines instead of fading it: measure each variant's sections and attacks (`earshot measure --music` for tempo and key, the loudness per second for the sections), take whole bars of intro, build, lift and peak, and end on the variant's own struck final chord. Join with 40 ms equal-power crossfades that end just before each downbeat and place every piece at its own film time, so each downbeat stays on the film's grid (a crossfade laid over the end of the piece before pulls every later join 40 ms early); write the cut as a script in `process/`, and check the joins using the Ears section of `superint-audio`. Check that the final chord rings out: one variant faded its chord out within half a second, another let it ring for 5 s. Look for the piece's own breath before cutting one in: a string cue stopped for 0.6 s before its last section, and lining the film's silence and the end card's landing up with that pause and its pickup kept the first 30 s of the piece uncut.
- Measure the bars: acts change on downbeats, and the 3–5 hero actions (the hook's move, the signature, the reveal, the lockup) land exactly on hits; the end card sits on the last phrase, on the track's own ending, never a fade cut by hand. Other seams fall where the picture needs them, on the grid when that helps: brand edits land on an onset no more often than chance, so what is synced is the few actions that matter. Keep every time in the scene as a beat of the cue (`grid` in the `launch` kit), so a new cut moves the picture with it.
- SFX from Earshot for actions the picture shows (clicks, keys, toasts, snaps), one hit on the end card, nothing on every cut.
- Design the hero sounds rather than dropping single effects: each of the 3–5 hero hits layered on one frame (a transient, a body, a tail; `"layer": true` on the second and third cue in `sfx.json`), a low layer only on the biggest, one real silence of 0.3–1 s before the biggest reveal, every effect in one shared room, repeated actions on rotating takes. The numbers and recipes are in [references/motion.md](references/motion.md#sound-that-holds-up).
- Master a music-led film calmer and with headroom for its hits: `mix.json` with `"loudness": -16`, `"ceiling": -1.5` and a `"room"` for the effects. The `mix` report's `master.peakToLoudnessDb` should read 12–16 dB, where brand films sit; under 12 the hits are limited flat.
- **Without music** (no licensed track from the user and no music route: `doctor --json` → `capabilities.music` is false): make a calm film with sound effects, and do not wait for a key. No fake bed from effects or code. Choose a tempo yourself (90–110 BPM suits most) and keep the `grid` of the `launch` kit on it, so the cut still has a pulse; fewer, longer shots than a film cut to a track; one sound per visible action, the reveal marked by its sound and the silence before it, one hit on the end card. Set the effect levels against each other by ear and measurement, the hit loudest. Say in `report.md` that the film has no music and why; a track added later goes on the same grid.
- Credits never appear in the picture; they go into `report.md`.
- Sound effects come from Earshot through `superint-audio` (`sfx kit`, `sfx place`): one kit per film, roles matched to the material of what moves. Without a voice their levels follow the music: under a bright electronic cue keys and ticks sat well at 31 dB under it, snaps at 26, the click at 22 and the hit on the final chord at 18; under a string orchestra one step lower: keys 33, flaps 31, snaps 30, clicks 27–29, whooshes 27–31, landings 17–21. Keep the effects physical and untuned (air, knocks, keys, clicks, flaps): tuned bells, mallets and plucks were heard as cheap tinkling. Only a sub under the biggest hits carries a pitch, on the cue's root. The layers of a designed hit sit at their own distances (the transient a little louder than the body, the tail 6–10 dB under both).

## Rules for product films

- Every word, number, name and screen shows the real product. No fake metrics, no stand-in UI text, no invented customers or logos. Other products' marks only in their current official form, from the brand's own site.
- No invented features. When the material does not say it, it is not in the film.
- Length follows the content: a format's range is a guide, a film is delivered whole, never cut to hit a number.
- The first frame is the thumbnail on GitHub, in players and in feeds: open on content (the first line, the product), never on an empty ground. When an entrance leaves frame 0 empty, trim whole beats off the start of picture and music together (`sourceOffsetFrames` on both clips, the SFX moved by as much), so every time stays on the grid.

## Example

[example/superint-video-launch/](example/superint-video-launch/) is the launch film of Superint Video itself (33 s, German, music-led): one scene that rebuilds the start page, a neutral terminal, Studio and the render view in code; the bar of the logo carried from the first line to the end card; the music cut to the film on bar lines. It holds the scene, the plan from inventory to beats and the audio's text files; the case pictures and the music are not included (they show other brands), so it is for reading, not for rendering. Read it before building a similar handover, camera or end card. It shows how things were solved; it is not a template for the next film's ideas.
