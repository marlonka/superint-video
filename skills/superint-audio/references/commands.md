# Audio commands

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
