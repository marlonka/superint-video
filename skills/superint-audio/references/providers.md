# Voice and music providers

| Job | Google AI Studio (`GEMINI_API_KEY`, default) | OpenRouter (`OPENROUTER_API_KEY`) |
| --- | --- | --- |
| Narration | `gemini-3.8-flash-tts` | `elevenlabs/eleven-v4-turbo`, or `google/gemini-3.8-flash-tts` |
| Word timings | `gemini-transcribe-1` | `microsoft/mai-transcribe-2`, or `google/gemini-3.5-transcribe` |
| Music | `lyria-4` (default), `lyria-3.5` | `google/lyria-3-pro-preview` |

- Lyria 4 uses the Gemini API through Google AI Studio, even with Google Cloud set up. It requires `GEMINI_API_KEY` and never falls back to Lyria 3. With no Gemini key, new films default to Lyria 3 Pro on Google Cloud (`lyria-3-pro-preview`) or OpenRouter (`google/lyria-3-pro-preview`).
- Gemini Transcribe 1 handles word timings and smart dictation on AI Studio and Cloud projects in `eu` or `us`. With global or express Cloud access alone, use the existing `gemini-3.5-transcribe`. OpenRouter alone uses `microsoft/mai-transcribe-2`. Leave `transcription` out of new presets unless the user requests a specific model.
- Other Google models prefer Google Cloud when configured. An explicit `lyria-3.5` uses Lyria 3 Pro there. Check `nameOnRoute` in `superint-video models`. IDs with a `/` use OpenRouter. OpenAI models can handle dictation and style analysis.
- `superint-video models` says which model does which job for new films, through which provider now, and what else is known to fit. When the user asks for another model or voice, run `models check <id> --job <job>` first (it costs nothing and says whether the keys reach it); for this film only, name it in `voice.md` or `music-prompt.md`; for every new film, `models set <job> <id>` after the user agrees.
- Defaults come from the models the user chose in Setup (`doctor --json` → `chosen`), then the project's `preset.json` (`narration`, `transcription`, `music`); `voice.md` and `music-prompt.md` override both per project with `model:` (and `transcription:` in `voice.md`). Respect the user's choice: name another model in `voice.md` only when the film needs it, and say why in the report. Without a voice for the other route, the tool takes that route's default voice (Sadaltager or daniel).
- To switch provider, change the model IDs there; nothing else changes. Then read that provider's file before writing a prompt, because tag syntax, voices, limits and prompting differ:
  - [references/google-ai-studio.md](google-ai-studio.md): Gemini TTS, Gemini Transcribe, Lyria
  - [references/openrouter.md](openrouter.md): ElevenLabs v4 Turbo, MAI-Transcribe-2, Lyria
- For models with alternate routes, the CLI tries Google Cloud, AI Studio and OpenRouter as available after a rate limit or a 401, 403 or 404 refusal. Report which provider failed. A music request that returns no audio or a recitation block is retried once. If it fails again, revisit the musical description and avoid naming a song or artist.
- With only `OPENROUTER_API_KEY`, leave the music model unset or use `google/lyria-3-pro-preview`. With only `GEMINI_API_KEY`, OpenRouter-only models such as ElevenLabs are out of reach.
- A new provider needs an adapter in the CLI (`src/providers/`) and its own provider file here with access, prompting and house rules.
- A synthetic voice of its own (a brand voice, a character, a replica of the user's voice) comes from Google's Voices API: design, remix or, with consent, replicate it; the provider file says how. The user speaking the film themselves is the own-voice route above, not this. Its `voice_…` ID then goes into `voice.md` like a prebuilt name.
- The provider file is Google's and our best practice, not a script. A model or prompt that sounds better by ear and by measurement wins; write down what you changed in the report.
