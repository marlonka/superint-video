---
name: superint-audio
description: Produce or check voice, timing, Lyria music, sound effects and mixes for Superint Video. Covers recorded voice, silent films and direct audio review.
---

# Superint Video audio

The CLI does every API call, keeps the keys, caches each request, measures every take and cuts and mixes the result. You write every text a generator gets (`voice.md`, `music-prompt.md`, `audio/kit.json`, `sfx.json`, optionally `mix.json`), and the tool never changes a word.

## Choosing a voice

Who speaks is the user's choice, named in the prompt or `brief.md`; otherwise `superint-video doctor --json` → `capabilities` says what is set up (`aiVoice`, `transcription`, `music`, `soundEffects`, and `narration`: `ai` or `own`).

| Route | How | Word times |
| --- | --- | --- |
| AI voice | `voice takes`, `voice assemble`; needs a key that reaches a TTS model | Measured |
| The user's own voice | `source: own` in `voice.md`, `voice own <dir> --wait` (Studio's recording view, or a file), `voice assemble` | Measured with a transcription route, else estimated |
| No voice | No `voice.md`; the picture follows reading time and beats | None |

Music is generated only with a music route; without one the film has none, or a licensed track the user supplies (into `assets/`, onto the `music` track). The built-in sound bank needs Earshot and no key. You can also use original, locally generated WAVs as audio clips. `mix` and `render` work with whatever is there. If the chosen route is unavailable, finish independent picture work and ask before substituting another voice or service. Read [references/own-voice.md](references/own-voice.md) before a film with the user's own voice, without a voice or without a key.

For a mix correction, start at the reported timestamp. Keep the approved takes. If a cue lands late, compare its source time, clip offset and the visible contact frame before generating anything again. For a fully silent delivery, verify the exported stream layout against the brief and skip generation.

## Models and tools

Run `superint-video models` for the actual routes. Match `voice.md` and `music-prompt.md` to the user's choices. For provider-specific setup use [providers](references/providers.md). For argument details see [audio commands](references/commands.md).

For music, read the [Lyria prompt and timing guide](references/google-ai-studio.md#lyria-music). With a Gemini API key, new films default to `lyria-4`. Leave `model` out of `music-prompt.md` to inherit the user's settings. Run `superint-video music <dir> --dry-run` to check the film's model, provider and uncached requests before generating. Lyria 4 is paid only at $0.10 per request.

## Ears

Check the inputs available in this session. A model name, a path on disk, a transcript or a playback button cannot establish that you received sound. Use the first available route below for takes, code-generated effects, music and the draft mix.

1. **Direct audio.** If the agent can return audio to your model, use its native audio input on the generated file. For audio plus picture use the draft MP4 when the session supports both. Check that the actual media arrived. With a short effect, listen once in isolation and again in the mix. Compare versions at the same playback level, correct the source code or cue, then listen again.
2. **Local excerpt.** For a passage or an unsupported container run `superint-video listen renders/draft.mp4 --local --start 12 --end 18`. This prepares a stereo WAV, measures loudness and true peak, and uploads nothing. Pass the file at `path` to the session's audio input. Add `start` to clip times. For more than 60 seconds continue from `nextStart` until null. Keep project audio inside the user-approved workflow.
3. **Hosted review.** When direct input is unavailable and the user allows Google processing, check `doctor --json` → `capabilities.audioReview.earshotGemini`. Plain `superint-video listen <file> --question "…"` sends audio through Earshot to Gemini using `GEMINI_API_KEY`. It saves a timed critique in `process/listen/`. Do not send a second copy automatically after a direct review.
4. **Measurements only.** If neither listening route works, report exactly what you measured and which passages still need a human check. Never claim to have heard a file from its metrics.

In all routes, use `mix` and `render` for full-program loudness and true peak. Use `voice takes` or `transcribe` for word accuracy and timing when available. Record the review method, time range, findings and changes in the project report. An agent's model and media tools can change between sessions.

- Ask in the film's language and ask for timestamps: "Klingt die Stimme natürlich? Wo wirkt sie gehetzt oder flach? Mit Zeitstempeln."
- Takes: listen to the recommended take of each paragraph, and to the alternative when the word error rates are close.
- Music: listen to each variant with the question whether it fits the prompt's mood and leaves room for a voice.
- Draft render: review the soundtrack against the cuts. When only audio is available, compare timestamps against the timeline. Earshot can also extract cut times from an MP4.
- Earshot also has local listening models (`describe`, `match`, `ab`, `rank`, `timeline --cues audio/sfx/cues.json`, `sheet`, `critique`). They need a one-time 1.1 GB download, so they are not part of the workflow; use them only when `earshot doctor` shows them cached.
- Generate voice and music with `voice takes` and `music`, not with other CLIs: they do the takes, checks and caching.
- **At most three pieces of music per film**, counted over all runs (normally one `music --variants 3`). Pick the best of them and cut it to the film. A fourth piece only when the user asks for more music; when none of the three fits, say what is wrong with each and ask. `--dry-run` generates nothing and does not count.

## Match the action

For a visible mechanism, audition a short section around the contact frame. Separate the transient from the material tail. A brass pawl clicks once when it seats, the wooden case resonates, and distance changes the balance. A page lands after the paper has started moving. Keep those offsets when shortening the layer. Anchor recurring sounds to the same event times as the visible mechanism so a retime moves both.

Listen once at normal speed under narration and once with the effect muted. Keep an effect when it helps locate an action, a material or a change of space. Check the exported excerpt again after a timing edit. Report what you could actually hear.

## Workflow

Read [references/workflow.md](references/workflow.md): voice (`voice check`, `voice takes` or `voice own`, `voice assemble`), timing from `audio/words.json` into clips and `scenes/cues.js`, music (`music`), SFX (`sfx kit`, `sfx place`) and the mix (`mix`, then `render --audio audio/master.wav`).

The workflow skill decides whether the film is voice-led (explainer) or music-led (launch film: the picture is cut to the track, with no voice or a short one). The rules here hold for both.
