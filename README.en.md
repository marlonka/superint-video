<p align="right"><a href="README.md">Deutsch</a></p>

# Superint Video

Make animated explainers, product videos and short clips with your coding agent. Describe the film you want and your agent builds the scenes and sound. You can watch and edit the film in Studio. Superint Video renders the MP4 on your computer.

**[Download for Windows 10 or 11 (64-bit)](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Setup.exe)** · **[Download for macOS 11 or later (Apple silicon and Intel)](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-macOS.zip)** · [![Version 0.21.1](https://img.shields.io/badge/Version-0.21.1-2e8b57?style=flat-square)](https://github.com/marlonka/superint-video/releases/latest)

## Your first film

1. **Install Superint Video.** On Windows, run the installer. On Mac, unzip the download and drag the app into Applications. Both downloads are unsigned. [Installation help in German](docs/HANDBUCH.md#installieren)
2. **Set up your coding agent.** In **Setup**, choose **Add the skills** next to your agent. The skills teach it how to use Studio. Install any missing tools for video and sound here too. On Mac this requires [Homebrew](https://brew.sh/).
3. **Describe your idea under New film.** To try the example below, choose *Swiss motion* and **No voice**.

   > Show ten seconds at Bahnhofplatz at 7:40 a.m.. A red tram crosses the screen. The station clock ticks and the tram bell rings twice. Open with “Die Stadt im Takt” as the title.

4. **Click Copy prompt.** Paste the text into a new session with your coding agent and send it. Leave Superint Video open to watch the film take shape.

![Studio showing a red tram in the preview, the review on the right and a timeline with scenes and sound below](docs/images/studio-en.png)

Look for your film in `Videos\Superint Video` on Windows or `Movies/Superint Video` on Mac. [More film ideas](prompts/README.md)

## Which model should I use?

Choose the model in your coding agent. These recommendations are for sessions with access to local files and a terminal, as of December 11, 2026.

| Coding agent | Recommended model |
| --- | --- |
| [ChatGPT Codex](https://openai.com/codex/) | [GPT-6.3 Astra](https://openai.com/index/introducing-gpt-6-3-astra/) |
| [Google Antigravity](https://antigravity.google/) | [Gemini 4 Neon](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/) |
| [Claude Code](https://claude.com/product/claude-code) | [Claude Opus 5.5](https://www.anthropic.com/claude/opus), or try [Claude Fable 5.2](https://www.anthropic.com/claude-fable-and-mythos-5-2) for complex scenes |
| [GitHub Copilot](https://github.com/features/copilot) | Claude Opus 5.5, Gemini 4 Neon or GPT-6.2 Astra, depending on your [plan and app](https://docs.github.com/en/copilot/reference/ai-models/supported-models) |

**Using Hermes or another agent?** Under **Setup → Other coding agent**, save [all seven skills as a ZIP](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Skills.zip) and copy the installation instructions for your agent. [Manual setup in German](docs/HANDBUCH.md#die-app-startseite-und-einrichtung)

Superint Video is free and needs no account of its own. Your agent and optional AI services may charge for use. You can make the sample film without a separate API key. If your session accepts audio, your agent can [listen to the mix](docs/HANDBUCH.md#tonprüfung) directly.

[Manual in German](docs/HANDBUCH.md) · [Privacy](docs/HANDBUCH.md#datenschutz-und-ki-kennzeichnung) · [Get help](https://github.com/marlonka/superint-video/issues/new/choose) · [For developers](docs/DEVELOPERS.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

[MIT License](LICENSE) · Built with [cinetic](https://github.com/Leonxlnx/cinetic), [Earshot](https://github.com/Leonxlnx/earshot) and [motion-library-skill](https://github.com/ronkenx9/motion-library-skill) · [Third-party notices](THIRD_PARTY_NOTICES.md)
