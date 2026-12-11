# Starter-Prompts

Aufträge für Coding-Agenten mit den Superint-Skills. Für die manuelle Einrichtung gibt es das [Skills-Paket](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Skills.zip). Ersetze die Teile in `<spitzen Klammern>` und schicke den Text im Ordner deiner Wahl ab. Der Agent braucht Zugriff auf Dateien, Shell und (für die Recherche) Websuche, und er muss die Skills `superint-video`, `superint-audio` und den passenden Ablauf-Skill (`superint-explainer`, `superint-launch`) kennen (siehe [Handbuch](../docs/HANDBUCH.md#agenten-einrichten)).

| Datei | Wofür |
| --- | --- |
| [explainer.md](explainer.md) | Der Hauptauftrag: Erklärvideo zu einem Thema, Agent recherchiert, schreibt, gestaltet und rendert selbst |
| [miniatur.md](miniatur.md) | Erklärfilm im Look von „Videos aus Code“: eine fotografische Miniaturwelt, ganz aus Code gerechnet |
| [faltwerk.md](faltwerk.md) | Erklärfilm als Pop-up-Buch: Kapitel für Kapitel eine Doppelseite aus geschnittenem Papier, ganz aus Code gerechnet |
| [lernwerk.md](lernwerk.md) | E-Training auf weißer Seite: eine Lektion über eine Software oder ein KI-Werkzeug, mit der nachgebauten Oberfläche im Bild |
| [launch.md](launch.md) | Launch-Film, Update-Video oder Produktvideo zu einem Produkt, im eigenen Branding oder mit erfundenem |
| [short.md](short.md) | Zusätze für Hochkant-Shorts (9:16, 30–45 s) |
| [eigenes-skript.md](eigenes-skript.md) | Video zu einem Sprechertext, den du schon hast |
| [bearbeiten.md](bearbeiten.md) | Bestehendes Projekt ändern, ohne den Rest anzufassen |

Eine Datei hier ist kein Auftrag für dich, sondern für ein Modell: [style.md](style.md) ist die Anweisung, mit der Superint Video aus Referenzbildern oder einem fertigen Film einen eigenen Stil schreiben lässt („Neuen Stil erstellen“, `preset create`, `preset from-film`). Sie ist ins Programm eingebaut; wer sie ändert, baut neu.

## Aufteilung

Die Prompts sind absichtlich kurz. Was bei jedem Video gleich ist, steht an einer Stelle und wird nicht in jeden Prompt kopiert:

| Wo | Was |
| --- | --- |
| Prompt bzw. `brief.md` | Thema, Botschaft, Länge, Format, Zielgruppe, Muss/Vermeiden, Stopps, Anspruch |
| Skill `superint-video` | Das Werkzeug: Projekt, Szenen-API, CLI, Prüfen, Review-Durchgänge, Polish-Durchgang vor dem Render, Rendern |
| Ablauf-Skill (`superint-explainer`, `superint-launch`) | Wie diese Art Film geplant, geschrieben, komponiert und geprüft wird |
| Skill `superint-audio` | Stimme, Musik, SFX und Mix; je Anbieter (Google AI Studio, OpenRouter) eine eigene Datei |
| Preset (`STYLE.md`, `kit/`, `blocks/`, `references/`) | Look: Farbe, Licht, Typografie, Formen, Bewegung, Fallstricke, Bausteine, Referenzbilder |

So bleibt ein Prompt lesbar, und eine Verbesserung am Skill oder Preset wirkt sofort in allen künftigen Videos. Jeder Ablauf funktioniert mit jedem Preset.

## Tipps

- **Stopps:** Ohne Stopps arbeitet der Agent bis zum fertigen MP4 durch. `concept` hält nach den Konzepten an, `script` nach dem Skript, `frames` nach den Style-Frames, `contact` vor dem finalen Render.
- **Botschaft vorgeben:** Der eine Satz, den der Film vertreten soll (`BOTSCHAFT`, `--message`), verbessert das Ergebnis mehr als lange Stilbeschreibungen. Ohne ihn sucht sich der Agent selbst einen Winkel, und der kann an deiner Absicht vorbeigehen.
- **Ton:** Ein Film braucht keinen API-Schlüssel. Sag im Prompt, wer spricht: eine KI-Stimme (braucht einen API-Schlüssel: `GEMINI_API_KEY` oder `OPENROUTER_API_KEY`), du selbst (der Agent schreibt den Sprechtext, Studio zeigt ihn Absatz für Absatz, und du sprichst ihn ein oder gibst eine Audiodatei) oder niemand. Musik entsteht nur mit API-Schlüssel; ohne bringst du eine lizenzierte Datei mit, oder der Film bleibt ohne Musik. Die Soundeffekte kommen aus Earshot, wenn es installiert ist, ganz ohne API-Schlüssel.
