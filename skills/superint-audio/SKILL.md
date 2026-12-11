---
name: superint-audio
description: Voice, music, sound effects and mix for Superint Video - AI narration with word timings, the user's own voice, films without a voice, generated music, Earshot SFX and a mastered mix via the CLI. Use when a project needs any of these, when no API key is set up, or when switching providers (Google AI Studio, OpenRouter). Read superint-video first.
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

Music is generated only with a music route; without one the film has none, or a licensed track the user supplies (into `assets/`, onto the `music` track). The built-in sound bank needs Earshot and no key. You can also use original, locally generated WAVs as audio clips. `mix` and `render` work with whatever is there. Never stall a film to wait for a key, and never switch the route on your own. Read [references/own-voice.md](references/own-voice.md) before a film with the user's own voice, without a voice or without a key.

## Providers are configuration, not code you write

| Job | Google AI Studio (`GEMINI_API_KEY`, default) | OpenRouter (`OPENROUTER_API_KEY`) |
| --- | --- | --- |
| Narration | `gemini-3.8-flash-tts` | `elevenlabs/eleven-v4-turbo`, or `google/gemini-3.8-flash-tts` |
| Word timings | `gemini-3.5-transcribe` | `microsoft/mai-transcribe-2`, or `google/gemini-3.5-transcribe` |
| Music | `lyria-3.5` | `google/lyria-3-pro-preview` |

- The route follows the model ID: an ID with a `/` goes through OpenRouter, any other is Google's. Google's models go through Google Cloud (Gemini Enterprise Agent Platform: the user's Google sign-in or `GOOGLE_CLOUD_API_KEY`) when that is set up, else through Google AI Studio; same IDs, same prompting, except that Lyria 3.5 runs as `lyria-3-pro-preview` there. OpenAI's models (`gpt-…`) only write down the user's dictations in the app; the tool refuses them for a film.
- `superint-video models` says which model does which job for new films, through which provider now, and what else is known to fit. When the user asks for another model or voice, run `models check <id> --job <job>` first (it costs nothing and says whether the keys reach it); for this film only, name it in `voice.md` or `music-prompt.md`; for every new film, `models set <job> <id>` after the user agrees.
- Defaults come from the models the user chose in Setup (`doctor --json` → `chosen`), then the project's `preset.json` (`narration`, `transcription`, `music`); `voice.md` and `music-prompt.md` override both per project with `model:` (and `transcription:` in `voice.md`). Respect the user's choice: name another model in `voice.md` only when the film needs it, and say why in the report. Without a voice for the other route, the tool takes that route's default voice (Sadaltager or daniel).
- To switch provider, change the model IDs there; nothing else changes. Then read that provider's file before writing a prompt, because tag syntax, voices, limits and prompting differ:
  - [references/google-ai-studio.md](references/google-ai-studio.md): Gemini TTS, Gemini Transcribe, Lyria
  - [references/openrouter.md](references/openrouter.md): ElevenLabs v4 Turbo, MAI-Transcribe-2, Lyria
- AI Studio is the default because the OpenRouter credits are limited. At a daily limit the tool switches by itself, Google Cloud → AI Studio → the same model on OpenRouter, as far as the keys reach, and says so; never wait for the reset. It switches the same way when a way turns the request away (401, 403 or 404: not signed in for it, not allowed, model not there) while another way is set up; tell the user which way did not work, so they can repair it under Setup. A `--dry-run` names the way the real run asks first. When OpenRouter answers 402, switch the route rather than retrying. A music model that answers without music (no audio, or Google's copyright/recitation block) is asked once more by itself and says so; when the second try fails too, reword the prompt (another tempo, key or instrumentation), never name a real song or artist.
- One key is enough. With only `OPENROUTER_API_KEY`, the AI Studio models (`gemini-…`, `lyria-…`) run through OpenRouter by themselves; with only `GEMINI_API_KEY`, OpenRouter-only models such as ElevenLabs are out of reach, and the command says so before it costs anything.
- A new provider needs an adapter in the CLI (`src/providers/`) and its own provider file here with access, prompting and house rules.
- A synthetic voice of its own (a brand voice, a character, a replica of the user's voice) comes from Google's Voices API: design, remix or, with consent, replicate it; the provider file says how. The user speaking the film themselves is the own-voice route above, not this. Its `voice_…` ID then goes into `voice.md` like a prebuilt name.
- The provider file is Google's and our best practice, not a script. A model or prompt that sounds better by ear and by measurement wins; write down what you changed in the report.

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

## Workflow

Read [references/workflow.md](references/workflow.md): voice (`voice check`, `voice takes` or `voice own`, `voice assemble`), timing from `audio/words.json` into clips and `scenes/cues.js`, music (`music`), SFX (`sfx kit`, `sfx place`) and the mix (`mix`, then `render --audio audio/master.wav`).

The workflow skill decides whether the film is voice-led (explainer) or music-led (launch film: the picture is cut to the track, with no voice or a short one). The rules here hold for both.

## CLI

| Command | Use |
| --- | --- |
| `voice check <dir>` | Rules for `voice.md` (for `source: own` only those that apply to a reader); exit 2 on errors |
| `voice takes <dir> [--dry-run] [--takes N] [--paragraphs 2,4]` | Takes per paragraph, transcribed and measured, into `audio/takes/report.json` |
| `voice own <dir> [--wait] [--timeout 540] [--file <audio> [--paragraph N]]` | The user's own voice: opens Studio's recording view and, with `--wait`, returns when every paragraph is recorded (exit 3 when time ran out: run it again); `--file` takes a recording instead, whole or for one paragraph. Without flags it prints the state |
| `voice assemble <dir> [--pick auto]` | `audio/voice.wav` and `audio/words.json` with seconds and frames, from TTS takes or the user's recordings; says whether the word times are `measured` or `estimated` |
| `transcribe <file> [--reference voice.md] [--terms a,b]` | Word times and errors for any audio file |
| `music <dir> [--variants 3] [--dry-run]` | Checks `music-prompt.md`, generates and measures variants (1–3; three pieces per film in all unless the user asks for more) |
| `sfx list [--category <c>]` | The Earshot bank: timing, loudness, pitch range per sound |
| `sfx kit <dir>` | Renders `audio/kit.json` through Earshot into `audio/sfx/` and audits every take; exit 2 on problems |
| `sfx place <dir>` | Puts the cues of `sfx.json` on the `sfx` track by each take's measured sync point |
| `listen <file> --local [--project <dir>] [--start s --end s]` | Local WAV for an audio-capable session, up to 60 seconds, no key or upload |
| `listen <file> [--project <dir>] [--question …] [--video <mp4>] [--start s --end s]` | A hosted audio model listens through Earshot; answer in `process/listen/` |
| `mix <dir>` | Ducking, music under the voice, −14 LUFS and a true-peak limiter into `audio/master.wav`; with no audio clips a silent master (`"silent": true`) |

The sound bank and hosted review require Earshot on PATH (or `SUPERINT_EARSHOT`). Direct listening does not. Keys come from the app's Setup (`superint-video app`) or a `.env`; never ask for one in the chat, and never print, log, commit or paste them.
