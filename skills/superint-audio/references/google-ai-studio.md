# Google AI Studio: Gemini TTS, Gemini Transcribe, Lyria

Use `GEMINI_API_KEY` through the CLI. Check [provider selection](providers.md) for projects with multiple keys. Recheck the relevant section if a call fails with 400 or 404.

The tool's checks follow the rules below: `voice check` for the voice text, `music` for the Lyria prompt. The rules here are the reason for each check; when a check and this page disagree, this page wins and the check is a bug.

## Standard prices and tiers (speech checked 2026-11-04, music 2026-12-15)

| Model | Price | In practice | Free tier |
| --- | --- | --- | --- |
| `gemini-3.8-flash-tts` | $0.50 / 1M text tokens in, $9.00 / 1M audio tokens out (25 audio tokens per second) | ≈ $0.00225 per 10 s of speech | yes |
| `gemini-3.5-transcribe` | $2.00 / 1M audio in, $12.00 / 1M text out | ≈ $0.005 per minute | yes |
| `lyria-4` | $0.10 per request | $0.30 for three variants | no |
| `lyria-3.5` | $0.08 per song | | no |
| `lyria-3-clip-preview` | $0.04 per 30 s clip | | no |

TTS prices double on 1 January 2027. Batch and Flex tiers cost half for TTS when a job may wait. Voice remixing and replication need a paid project (Tier 1+). A 60 s film with three takes per paragraph costs about $0.04 in voice, under $0.01 in transcription and $0.30 for three Lyria 4 variants. Music stops at three pieces per film unless the user asks for more.

## Gemini 3.8 Flash TTS (narration, default)

**Access through AI Studio** (Interactions API)
- `POST https://generativelanguage.googleapis.com/v1beta/interactions` with header `x-goog-api-key`.
- Body:
  - `model: "gemini-3.8-flash-tts"`, the only TTS model we use.
  - `input: [{type: "user_input", content: [{type: "text", text, annotations: [{type: "speech_metadata", style}]}]}]`
  - `response_format: {type: "audio"}`, optionally with `mime_type` (`audio/wav` default, `audio/l16`, `audio/mulaw`, `audio/alaw`) and `sample_rate` (24000, 16000 or 8000)
  - `generation_config: {speech_config: [{voice: "Charon"}]}` for one speaker. Two speakers: `{speakers: [{speaker, voice}]}`, prebuilt voices only.
- Output: a WAV file, 24 kHz mono 16-bit, base64 in the last `steps[type=model_output].content[type=audio].data`. Streaming returns headerless PCM.
- Limits: 8,192 input tokens and 16,384 output tokens per request (model page). Text in, audio out only.
- 30 prebuilt voices with a descriptor each:
  - Zephyr (bright), Puck (upbeat), Charon (informative), Kore (firm), Fenrir (excitable), Leda (youthful), Orus (firm), Aoede (breezy)
  - Callirrhoe (easy-going), Autonoe (bright), Enceladus (breathy), Iapetus (clear), Umbriel (easy-going), Algieba (smooth), Despina (smooth), Erinome (clear)
  - Algenib (gravelly), Rasalgethi (informative), Laomedeia (upbeat), Achernar (soft), Alnilam (firm), Schedar (even), Gacrux (mature), Pulcherrima (forward)
  - Achird (friendly), Zubenelgenubi (casual), Vindemiatrix (gentle), Sadachbia (lively), Sadaltager (knowledgeable), Sulafat (warm)

- German is supported; the language is detected from the text (130+ languages).
- Google Cloud's migration guide calls the 3.8 TTS models Gemini-Enterprise-only, while the Gemini API docs list them. `doctor --online` checks which models the key sees.

**Model:** always `gemini-3.8-flash-tts` (best fidelity and acting, difficult pronunciation, dialects, long-form stability). Not Flash-Lite, not even for drafts.

