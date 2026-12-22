<p align="right"><a href="README.md">Deutsch</a></p>

# Superint Video

Make animated explainers, product videos and short clips with your coding agent. Describe the film you want and your agent builds the scenes and sound. You can watch and edit the film in Studio. Superint Video renders the MP4 on your computer.

**[Download for Windows 10 or 11 (64-bit)](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Setup.exe)** · **[Download for macOS 11 or later (Apple silicon and Intel)](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-macOS.zip)** · [![Version 0.22.2](https://img.shields.io/badge/Version-0.22.2-2e8b57?style=flat-square)](https://github.com/marlonka/superint-video/releases/latest)

https://github.com/user-attachments/assets/3fa0b756-88aa-4050-9a63-431890d4fa1e

[Download “Die Stadt im Takt”](https://github.com/marlonka/superint-video/releases/download/v0.21.1/Die-Stadt-im-Takt.mp4) · 10 seconds · Full HD · MP4 · 20 MB

## Your first film

1. **Install Superint Video.** On Windows, run the installer. On Mac, unzip the download and drag the app into Applications. Both downloads are unsigned. [Installation help in German](docs/HANDBUCH.md#installieren)
2. **Set up your coding agent.** In **Setup**, choose **Add the skills** next to your agent. The skills teach it how to use Studio. Install any missing tools for video and sound here too. On Mac this requires [Homebrew](https://brew.sh/).
3. **Describe your idea under New film.** For the example below, choose *Blank* and **No voice**. Your agent also needs [Blender](https://www.blender.org/download/) for the 3D shots.

   > Build a miniature city in Blender at blue hour. Open on the ticking station clock. It reads 7:40 a.m. and the dial bears the title “Die Stadt im Takt”. Track alongside the red number 4 tram as it rings its bell twice. Look down at the brass gears turning beside the rails. Only in the final shot do we see the whole city inside a gold pocket watch. Ten seconds with a music box score.

4. **Click Copy prompt.** Paste the text into a new session with your coding agent and send it. Leave Superint Video open to watch the film take shape.

![Superint Video previews the red number 4 tram in a miniature city. The timeline shows four shots and separate tracks for the music box, ticking, wheels and bell.](docs/images/studio-en.png)

Look for your film in `Videos\Superint Video` on Windows or `Movies/Superint Video` on Mac. [More film ideas](prompts/README.md)

## Which model should I use?

Choose the model in your coding agent. These recommendations are for sessions with access to local files and a terminal, as of December 22, 2026.

| Coding agent | Recommended model |
| --- | --- |
| [ChatGPT Codex](https://openai.com/codex/) | [GPT-6.3 Astra](https://openai.com/index/introducing-gpt-6-3-astra/) |
| [Google Antigravity](https://antigravity.google/) | [Gemini 4 Neon](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/) |
| [Claude Code](https://claude.com/product/claude-code) | [Claude Sonnet 5.6 for focused edits and Claude Opus 5.6 for complex films](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| [GitHub Copilot](https://github.com/features/copilot) | Claude Opus 5.6, Gemini 4 Neon or GPT-6.3 Astra, depending on your [plan and app](https://docs.github.com/en/copilot/reference/ai-models/supported-models) |

**Using Hermes or another agent?** Under **Setup → Other coding agent**, save [all seven skills as a ZIP](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Skills.zip) and copy the installation instructions for your agent. [Manual setup in German](docs/HANDBUCH.md#die-app-startseite-und-einrichtung)

Superint Video is free and needs no account of its own. Your agent and optional AI services may charge for use. You can make the sample film without a separate API key. If your session accepts audio, your agent can [listen to the mix](docs/HANDBUCH.md#tonprüfung) directly.

## After an update

Your films, custom styles and saved model choices stay in place. Refresh your coding agent’s skills in **Setup**. If you have chosen specific models, use **AI models → Switch to recommended models** to preview the changes. Select **Save** to apply them. Empty fields follow recommendations automatically.

Install updates through the app or the [official releases](https://github.com/marlonka/superint-video/releases). Keep your browser and FFmpeg up to date. Only open projects and styles you trust because scenes run JavaScript.

[Manual in German](docs/HANDBUCH.md) · [Privacy](docs/HANDBUCH.md#datenschutz-und-ki-kennzeichnung) · [Get help](https://github.com/marlonka/superint-video/issues/new/choose) · [For developers](docs/DEVELOPERS.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

[MIT License](LICENSE) · Built with [cinetic](https://github.com/Leonxlnx/cinetic), [Earshot](https://github.com/Leonxlnx/earshot) and [motion-library-skill](https://github.com/ronkenx9/motion-library-skill) · [Third-party notices](THIRD_PARTY_NOTICES.md)
