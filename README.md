<p align="right"><a href="README.en.md">English</a></p>

# Superint Video

Mit Superint Video erstellst du zusammen mit deinem Coding-Agenten animierte Erklärfilme, Produktvideos und kurze Clips. Du beschreibst die Idee. Dein Agent baut die Szenen und vertont sie. Im Studio kannst du den Film ansehen und bearbeiten. Die fertige MP4 entsteht auf deinem Rechner.

**[Download für Windows 10 oder 11 (64 Bit)](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Setup.exe)** · **[Download für macOS 11 oder neuer (Apple Silicon und Intel)](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-macOS.zip)** · [![Version 0.22.2](https://img.shields.io/badge/Version-0.22.2-2e8b57?style=flat-square)](https://github.com/marlonka/superint-video/releases/latest)

https://github.com/user-attachments/assets/3fa0b756-88aa-4050-9a63-431890d4fa1e

[„Die Stadt im Takt“ herunterladen](https://github.com/marlonka/superint-video/releases/download/v0.21.1/Die-Stadt-im-Takt.mp4) · 10 Sekunden · Full HD · MP4 · 20 MB

## Dein erster Film

1. **Installiere Superint Video.** Unter Windows öffnest du das Setup. Auf dem Mac entpackst du das ZIP und ziehst die App in „Programme“. Beide Downloads sind noch unsigniert. [Hilfe beim ersten Start](docs/HANDBUCH.md#installieren)
2. **Richte deinen Coding-Agenten ein.** Wähle in der **Einrichtung** bei deinem Agenten **Skills hinzufügen**. Die Skills erklären ihm, wie er das Studio bedient. Installiere dort auch die fehlenden Werkzeuge für Bild und Ton. Auf dem Mac brauchst du dafür [Homebrew](https://brew.sh/).
3. **Beschreibe deine Idee unter „Neuer Film“.** Für das Beispiel unten wählst du den Stil *Neutral* und **Ohne Stimme**. Für die 3D-Aufnahmen braucht dein Agent zusätzlich [Blender](https://www.blender.org/download/).

   > Baue in Blender eine Miniaturstadt zur blauen Stunde. Beginne ganz nah an der tickenden Bahnhofsuhr. Es ist 7.40 Uhr, auf dem Zifferblatt steht „Die Stadt im Takt“. Folge der roten Straßenbahn der Linie 4, während sie zweimal klingelt. Zeige von oben die Messingzahnräder neben den Gleisen. Erst am Schluss sieht man, dass die ganze Stadt in einer goldenen Taschenuhr steckt. Zehn Sekunden mit Spieluhrmusik.

4. **Klicke auf „Prompt kopieren“.** Füge den Text in eine neue Sitzung deines Coding-Agenten ein und schick ihn ab. Lass Superint Video offen, um die Fortschritte zu sehen.

![Superint Video zeigt die rote Linie 4 in einer Miniaturstadt. Unter der Vorschau liegen vier Kameraeinstellungen und getrennte Spuren für Spieluhr, Ticken, Schienen und Glocke.](docs/images/studio-de.png)

Deinen Film findest du unter `Videos\Superint Video`, auf dem Mac unter `Filme/Superint Video`. [Weitere Filmideen](prompts/README.md)

## Welches Modell soll ich wählen?

Wähle das Modell in deinem Coding-Agenten. Unsere Empfehlungen vom 22. Dezember 2026 gelten für Sitzungen mit Zugriff auf lokale Dateien und die Kommandozeile.

| Coding-Agent | Empfehlung |
| --- | --- |
| [ChatGPT Codex](https://openai.com/codex/) | [GPT-6.3 Astra](https://openai.com/index/introducing-gpt-6-3-astra/) |
| [Google Antigravity](https://antigravity.google/) | [Gemini 4 Neon](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/) |
| [Claude Code](https://claude.com/product/claude-code) | [Claude Sonnet 5.6 für einzelne Änderungen und Claude Opus 5.6 für komplexe Filme](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| [GitHub Copilot](https://github.com/features/copilot) | Claude Opus 5.6, Gemini 4 Neon oder GPT-6.3 Astra, je nach [Tarif und Anwendung](https://docs.github.com/en/copilot/reference/ai-models/supported-models) |

**Hermes oder ein anderer Agent?** Unter **Einrichtung → Anderer Coding-Agent** kannst du [alle sieben Skills als ZIP](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Skills.zip) speichern und einen Installationsauftrag kopieren. [Manuelle Einrichtung](docs/HANDBUCH.md#die-app-startseite-und-einrichtung)

Superint Video ist kostenlos und braucht kein eigenes Konto. Für deinen Agenten und optionale KI-Dienste können Kosten entstehen. Der Beispielfilm braucht keinen zusätzlichen API-Schlüssel. Wenn deine Sitzung Audio annimmt, kann dein Agent die [Tonmischung direkt prüfen](docs/HANDBUCH.md#tonprüfung).

## Nach einem Update

Deine Filme, eigenen Stile und gespeicherten Modellwünsche bleiben erhalten. Aktualisiere die Skills deines Coding-Agenten in der **Einrichtung**. Unter **KI-Modelle** zeigt **Auf empfohlene Modelle wechseln** die neuen Vorschläge, wenn du Modelle selbst eingestellt hast. Erst **Speichern** übernimmt sie. Leere Felder folgen den Empfehlungen automatisch.

Installiere Updates über die App oder die [offiziellen Releases](https://github.com/marlonka/superint-video/releases). Halte deinen Browser und FFmpeg aktuell. Öffne nur vertrauenswürdige Projekte und Stile, da Szenen JavaScript ausführen.

[Handbuch](docs/HANDBUCH.md) · [Datenschutz](docs/HANDBUCH.md#datenschutz-und-ki-kennzeichnung) · [Hilfe](docs/HANDBUCH.md#fehler-beheben) · [Für Entwickler](docs/ENTWICKLER.md) · [Änderungen](CHANGELOG.md) · [Mitmachen](CONTRIBUTING.md) · [Sicherheit](SECURITY.md)

[MIT-Lizenz](LICENSE) · Mit Beiträgen aus [cinetic](https://github.com/Leonxlnx/cinetic), [Earshot](https://github.com/Leonxlnx/earshot) und [motion-library-skill](https://github.com/ronkenx9/motion-library-skill) · [Drittanbieterhinweise](THIRD_PARTY_NOTICES.md)
