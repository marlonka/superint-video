# Superint Video for developers

How Superint Video is built, how your coding agent drives it and how to build it yourself. The [README](../README.en.md) covers installing and the first film; the app and Studio are described in the (German) [manual](HANDBUCH.md). *Deutsch: [ENTWICKLER.md](ENTWICKLER.md).*

## How a film is made

One sentence to the coding agent is enough:

```text
Use the superint-video skill: a flat-vector explainer, 60 seconds,
topic "Why sleep cleans the brain".
```

The agent only asks about what it cannot decide well itself, such as screenshots of the look you want. Then it works in steps that each leave a file in the project: research with sources, three concepts, script, beats, style frames, scenes, sound, review, polish and render. The polish pass runs by itself before every render: fresh eyes walk the film one still at a time (one every 10 seconds), fix what stands out and add detail, in one to three rounds. After you accept the film, a report follows with a making-of.

- **One world instead of slides.** Every picture is a pure function of time, and every movement hangs on a word of the voice.
- **Research that holds.** Every claim in the film has a source in the claim register. Three concepts and three script drafts compete.
- **Sound that sits.** Several takes per paragraph, transcribed and measured against the script. The music follows the real word times, the master is at −14 LUFS.

## Three parts, one tool

| Part | Decides | Included |
| --- | --- | --- |
| **Workflow skill** | What kind of film, how it is planned, written and checked | [`superint-explainer`](../skills/superint-explainer/SKILL.md) for explainers, [`superint-launch`](../skills/superint-launch/SKILL.md) for launch, update and product films (built on [cinetic](https://github.com/Leonxlnx/cinetic)), [`superint-rebuild`](../skills/superint-rebuild/SKILL.md) to rebuild an existing video as an editable film, measured against it frame by frame |
| **Style preset** | The look: colour, light, type, shapes, characters, motion | `flat-explainer`, `miniature-3d` (with its own skill [`superint-miniature`](../skills/superint-miniature/SKILL.md)), `faltwerk` (with its own skill [`superint-faltwerk`](../skills/superint-faltwerk/SKILL.md)), `lernwerk`, `launch`, `blank`, and more in families, such as `chalkboard`, `ukiyoe`, `silkscreen-poster`, `pixel-diorama`, `archive-lighttable` and `vintage-collage`, all listed in [`styles.md`](../skills/superint-video/references/styles.md) |
| **References** | What the agent measures its pictures against | Your stills and screenshots, on the preset or in the project |

On top come the tool skill [`superint-video`](../skills/superint-video/SKILL.md) and the sound skill [`superint-audio`](../skills/superint-audio/SKILL.md). The rules in skills and presets are a floor, not a ceiling: a stronger model may do better and explains why in the report. A style travels as one file (`<name>.superint-style.zip`).

## The command line

Every step is a command, and every command prints JSON. The CLI never writes text itself: your agent writes every prompt for voice or music.

```powershell
superint-video new .\sleep --preset flat-explainer --topic "Why sleep cleans the brain" --seconds 60
superint-video studio .\sleep --background    # brings Studio back
superint-video voice takes .\sleep            # takes per paragraph, transcribed and measured
superint-video voice own .\sleep --wait       # or: your own voice, recorded in Studio
superint-video music .\sleep                  # music variants, measured
superint-video sfx kit .\sleep                # sounds from Earshot, placed on frames with sfx place
superint-video mix .\sleep                    # ducking, master at −14 LUFS
superint-video review .\sleep                 # contact sheet and worksheet for the review round
superint-video polish .\sleep                 # last look before the render: the next still
superint-video polish .\sleep --accept        # record the finished walk
superint-video render .\sleep --audio audio/master.wav --output renders/video.mp4
superint-video listen .\sleep\renders\video.mp4 --project .\sleep --local  # local WAV for the agent
superint-video capture window excel --project .\sleep   # picture of an open program to rebuild from (once allowed under Setup)
superint-video doctor --json                  # finds Chrome, FFmpeg, Earshot and the API keys
```

Without a folder, a new film goes into the films folder. Every command and option is in `superint-video <command> --help` and in the [manual](HANDBUCH.md).

## Where things are

| What | Where |
| --- | --- |
| Program (setup) | `%LOCALAPPDATA%\Programs\Superint Video`; this folder is on the user's PATH |
| Program (ZIP) | wherever you unpacked it |
| Settings, film list, own styles | `%USERPROFILE%\.superint-video` (`SUPERINT_HOME`) |
| API keys saved in the app | `%USERPROFILE%\.superint-video\keys.dat`, encrypted with DPAPI for your Windows account and for this app; on a Mac a file only you can read |
| Films | `Videos\Superint Video` (`SUPERINT_FILMS` or Setup) |
| The agent's skills | `%USERPROFILE%\.claude\skills\`, `%USERPROFILE%\.codex\skills\`, `%USERPROFILE%\.gemini\config\skills\` or `%USERPROFILE%\.copilot\skills\` |

`superint-video.exe` is the Rust CLI with the embedded Studio (Svelte 5), scene runtime and presets. `Superint Video.exe` is only a small launcher without a console window that runs `superint-video app` from its own folder. Both belong in the same folder.

## API keys while developing

The app stores keys encrypted. A `.env` file (template: [`.env.example`](https://github.com/marlonka/superint-video/blob/main/.env.example)) or environment variables still work and win: environment before `.env` before the app. The tool looks at `SUPERINT_ENV`, else the first `.env` above the project, the working folder or the program. The file is in `.gitignore` but lies there unencrypted, and any coding agent in the repository can read it. When keys come from a `.env`, Setup offers "Move into the app": the keys go into the app encrypted, and a file that held nothing but keys goes to the recycle bin. `doctor --json` shows names and sources, never values.

## Building from source

You need Windows x64 (for a Mac see below), Rust 1.100 with the MSVC build tools, Node.js 26.15.1 LTS and npm 12.2.3. For the installer also [Inno Setup 6](https://jrsoftware.org/isinfo.php):

```powershell
winget install --id JRSoftware.InnoSetup --exact --scope user
git clone https://github.com/marlonka/superint-video
cd superint-video
.\scripts\build.ps1
```

`build.ps1` builds Studio, checks types, formatting, the schema and every test, and puts into `dist\`:

| File | For |
| --- | --- |
| `Superint-Video-Setup.exe` | the installer the README links to (only with Inno Setup) |
| `superint-video-<version>-windows-x64.zip` | the same to unpack, without installing |
| `Superint Video.exe`, `superint-video.exe` | the launcher and the CLI, to try straight from `dist\` |
| `SHA256SUMS.txt` | checksums |

The build clears older packages out of `dist\`; they are on the releases page. While the app runs from `dist\`, Windows locks the EXE: run `.\dist\superint-video.exe app --stop` first. The installer script is [`packaging/setup.iss`](https://github.com/marlonka/superint-video/blob/main/packaging/setup.iss).

On a Mac (Rust through rustup, Node.js with npm, the Xcode Command Line Tools) `./scripts/build-mac.sh` builds the same for Apple chips and Intel, one file per program for both (`lipo`). It writes `dist/Superint Video.app` (launcher and CLI in `Contents/MacOS`, skills, prompts and documentation in `Contents/Resources`, signed ad hoc), plus `dist/Superint-Video-macOS.zip` and `dist/SHA256SUMS-macos.txt`. The `Info.plist` template and the icon are in [`packaging/macos`](https://github.com/marlonka/superint-video/tree/main/packaging/macos). Without a Mac, the "macOS build" workflow builds the ZIP for every pull request, starts the app from the bundle and renders the starter project; the ZIP is attached there as an artifact.

Tests, the project format and releases are covered in [CONTRIBUTING.md](../CONTRIBUTING.md), the format in [FORMAT.md](FORMAT.md), the interfaces in [INTERFACES.md](INTERFACES.md).

## Maintaining the agent skills

Keep the skill description specific to the task. Put project invariants, the expected result and the check that proves it in the entry point. Link longer command tables and specialist workflows where they become relevant. OpenAI's [GPT-6.2 prompting guidance](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.2-astra) covers concrete tool examples and verification. The [GPT-6.3 guidance](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.3-astra) and [skill design guidance](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra) explain how to reduce unrelated instructions and compare changes against the same tasks.

For [Claude Opus 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6), name the decision that needs research and stop once the evidence resolves it. For [Claude Sonnet 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-6), state the current project, completed steps and next check when resuming. Keep requested approval points explicit.

Use [Google's prompting guide](https://aistudio.google.com/docs/prompting-strategies) and [Gemini 4 migration guidance](https://docs.cloud.google.com/gemini/platform/models/migrate) to check examples for conflicting instructions. Treat media support in [Gemini 4 Neon](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-4-neon) and [GPT-6.3 Astra](https://openai.com/index/introducing-gpt-6-3-astra/) separately from the input tools a host exposes. Test the same output with an audio-capable session and a session limited to measurements.

Before shipping, try a short silent film, a change to an existing clip, a supplied script and a new film based on a copy. Check which skill loads, whether unrelated files stay intact and whether the requested output can be opened. For new visuals, compare the first frame, a transition and the densest shot in all supported formats.