**Choosing the voice** (five ways, all usable as `voice:` in `voice.md`)
1. One of the 30 prebuilt voices above.
2. The Extended Voice Library: hundreds of voices by language, accent, gender, pitch, persona and context (`GET /v1beta/voices?language_code=de-DE&context=Narrator`). Look here first for a German narrator with a regional colour.
3. Voice design: a new `voice_…` persona from a description (below).
4. Voice remixing: a new `voice_…` from an existing voice plus a relative change (below).
5. Voice replication: the user's own voice from a recording, with their consent (below).

**Prompting** (Google's speech-generation guide)
- The `text` field is read as a verbatim transcript. Any direction written into it is spoken aloud.
- Google's workflow: build the character once (a voice that already sounds right), synthesize with an **empty `style` first**, and add a short `style` only for the turns that need a change. Reuse the exact same short string where you want one consistent baseline. Most requests need no style at all.
- `speech_metadata.style` is for sustained delivery across a turn: emotion, pace, prosody, pitch, volume ("calm, warm and curious, measured pace", "speaking slowly", "high pitch, excited inflection"). When the mood shifts inside a passage, split it into separate paragraphs with their own style rather than writing a longer style.
- Never put age, gender, names or a permanent accent into `style`; that is the voice's job (choose, design or remix one). Never add meta-instructions such as "keep the same timbre" or "do not switch speaker identity": extra prompt text causes drift. Long "Audio Profile" or "Director's Notes" blocks from older models are the most common cause of drift.
- Point-in-time events go inline in angle brackets, **in English even in a German text**, and only human vocalisations, never sound effects: `<short pause>`, `<long pause>`, `<breath>`, `<heavy breath>`, `<exhales>`, `<sigh>`, `<laugh>`, `<chuckle>`, `<giggle>`, `<gasp>`, `<cough>`, `<throat-clearing>`, `<whispers>`, `<yawn>`, `<phew>`, `<tsk>` and more (`voice check` knows the full list).
- Pauses also come from commas, dashes (`--`) and ellipses. Emphasis comes from CAPITALS on a single word ("This is a VERY important point"), combined with punctuation.
- Natural disfluencies ("uh", "hm", "I think... so") make conversational speech sound real. For a narrator, write clean spoken sentences instead; use disfluencies only for characters.
- Two speakers in one request: prebuilt voices only, at most two, one `content` item per turn with `speech_metadata.speaker`. Designed or replicated voices in a dialogue: one request per turn, then join the turns (request `audio/l16` or strip the 44-byte WAV header before concatenating).
- Normalise numbers, dates, units and abbreviations into words, as for ElevenLabs in [openrouter.md](openrouter.md).
- The guide gives no pronunciation syntax. Test names such as "Claude" per voice and fall back to respelling.

**House rules**
- One `user_input` item per paragraph. The `style` stays the same for the whole film unless the concept calls for a change.
- Request WAV 24 kHz. Generate 2–3 takes per paragraph and keep the best.
- Voice: decided once per house style after a listening test on the same text. The house voice is **Sadaltager**; Charon is as good but heard more often. A brand or a character that needs its own voice gets a designed or remixed one, auditioned the same way.

## Voice design, remixing and replication (Voices API)

All three create a stored `voice_…` ID in the Google project (200 per project, deleted after one year without use) that works with both 3.8 TTS models. Superint Video has no command for them yet: create the voice in Google AI Studio (Generate speech → Voice design) or with one `POST /v1beta/voices` request, then write the ID into `voice.md` (`voice: voice_abc123`). Record the ID, the description and the preview in `audio/voices/<name>.md` so the voice can be recreated.

**Design** a new persona when no prebuilt or library voice fits (a brand voice, a character).
- `{"store": true, "voice": {"model": "gemini-3.8-flash-tts", "type": "prompted", "display_name": "…", "gender": "male", "language_code": "de-DE", "prompted": {"input": "<description>"}}}`. The response holds `id` and a WAV `sample_audio` preview: listen before using it.
- The description holds the permanent traits: age, gender, timbre, texture, regional accent, baseline delivery. One or two clear sentences ("A warm, thoughtful astronomer in his late 60s with a gentle British accent, speaking with quiet wonder."); long or contradictory paragraphs give less consistent voices.
- Situational emotion stays in `style` per paragraph.

**Remix** an existing voice when it is close but not right.
- Same request with `prompted.base_voice` (a prebuilt name such as `Sadaltager`, a library ID or a `voice_…`) and `prompted.input` describing only the **relative change**: "Make the voice sound 20 years older with a deeper, slightly gravelly timbre while keeping the friendly warmth."
- Language and accent of the base voice stay unless the input changes them. Change one or two traits per step, listen to each preview, then chain the next remix on the new ID. The base voice is never modified.

**Replicate** a real voice only for the user's own voice (or a speaker who gives consent themselves), never to imitate anyone else.
- Needs two real recordings of the same adult speaker on the same microphone, 24 kHz mono 16-bit WAV: 10–30 s of clean natural speech (`source_audio`) and the consent sentence in their language (`consent_audio`), German: "Ich bin der Eigentümer dieser Stimme und bin damit einverstanden, dass Google diese Stimme zur Erstellung eines synthetischen Stimmmodells verwendet."
- Synthetic speech or audio with a SynthID or C2PA watermark is rejected. `store: false` returns a `voicekey_…` valid for 7 days instead of a stored voice.
- Recordings and IDs are personal data: keep them out of Git and out of the report.

## Gemini 3.5 Transcribe (word timings, default)

**Access through AI Studio** (Interactions API)
- Upload the audio with the Files API first, then reference it:
  - `POST https://generativelanguage.googleapis.com/upload/v1beta/files` (resumable upload: `start`, then `upload, finalize`) returns `file.uri`.
  - `POST /v1beta/interactions` with `model: "gemini-3.5-transcribe"`, `input: [{type: "audio", uri, mime_type: "audio/wav"}]`.
- `generation_config.transcription_config`:
  - `language_codes: ["de-DE"]`. Empty means auto-detect.
  - `mode: {type: "verbatim", timestamp_granularities: ["word"]}` for word timings. `diarization_mode: "speaker"` adds speaker labels.
  - `mode: "smart"` cleans up the text but cannot give timestamps or speakers.
  - `custom_vocabulary: [...]`: up to 1,000 terms, best at ≤ 100. **Not allowed together with word timestamps or diarization.**
- Response: `steps[type=model_output].content[type=text]` holds the transcript. Its `annotations` hold `{type: "word_info", text, speaker, start_offset: "0.100s", end_offset: "0.400s"}`. Offsets are duration strings in seconds. There is no confidence value.
- Limits: up to 1 hour per request, 30 minutes with timestamps or diarization. Formats include WAV, MP3, FLAC, OGG, AAC, M4A, L16 and WebM.
- Google marks word timestamps as experimental: they "may degrade overall transcription accuracy".
- Measured 2026-10-31 on Gemini TTS takes: word offsets come in 0.1 s steps (3 frames at 30 fps), and each word ends where the next begins, with no gaps. At pauses they were up to 0.15 s off the level curve (median 0.6–1.8 frames over four voices). `voice assemble` snaps those edges to the measured speech.
- In the same test, a take's timed pass heard "landet" where the final file's pass heard the scripted "lernt": a single difference can come from the transcriber. Check it against a second pass (the final transcription) or by ear before rewriting the text.
- `gemini-3.5-transcribe-live` streams but has no word timestamps.
- Price: about $0.005 per minute of audio; free tier available.

**House rules**
- Give `language_codes` from the brief's language (`de-DE`): a known language transcribes more accurately than auto-detect.
- `custom_vocabulary` only for distinct names, brands and terms, not everyday words; best results with up to 100.
- Two passes per take:
  - one with `custom_vocabulary` (names, technical terms) for the word error rate
  - one with word timestamps for the timings
- Align the timed words to the script with edit distance. Word times are taken from the timed pass only.

## Lyria music

Superint's `music` command sends the text of one instrumental cue per request. With a Gemini API key it defaults to `lyria-4` through AI Studio, even when Google Cloud is configured. The CLI requests stereo WAV at the model's native 48 kHz. Google's API also supports reference audio and multi-turn edits. Superint currently accepts text only.

- **Choose the length.** Lyria 4 produces about 45–300 seconds. For a shorter film, request at least 45 seconds and cut on downbeats, keeping the final chord and its decay. For longer films, split at a pause or chapter change. Budget the variants across cues so the film stays within three pieces unless the user asks for more.
- **Write the cue.** Start with genre and mood. Describe how the instruments interact, name the tempo and key, and leave the vocal register sparse under narration. Include `Instrumental, no vocals.` Avoid names of artists, existing songs, the film's topic and special terms from the narration. Describe what should play. Lists of excluded instruments can bring them into the result.
- **Time the changes.** Use measured narration or the cut to place changes in energy. Name the total duration in the body and in `seconds`. Only the body goes to the model. Leave space after the last word for the ending.

This example `music-prompt.md` gives a 60-second cue at 96 BPM, with changes on four-bar boundaries in 4/4.

```markdown
---
seconds: 60
---
Quiet chamber pop in D major, 96 BPM, 4/4. Instrumental, no vocals.
Create a 60-second track. Keep the middle register clear for narration.
[0:00–0:10] A muted cello plucks a two-note pulse under soft felt piano.
[0:10–0:40] Brushed snare enters. Keep the piano phrases short and low.
[0:40–0:50] Bowed strings pick up the pulse and rise gently.
[0:50–1:00] Drop the drums. Resolve at 0:55 and let the chord ring to silence.
```

Run `superint-video music <dir> --dry-run --variants 1` for one planned take. Check `ok`, `model`, `provider`, `issues` and `requests`. Each uncached Lyria 4 variant normally costs $0.10. Three cost $0.30. Blocked requests are free. The same run without `--dry-run` generates audio. Check `audio/music/report.json` for the actual duration, `longEnough` and ending, then listen for stray vocals, transitions and the final chord. Align the recorded ending to the picture and run `mix`. Reuse or trim the saved track when timing changes.

**Other models.** Keep explicit settings. A film can select `model: lyria-3.5` for the earlier full-song model (about three minutes, 44.1 kHz on AI Studio) or `model: lyria-3-clip-preview` for a fixed 30-second MP3. Check `superint-video models check <id> --job music` for the actual provider and `nameOnRoute`. Google Cloud and OpenRouter use Lyria 3 Pro for full songs when no Gemini key is set.

**Mix.** Measure each cue's key and tempo (`earshot measure <file> --music` when available). Cues may differ even when the prompts name the same key. Put a key change under a pause. Start about 22 dB under the voice with another 3 dB of ducking during speech, then listen to the result. Use separate recordings or effects for rain and room tone.

## Sources

- Google, Gemini API speech generation: https://ai.google.dev/gemini-api/docs/speech-generation
- Google, Gemini 3.8 Flash TTS model page: https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash-tts
- Google Cloud, Gemini 3.8 TTS migration guide: https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/text-to-speech/migration-guide
- Google, Gemini API audio transcription: https://ai.google.dev/gemini-api/docs/transcribe
- Google Cloud, Gemini 3.5 Transcribe: https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/gemini/3-5-transcribe
- Google, Gemini API music generation: https://aistudio.google.com/docs/music-generation
- Google Cloud, Lyria prompt guide: https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/music/music-gen-prompt-guide
- Google, voice design: https://aistudio.google.com/docs/voice-design
- Google, voice remixing: https://aistudio.google.com/docs/voice-remixing
- Google, voice replication: https://aistudio.google.com/docs/voice-replication
- Google, Lyria prompt guide: https://aistudio.google.com/docs/lyria-prompt-guide
- Google, Gemini API pricing: https://aistudio.google.com/docs/pricing
