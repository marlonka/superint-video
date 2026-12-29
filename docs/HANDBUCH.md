# Superint Video: Handbuch

Alles, was in die [README](../README.md) nicht passt: Installation im Detail, Studio, Agenten-Einrichtung, Presets, Prüfen und Rendern, Projektformat, Grenzen und Fehlerbehebung. Aufbau, Befehle und Bauen aus dem Quellcode stehen in [Für Entwickler](ENTWICKLER.md).

## Installieren

1. Lade [`Superint-Video-Setup.exe`](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Setup.exe) herunter und doppelklicke sie. Meldet Windows „Der Computer wurde durch Windows geschützt“, wähle **Weitere Informationen** und **Trotzdem ausführen**: Das Programm ist noch nicht signiert.
2. Lass „Desktop-Symbol erstellen“ angehakt, wähle **Installieren** und **Fertigstellen**. Adminrechte sind nicht nötig. Superint Video landet in `%LOCALAPPDATA%\Programs\Superint Video`, im Startmenü und, wenn angehakt, auf dem Desktop. Der Programmordner kommt in deinen `PATH`, damit dein Coding-Agent `superint-video` in jedem neuen Terminal findet.
3. Die App öffnet sich mit der Einrichtung (siehe [Die App](#die-app-startseite-und-einrichtung)).

**Aktualisieren:** Das neue Setup einfach drüber installieren. Es beendet vorher App und Studios und ersetzt nur das Programm; Filme, Einstellungen und API-Schlüssel bleiben. **Deinstallieren:** Windows-Einstellungen → Apps → Installierte Apps → Superint Video. Entfernt werden Programm, Verknüpfungen und der Eintrag im `PATH`; deine Filme und `%USERPROFILE%\.superint-video` bleiben.

**Ohne Installation:** Das ZIP `superint-video-<version>-windows-x64.zip` aus den [Releases](https://github.com/marlonka/superint-video/releases/latest) enthält dieselben Dateien. Entpacke es in einen beschreibbaren Ordner (Rechtsklick → **Alle extrahieren**; ein Doppelklick auf die EXE im noch gepackten ZIP startet sie ohne ihre Nachbardateien) und starte `Superint Video.exe`. Die Einrichtung legt die App mit „Auf den Desktop legen“ auf den Desktop und ins Startmenü.

### Auf dem Mac

1. Lade [`Superint-Video-macOS.zip`](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-macOS.zip) herunter (macOS 11 oder neuer, Apple-Chip oder Intel). Safari entpackt sie meist selbst, sonst ein Doppelklick.
2. Zieh „Superint Video“ in den Ordner „Programme“. Startest du die App direkt aus „Downloads“, führt macOS sie aus einer zufälligen Kopie aus, und dein Coding-Agent findet das Programm später nicht.
3. Doppelklick. Die App hat noch keine Apple-Signatur, darum meldet macOS beim ersten Mal, es könne sie nicht überprüfen. Wähle **Fertig**, dann **Systemeinstellungen** → **Datenschutz & Sicherheit** → **Dennoch öffnen** bei „Superint Video“. Meldet dein Coding-Agent später, `superint-video` lasse sich nicht öffnen, nimm die Download-Markierung einmal im Terminal ab: `xattr -dr com.apple.quarantine "/Applications/Superint Video.app"`.
4. Für „Installieren“ in der Einrichtung brauchst du [Homebrew](https://brew.sh): Damit holt ein Terminal-Fenster Chrome (`brew install --cask google-chrome`) und FFmpeg (`brew install ffmpeg`).

Die App ist eine `.app` mit zwei Programmen in `Contents/MacOS`: `superint-video-app` startet sie per Doppelklick, `superint-video` ist das Werkzeug für deinen Coding-Agenten. Es liegt nicht im `PATH`; der kopierte Prompt nennt deinem Agenten seinen vollen Pfad. Skills, Prompts und Dokumentation liegen in `Contents/Resources`. **Aktualisieren:** Ersetze die App in „Programme“ durch die neue; beim Start löst sie eine noch laufende alte ab. **Entfernen:** App in den Papierkorb; deine Filme und `~/.config/superint-video` bleiben.

Was Superint Video zum Arbeiten braucht, holt die Einrichtung mit einem Klick:

| Abhängigkeit                         | Verwendung                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| Chrome, Chromium oder Microsoft Edge | HTML-Vorschau und Frame-Rendering                                                  |
| FFmpeg **und** ffprobe im `PATH`     | Medienanalyse, Audio und MP4-Encoding; FFmpeg benötigt `libx265`, `libx264` und AAC. Fehlt `zscale` (zimg), wie bei Homebrews FFmpeg, rechnet der Render die Farben mit FFmpegs eigenen Filtern um, auf eine Stufe genau gleich |

Rust und Node.js brauchst du nur, wenn du selbst baust. Studio, Szenen-Runtime und Starterprojekt sind in der EXE enthalten. Eine Mac-App, die du aus dem Finder öffnest, sieht nur den Such-Pfad des Systems; Superint Video sucht dort darum zusätzlich in `/opt/homebrew/bin`, `/usr/local/bin` und `~/.local/bin`.

### Von der Kommandozeile

Im Programmordner (oder überall, wenn du über das Setup installiert hast):

```powershell
superint-video doctor --json
superint-video new .\mein-video --topic "Warum ist der Himmel blau?" --seconds 30
```

`new` startet Studio im Hintergrund und öffnet es im Browser. `superint-video studio .\mein-video --background` holt es später zurück, auch für ein bestehendes Projekt, und nennt sofort seine Adresse (ohne `--background` läuft der Befehl selbst als Studio, bis du ihn mit Strg+C beendest); `--stop` beendet es, und ohne Zuschauer und ohne Render beendet es sich nach zwei Stunden selbst. Wer das nicht will, gibt `new` und `render` `--no-studio` mit (in CI und mit `SUPERINT_NO_STUDIO` ist es von selbst aus). Der Port wird automatisch gewählt und bleibt für den Film derselbe, solange er frei ist: Ein Studio-Fenster, das noch offen ist, findet ein neu gestartetes Studio von selbst wieder. Für einen festen Port kannst du `studio .\mein-video --port 4317` verwenden, sofern er frei ist.

`doctor` prüft die Programm-Erkennung. Danach prüfst du mit `check` echte Frames im Browser; erst damit wird auch das Rendering ausgeführt.

### Programmpfade explizit setzen

Falls die automatische Erkennung nicht passt, setze in derselben PowerShell-Sitzung deine tatsächlichen Installationspfade:

```powershell
$env:SUPERINT_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:SUPERINT_FFMPEG = 'C:\Tools\ffmpeg\bin\ffmpeg.exe'
$env:SUPERINT_FFPROBE = 'C:\Tools\ffmpeg\bin\ffprobe.exe'
.\superint-video.exe doctor --json
```

### Download prüfen

Das Release enthält `SHA256SUMS.txt` mit den Prüfsummen von Setup, ZIP und EXE. Vergleiche den Hash deiner Datei mit der entsprechenden Zeile:

```powershell
Get-FileHash .\Superint-Video-Setup.exe -Algorithm SHA256
```

## Die App: Startseite und Einrichtung

Das Symbol auf dem Desktop, der Eintrag im Startmenü, ein Doppelklick auf `Superint Video.exe` oder der Befehl `superint-video app` öffnen die App in einem eigenen Fenster. Läuft schon eine App aus einer anderen Kopie, etwa einer älteren, macht sie der gestarteten Platz. Sie läuft im Hintergrund weiter und beendet sich nach zwei Stunden ohne offene Seite selbst; eine offene Seite zählt auch hinter anderen Fenstern oder bei abgeschaltetem Bildschirm, und Zeit im Ruhezustand zählt nicht mit. `superint-video app --stop` beendet sie sofort, samt den Studios der Filme, damit ein Update das Programm ersetzen kann. Beim Start holt sie diese Studios zurück, und ebenso jedes, das seit der Anmeldung am Computer von außen beendet wurde, etwa durch einen Absturz. Beide Programme gehören in denselben Ordner.

**Updates.** Die App fragt kurz nach dem Start einmal bei GitHub nach der neuesten Version. Unter **Einrichtung** → **Updates** lässt sich das abschalten oder manuell auslösen. Über die Versionsnummer öffnest du den Dialog jederzeit. **Diese Version überspringen** blendet das Angebot bis zum nächsten Release aus.

- Steht oben **Update** mit einer Versionsnummer, klicke darauf, um die Änderungen zu lesen. Die installierte Windows-App bietet **Aktualisieren und neu starten** an. ZIP und macOS führen zum Download.
- Während des Downloads siehst du den Anteil in Prozent und die übertragenen Megabyte. Danach prüft die App die Größe und SHA-256-Prüfsumme. Die Installation und der Neustart haben keinen messbaren Prozentwert. Lass das Fenster geöffnet. Mit **Esc** blendest du den Fortschritt aus, über den Knopf oben wieder ein.
- Die neue Version meldet sich nach dem Neustart. Bei einem Fehler kannst du es erneut versuchen oder den Installer herunterladen. Das Installationsprotokoll liegt, falls vorhanden, unter `update\setup.log` im Einstellungsordner. Wenn die App nach mehreren Minuten noch fehlt, öffne sie erneut.
- Während ein Render oder ein Agentenbefehl läuft, wartet das Update. Auch ein zweites Update kann nicht parallel starten. Die CLI prüft mit `superint-video update` und installiert auf ausdrücklichen Wunsch mit `superint-video update --install`.

**Sprache.** App und Studio sprechen Deutsch und Englisch. Beim ersten Start gilt die Sprache des Systems; der Globus oben rechts (im Studio: „⋯“) stellt um, und die Wahl bleibt gespeichert (`superint-video settings set uiLanguage de`). Die Namen unten sind die deutschen; auf Englisch heißen die Teile New film, Styles, Your films und Setup. Texte, die der Coding-Agent schreibt (Befunde, Schritte, Notizen), und Fehlermeldungen des Werkzeugs erscheinen so, wie sie geschrieben wurden; die Skills sagen ihm, sie in deiner Sprache zu schreiben.

**Einrichtung zuerst.** Solange etwas fehlt, ohne das kein Film entsteht, zeigt die App nur die Einrichtung: zwei nummerierte Schritte mit einem Balken, der zeigt, wie viele erledigt sind, danach Freiwilliges ohne Nummer. Ein erledigter Schritt bekommt einen Haken, der nächste ist hervorgehoben. Jede Zeile sagt, wofür etwas da ist, und hat rechts den einen Knopf, der sie erledigt; hervorgehoben ist immer nur der nächste. Ist der letzte Schritt erledigt, bleibt die Einrichtung stehen, bis du „Weiter zum ersten Film“ wählst:

- **Coding-Agent.** Claude Code, ChatGPT Codex, Google Antigravity oder GitHub Copilot macht den Film, einer genügt. Ist einer installiert, kopiert „Skills hinzufügen“ die Superint-Skills in dessen Ordner; fehlt er, führt etwa „Claude Code holen“ oder „GitHub Copilot holen“ zur Installation.
- **Anderer Coding-Agent.** Wähle „Manuell einrichten“ und „Skills als ZIP speichern“. Der Download enthält sieben Ordner. Alternativ gibt es das [Paket auf GitHub](https://github.com/marlonka/superint-video/releases/latest/download/Superint-Video-Skills.zip). Entpacke die Ordner direkt ins Skills-Verzeichnis deines Agenten. Bei [Hermes](https://hermes-agent.nousresearch.com/docs/user-guide/skills/bundled/software-development/software-development-hermes-agent-skill-authoring) liegt dann normalerweise `~/.hermes/skills/superint-video/SKILL.md` neben den anderen sechs Skills. Sichere eigene Änderungen zuerst. Der kopierbare Installationsauftrag nennt dem Agenten den genauen Pfad des Downloads und der CLI.
- **Manuelle Installation prüfen.** Öffne eine neue Sitzung. Lass den Agenten `superint-video` laden und `superint-video doctor --json` ausführen. Er muss die lokale CLI aufrufen und Projektdateien ändern können. Prüfe, ob er gerenderte Bilder und Audiodateien auch tatsächlich öffnen kann. Bestätige anschließend die Installation in der App. Die App speichert die bestätigte Version und erinnert dich nach einem Update an das neue Paket. „Bestätigung zurücknehmen“ lässt alle Dateien im Agentenordner stehen.
- **Werkzeuge.** Chrome (oder Edge) zeichnet jedes Bild, FFmpeg fügt Bilder und Ton zur MP4-Datei zusammen.
- **API-Schlüssel (freiwillig).** Kein Schritt: Ein Film entsteht auch ohne. Die Einrichtung sagt, was ohne API-Schlüssel geht (Bild, Text im Bild, Soundeffekte und deine eigene Stimme, aufgenommen in der App oder als Audiodatei; auch ein Film ganz ohne Stimme) und was einer dazubringt (die KI-Stimme mit exakten Wort-Zeitpunkten, erzeugte Musik, Diktieren auf der Startseite, Stile aus Bildern). Ein API-Schlüssel von Google AI Studio oder OpenRouter genügt, „API-Schlüssel holen“ führt zum Anbieter. Darunter sind „Weitere Anbieter“ eingeklappt: Google Cloud und OpenAI (nur fürs Diktat und für neue Stile). Unter jedem Anbieter stehen die Modelle, die ein Film damit nutzt, solange Stil oder Projekt nichts anderes sagen: bei Google AI Studio `gemini-3.8-flash-tts` (Stimme), `gemini-transcribe-1` (Wort-Zeitpunkte) und `lyria-4` (Musik), bei OpenRouter die dortigen Modelle (`google/gemini-3.8-flash-tts`, `microsoft/mai-transcribe-2`, `google/lyria-3-pro-preview`).
- **Desktop und Startmenü.** Kein Schritt, aber auch beim ersten Start zu sehen, wenn die App nicht über das Setup kam: „Auf den Desktop legen“ legt ein Symbol auf den Desktop und einen Eintrag ins Startmenü. Zeigt eine Verknüpfung auf eine andere Kopie, etwa eine ältere, heißt der Knopf „Verknüpfung erneuern“.
- **Freiwillig.** Earshot für Soundeffekte. „Installieren“ öffnet ein Fenster, das zuerst [uv](https://docs.astral.sh/uv/) über winget holt, falls es fehlt, und dann Earshot von GitHub installiert; „Auftrag für deinen Coding-Agenten kopieren“ gibt dieselbe Aufgabe deinem Coding-Agenten. Nicht `pip install earshot`: Auf PyPI gehört der Name einem anderen Projekt. Nach der Installation genügt „Erneut prüfen“, ein Neustart der App ist nicht nötig. Dazu [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp): Damit öffnet dein Coding-Agent Websites und macht Screenshots, etwa für einen Launch-Film über eine Website. Die Zeile sagt, bei welchem Coding-Agenten es eingerichtet ist und bei welchem es fehlt; „Auftrag kopieren“ gibt deinem Coding-Agenten die Anleitung für Claude Code, ChatGPT Codex, Google Antigravity und GitHub Copilot, mit `--no-usage-statistics` und `--no-performance-crux`, damit weder Nutzungsdaten noch Trace-Adressen an Google gehen. Es braucht Node.js LTS. Die App liest dafür nur die Einstellungen der Agenten und ändert sie nicht.

Fehlt Chrome oder FFmpeg, öffnet „Installieren“ ein sichtbares Terminal-Fenster mit einem festen winget-Befehl (`winget install --id Gyan.FFmpeg --exact --source winget` oder `Google.Chrome`). Die App stimmt dabei nichts für dich zu: Fragt winget nach Bedingungen, antwortest du im Fenster. Danach „Erneut prüfen“. Ohne winget führt „Download-Seite“ zum Hersteller. Auf dem Mac öffnet „Installieren“ ein Terminal-Fenster mit `brew install ffmpeg` oder `brew install --cask google-chrome`, für Earshot mit `brew install uv`, falls uv fehlt; ohne Homebrew bleibt „Download-Seite“.

„Ohne Einrichtung fortfahren“ zeigt die Startseite trotzdem; dann erinnert oben ein Balken über die ganze Breite an das, was fehlt, auch im Studio jedes Films.

Oben in der Mitte stehen Name und Version, rechts „Einrichtung“: Die Einrichtung ist eine eigene Seite, die dieser Knopf jederzeit öffnet und „Fertig“ wieder schließt. Ein Punkt am Knopf zeigt, wenn dort etwas fehlt oder die Skills eines Coding-Agenten älter sind als die App. Zur Einrichtung gehören außer den Schritten oben „Filme speichern und öffnen“ (Speicherort für Filme, Wechsel zu einem neuen Film, eigenes Fenster), „Visueller Qualitäts-Feinschliff vor dem Render“, unter Windows „Programme aufnehmen“ (die Erlaubnis für [Aufnahmen offener Programme](#ein-programm-auf-deinem-rechner-zeigen)), die „KI-Modelle“ und unten „Einstellungsordner anzeigen“.

Die Startseite hat drei Teile:

- **Neuer Film** baut den Prompt für den Coding-Agenten: Thema eintippen oder über das Mikrofon einsprechen, „Prompt kopieren“, in Claude Code, ChatGPT Codex, Google Antigravity oder GitHub Copilot einfügen und abschicken. Die App kann deinem Agenten nichts direkt schicken: Über dem Prompt steht, wohin er gehört, und nach dem Kopieren darunter, was als Nächstes kommt. Ohne weitere Wahl sucht der Agent Stil und Länge passend zum Thema aus, das Bild ist 16:9, und der Film spricht die Sprache, in der das Thema geschrieben ist; die App erkennt sie und zeigt sie an („Deutsch (wie das Thema)“). Ist ein Standard-Stil gewählt, steht er vorne; „Frag mich vorher“ lässt den Agenten nach dem Stil fragen. Die Länge tippst du frei oder wählst einen Vorschlag von 15 Sekunden bis 60 Minuten: „3 min“, „90 s“, „2:30“ oder nur eine Zahl für Minuten; darunter steht, wie die App sie versteht. Zur Wahl stehen gut 40 Sprachen. Sobald der Agent den Film anlegt, wechselt die Startseite von selbst dorthin.
- **Stile** zeigt eigene Stile und die gewählte Vorgabe zusammen mit einer Auswahl von elf Stilen. Die Suche erfasst den ganzen Katalog. „Alle … Stile zeigen“ öffnet die vollständige Galerie. Klicke auf ein Bild oder fokussiere es und drücke die Eingabetaste, um zur nächsten Vorschau zu wechseln. Die Bilder bleiben stehen, bis du weiterblätterst. Über „Als Standard“ legst du die Vorgabe fest. Im Menü „⋯“ kannst du Referenzbilder hinzufügen, den Stil kopieren oder als Datei exportieren.
- **Erstellte Filme** listet die Filme auf diesem Rechner mit ihrem Stand: der aktuelle Schritt, ein laufender Render, fertig. Dazu gehört jeder Film, den der Agent anlegt oder dessen Studio einmal offen war, und alles, was im Speicherort für Filme liegt. Das Menü „⋯“ eines Films hat „Als Vorlage nutzen“, „Duplizieren“, „Ordner anzeigen“ und „Von der Liste nehmen“ (nimmt den Film nur von der Liste; der Ordner bleibt).

**Von einem Film ausgehen.** „Als Vorlage nutzen“ trägt den Film unter „Neuer Film“ ein („Ausgehend von …“, „Ohne Vorlage“ nimmt ihn wieder heraus). Du schreibst dann nur, worum es im neuen Film geht; der Prompt sagt dem Coding-Agenten, mit `superint-video duplicate` eine Kopie anzulegen und nur zu ändern, was das neue Thema braucht. Stil und Format bleiben wie in der Vorlage, solange du kein anderes Format wählst. „Duplizieren“ legt die Kopie sofort an, nennt sie „… (Kopie)“ und öffnet sie im Studio, etwa um Texte von Hand zu ändern. In beiden Fällen kommen Briefing, Szenen, Kit, Referenzen und Ton mit, sodass die Kopie sofort abspielt; fertige Videos, Bericht, Status und Prüfungen des alten Films bleiben zurück. Von der Kommandozeile: `superint-video duplicate <filmordner> --topic "…"`.

**Wo die Filme liegen.** Jeder Film ist ein Ordner mit allem, was zu ihm gehört: Briefing, Szenen, Ton und unter `renders\` das fertige Video. Ohne dein Zutun liegen diese Ordner in `Superint Video` in deinem Videos-Ordner (`C:\Users\<du>\Videos\Superint Video`; hast du den Videos-Ordner in Windows verschoben, dort). In der Einrichtung unter „Speicherort für Filme“ wählst du einen anderen Ordner, „Ordner anzeigen“ öffnet ihn, „Üblichen Ordner nehmen“ stellt zurück. Der Coding-Agent legt neue Filme von selbst dort an, benannt nach dem Thema; ein Ordner, den du im Prompt nennst, hat Vorrang. Filme gehören nicht in den Programmordner und nicht in ein Code-Repository: Sie sind groß und kein Quellcode. Ältere Filme erscheinen in der Liste, sobald ihr Ordner im Speicherort für Filme liegt.

**Eigenen Stil erstellen.** „Neuen Stil erstellen“ unter „Stile“ öffnet ein Formular, so einfach wie „Neuer Film“: Zieh bis zu 12 Bilder hinein, deren Look dir gefällt (PNG, JPEG oder WebP; Einfügen aus der Zwischenablage und „Bilder hinzufügen“ gehen auch), beschreib den Look in eigenen Worten, getippt oder über das Mikrofon, gib ihm einen Namen und drück „Stil erstellen“. Bilder oder Beschreibung allein genügen; beides zusammen trifft besser. Ein Modell deines API-Schlüssels sieht sich die Bilder an und schreibt den Look als prüfbare Regeln auf: Farben mit Hex-Werten, eine der mitgelieferten Schriften mit Gewichten, Formen und Materialien, Licht, Bewegung, Bildaufbau, was dazugehört, was nicht, und die Fallstricke. Das dauert ein bis zwei Minuten; die Zeile unter dem Formular sagt, welches Modell arbeitet und wie lange schon, „Abbrechen“ hört auf. Danach steht der Stil als Karte bei deinen Stilen, mit deinen Bildern als Referenzen. Er baut auf dem neutralen Stil auf, dessen Karte „Neuen Stil erstellen“ ersetzt (unter „Neuer Film“ ist „Neutral“ weiter wählbar); `STYLE.md` und `kit/theme.css` im Ordner des Stils kannst du von Hand nachbessern. Ein Stil hält fest, wie etwas aussieht. Motive, Logos, Figuren und Namen aus den Bildern übernimmt er nicht, und jeder Film bringt seine eigenen Inhalte mit.

**Aus einem Film einen Stil machen.** Hat ein Film einen Look, den du wieder haben willst, wähl in seinem Menü „⋯“ „Daraus einen Stil machen“. Das Modell liest `STYLE.md`, `direction.md` und das Kit des Films, sieht sich seine Referenzen und Standbilder an (Vorschaubild, Style-Frames, Bilder aus dem Feinschliff und dem letzten Render) und schreibt daraus einen Stil für beliebige Themen; was nur zum Thema des Films gehört, bleibt draußen. Kit, Zeichenbibliotheken und Bausteine des Films kommen mit, der Film selbst bleibt, wie er ist. Im Feld darunter sagst du, was bleiben oder wegfallen soll.

Von der Kommandozeile, auch für deinen Coding-Agenten: `superint-video preset create --reference a.png,b.jpg --describe "…" --name "Mein Stil"` und `superint-video preset from-film <filmordner> --name "Mein Stil"`.

**Stile weitergeben.** „Als Datei exportieren“ schreibt den ganzen Stil als `<name>.superint-style.zip` in deinen Downloads-Ordner und zeigt die Datei dort; Referenzbilder sind dabei. „Stil importieren“ fügt eine solche Datei zu deinen Stilen hinzu. Gibt es den Namen schon, bekommt der neue Stil eine Nummer („Mein Stil (2)“), ersetzt wird nichts. Ein Stil enthält Code, der läuft, während ein Film entsteht: Importiere nur Stile von Leuten, denen du vertraust. Von der Kommandozeile: `preset export <name>` und `preset import <datei>`.

**API-Schlüssel.** Für die KI-Stimme, erzeugte Musik, das Diktat und Stile aus Bildern brauchst du einen API-Schlüssel aus deinem eigenen Konto: Google AI Studio ist der Standardweg, OpenRouter die Alternative, einer genügt. Du trägst ihn in der Einrichtung ein; die App fragt den Anbieter gleich nach dem Speichern, ob er funktioniert, und „Prüfen“ fragt später noch einmal. Die App speichert ihn nur auf diesem Rechner, unter Windows für dein Benutzerkonto verschlüsselt (`%USERPROFILE%\.superint-video\keys.dat`), auf dem Mac unverschlüsselt in `~/.config/superint-video/keys.dat`, lesbar nur für dein Benutzerkonto, und zeigt ihn nie wieder an, auch dem Coding-Agenten nicht. Eine `.env`-Datei oder Umgebungsvariable gilt weiterhin und hat Vorrang. Eine `.env` liegt aber unverschlüsselt da; kommen Schlüssel aus einer, bietet die Einrichtung „In die App übernehmen“ an: Die Schlüssel kommen verschlüsselt in die App, und eine Datei, die nur Schlüssel enthielt, kommt in den Papierkorb. Enthält sie mehr, bleibt sie liegen, und die Einrichtung sagt dir, dass du die Schlüssel dort selbst herausnimmst. Mit nur einem OpenRouter-Schlüssel laufen die Google-Modelle von selbst über OpenRouter. Ohne API-Schlüssel sprichst du den Film selbst oder er bleibt ohne Stimme; `superint-video doctor --json` zeigt unter `capabilities`, was gerade geht.

**Wer spricht.** Unter „Neuer Film“ steht neben Stil und Länge „Stimme“: „KI-Stimme“, „Eigene Stimme“ oder „Ohne Stimme“. Vorgewählt ist die KI-Stimme, wenn ein API-Schlüssel sie erreicht, sonst die eigene Stimme. Die Wahl steht in klaren Worten im Prompt, und der Coding-Agent richtet den Film danach aus.

**Eigene Stimme.** Der Coding-Agent schreibt den Sprechtext und ruft dann die Aufnahme auf (`superint-video voice own <ordner> --wait`): Studio öffnet „Eigene Stimme“ und zeigt den Text Absatz für Absatz, den aktuellen groß, den nächsten blass darunter. Die Leertaste startet nach einem kurzen Countdown und stoppt wieder, ein Pegel zeigt, ob das Mikrofon dich hört und ob du zu laut bist. Danach hörst du rein (Leertaste), nimmst noch einmal auf (`R`) oder übernimmst (Enter); die Pfeiltasten wechseln den Absatz, die Punkte oben zeigen, welche schon aufgenommen sind. Statt aufzunehmen kannst du eine Audiodatei geben, für einen Absatz oder eine für den ganzen Text (MP3, WAV, M4A, Ogg, WebM oder FLAC); die ganze Datei teilt das Werkzeug an ihren längsten Pausen in die Absätze. Sind alle Absätze übernommen, macht der Coding-Agent von selbst weiter. Jede Aufnahme wird leicht gesäubert (Rumpeln unter 80 Hz weg, Stille an den Rändern gekürzt, Pegel angeglichen) und liegt im Film unter `audio/own/`. Sie bleibt auf deinem Rechner; nur wenn ein API-Schlüssel für Wort-Zeitpunkte eingerichtet ist, geht sie zum Messen an dieses Modell, und die Aufnahme-Ansicht sagt das. Ohne ihn werden die Wort-Zeitpunkte geschätzt: Anfang, Ende und jede Pause sind gemessen, dazwischen teilen sich die Wörter die Zeit nach ihren Silben. Das reicht für Bildwechsel an Satzanfängen und Pausen; auf ein Wort mitten im Satz kann das Bild ein paar Frames daneben liegen.

**Über den fertigen Film sprechen.** Im Studio öffnet „Stimme“ oben dieselbe Ansicht; „Über den Film sprechen“ spielt den Film ohne Ton ab einer Stelle, die du wählst, während du sprichst. Gibt es einen Sprechtext, steht er als Stichworte daneben. Eine Aufnahme, danach „Mit dem Film anhören“, „Noch einmal“ oder „Als Stimme übernehmen“: Sie ist dann die Stimme ab dieser Stelle, und `Strg+Z` im Studio holt die alte zurück. Danach mischt und rendert der Coding-Agent neu (`mix`, `render`).

**Filme ohne Stimme oder Musik.** `mix` und `render` arbeiten mit dem, was da ist: nur Soundeffekte, nur Musik oder nichts. Jedes MP4 hat eine Tonspur; ist nichts zu hören, ist sie still. Manche Upload-Formulare, Schnittprogramme und Fernseher lehnen eine Datei ohne Tonspur ab oder melden sie als fehlerhaft, und die stille Spur kostet fast nichts.

**Google Cloud.** Wer Gemini über ein Google-Cloud-Projekt nutzt (Gemini Enterprise Agent Platform, früher Vertex AI), meldet sich unter „Weitere Anbieter“ mit „Mit Google anmelden (ADC)“ an. Das ist Googles empfohlener Weg (ADC, Application Default Credentials): Ein Fenster holt bei Bedarf die Google Cloud CLI über winget (auf dem Mac über Homebrew, `brew install --cask gcloud-cli`) und öffnet die Anmeldung im Browser; danach bekommt die App für dein Konto Zugangsschlüssel, die nach einer Stunde ablaufen. Es gibt kein Geheimnis zum Kopieren, die Anmeldung gehört zu deinem Konto, lässt sich jederzeit widerrufen (`gcloud auth application-default revoke`) und erscheint in den Audit-Logs deines Projekts. Die App speichert davon nichts; die Anmeldung verwaltet Googles CLI selbst (`%APPDATA%\gcloud`). Sie braucht eine Projekt-ID: die aus „Projekt und Region“, sonst `GOOGLE_CLOUD_PROJECT`, sonst das Abrechnungsprojekt der Anmeldung (`gcloud auth application-default set-quota-project`). Lehnt Google die Anmeldung für dieses Projekt ab, sagt „Prüfen“, warum: etwa dass dein Konto an das Abrechnungsprojekt nicht herankommt oder dass dort die Agent Platform API ausgeschaltet ist. Dann sucht es unter deinen anderen Projekten die, in denen es funktioniert, und bietet jedes mit „<Projekt> verwenden“ an. „Stattdessen einen API-Schlüssel eintragen“ bleibt für alle, die den Express-Modus ohne eigenes Projekt nutzen; ein gespeicherter Schlüssel geht der Anmeldung vor. Mit Google Cloud laufen die meisten Google-Modelle über dein Projekt und werden dort abgerechnet. Lyria 4 läuft immer über den Gemini-API-Schlüssel von AI Studio. „Projekt und Region“ nimmt die Projekt-ID und die Region: `eu` ist Standard, `us` und `global` gehen auch. Ohne Projekt-ID arbeitet der Schlüssel im Express-Modus, den Google nur global anbietet; für die Region `eu` also die Projekt-ID eintragen. Über Google Cloud entsteht Musik mit `lyria-3-pro-preview` immer global. Wer Googles SDK-Variablen schon gesetzt hat, braucht nichts einzutragen: `GOOGLE_API_KEY` mit `GOOGLE_GENAI_USE_ENTERPRISE=true`, dazu `GOOGLE_CLOUD_PROJECT` und `GOOGLE_CLOUD_LOCATION`.

**OpenAI.** Ein OpenAI-Schlüssel dient nur dem Diktat (`gpt-transcribe`). „In der EU verarbeiten“ schickt die Aufnahme an `eu.api.openai.com`. Das geht nur mit einem OpenAI-Projekt, bei dem auf platform.openai.com unter Settings, Project bei „Project Residency“ Europa steht; die meisten Projekte sind Global, dann bleibt der Haken aus. Lehnt OpenAI den Schlüssel bei gesetztem Haken ab, sagt die Prüfung das dazu. Für Filme reicht er nicht: OpenAIs Sprachmodelle der Speech-API enden am 6. Januar 2027, ihr Nachfolger ist ein Gesprächsmodell, das nicht zusagt, einen Text Wort für Wort vorzulesen, und Wort-Zeitpunkte liefert nur noch `whisper-1`, das am 26. Februar 2027 endet.

**Sprechen statt tippen.** Das Mikrofon unten rechts im Feld unter „Neuer Film“ nimmt das Thema auf; beim ersten Mal fragt der Browser, ob die Seite das Mikrofon benutzen darf. Solange es zuhört, ist der Knopf blau, der Rand des Felds auch, und eine Wellenform mit der Zeit zeigt, dass es dich hört. Ein zweiter Klick auf das Mikrofon schreibt die Aufnahme auf und setzt den Text dort ein, wo der Cursor stand; „✕“ oder Escape verwirft sie. Das Diktat braucht einen API-Schlüssel; ohne sagt der Knopf das. Aufgeschrieben wird mit dem Schlüssel aus der Einrichtung: mit Google (Google Cloud oder AI Studio) durch `gemini-transcribe-1` im Modus `smart`, der Füllwörter, Versprecher und Neuanfänge weglässt und deine eigenen Korrekturen übernimmt („nein, lieber 90 Sekunden“), sonst mit OpenAI durch `gpt-transcribe` oder mit OpenRouter durch `microsoft/mai-transcribe-2`. Die Sprache erkennt das Modell selbst. Eine Aufnahme dauert höchstens fünf Minuten und wird lokal nicht gespeichert. Die Verarbeitung erfolgt beim gewählten Anbieter.

**Musik mit der Gemini API.** Neue Filme nutzen mit einem Gemini-Schlüssel `lyria-4`, auch wenn Google Cloud eingerichtet ist. Ein Stück dauert etwa 45 Sekunden bis fünf Minuten. Für kürzere Filme schneidet der Agent die Musik zu. Google berechnet im kostenpflichtigen Tarif 0,10 US-Dollar pro Anfrage, bei drei neuen Varianten also 0,30 US-Dollar. Mit `superint-video music <Ordner> --dry-run` prüfst du vorab Modell, Anbieter und Anzahl der Anfragen. Bereits festgelegte Modelle bleiben erhalten. Für einen einzelnen Film kannst du in `music-prompt.md` mit `model: lyria-4` oder `model: lyria-3.5` das Modell wählen. Lyria 3.5 kostet bei AI Studio 0,08 US-Dollar pro Stück.

**Modelle.** Wer die genauen Modell-IDs kennt, wählt sie in der Einrichtung unter „KI-Modelle“ → „KI-Modelle wählen“: Stimme (Modell und Name), Wort-Zeitpunkte, Musik, Diktat und neue Stile. Den Namen der Stimme wählst du bei Gemini- und ElevenLabs-Modellen aus einer Liste, bei Gemini mit dem Wort, mit dem Google die Stimme beschreibt; bei anderen Modellen tippst du ihn. Die ID schreibst du genau so, wie der Anbieter sie schreibt, und sie sagt zugleich den Anbieter: `lyria-4` läuft über AI Studio, andere Google-Modelle bevorzugen Google Cloud, wenn es eingerichtet ist, `anbieter/modell` geht über OpenRouter (etwa `elevenlabs/eleven-v4-turbo` oder `microsoft/mai-transcribe-2`), `gpt-…` ist von OpenAI und nur fürs Diktat und für neue Stile. Neue Stile schreibt üblicherweise `gemini-4-neon` (über OpenRouter `google/gemini-4-neon`, mit einem OpenAI-Schlüssel allein `gpt-6.1-sol`); das Modell muss Bilder ansehen können. Leere Felder folgen den Empfehlungen. „Auf empfohlene Modelle wechseln“ zeigt die neuen Modelle vor dem Speichern an. Eine passende Stimme bleibt ausgewählt. „Abbrechen“ verwirft die Änderungen. Für Gemini Transcribe 1 brauchst du AI Studio oder ein Google-Cloud-Projekt in `eu` oder `us`. Mit Google Cloud allein auf `global` oder im Expressmodus bleibt es bei `gemini-3.5-transcribe`. Mit OpenRouter allein verwendet die App `microsoft/mai-transcribe-2`. Die Modelle gelten für neue Filme und gehen dem Stil vor; ein Film kann in `voice.md` oder `music-prompt.md` trotzdem andere nennen, und der Coding-Agent sieht deine Wahl in `doctor --json`. „Prüfen“ beim Schlüssel fragt den Anbieter auch nach deinem Diktiermodell. Aus der Kommandozeile zeigt `superint-video models`, welches Modell welche Aufgabe übernimmt, über welchen Anbieter es gerade läuft und welche Alternativen bekannt sind. `superint-video models check <id> --job timings` fragt kostenlos, ob deine Schlüssel das Modell erreichen, und `superint-video models set narration <id>` prüft und speichert es für alle neuen Filme (Aufgaben: `narration`, `voice`, `timings`, `music`, `dictation`, `style`; leer heißt zurück zum Standard). So kann auch dein Coding-Agent das Modell wechseln, wenn du ihn darum bittest.

Im Studio eines Films führt das Logo oben links zur Startseite und „Zurück zu …“ wieder zurück.

**Visueller Qualitäts-Feinschliff vor dem Render.** Bevor ein Film gerendert wird, geht ein Sub-Agent deines Coding-Agents mit frischen Augen durch den Film, alle 10 Sekunden ein Standbild (bei Filmen bis zu einer Minute alle 5), bessert nach und arbeitet Details aus (der Polish-Durchgang, siehe [Prüfen, Snapshots erstellen und rendern](#prüfen-snapshots-erstellen-und-rendern)). Unter „Visueller Qualitätsloop vor jedem Render“ wählst du vorher, wie oft: **1** ist üblich; bei **2** sucht danach eine zweite Runde mit neuen Augen, was nach den ersten Korrekturen noch falsch ist, und arbeitet Details aus; bei **3** geht eine dritte Runde Material, Licht und Bewegung im ganzen Film durch. Jede weitere Runde kostet etwa so viel Zeit und Nutzung deines Coding-Agents wie die erste. Die Wahl gilt für jeden Film, auch für einen, der gerade entsteht. Die Knöpfe gehen auch mit Tab und den Pfeiltasten. Die App selbst bessert nichts nach: Sie speichert die Zahl, das Werkzeug nennt sie dem Coding-Agenten bei jedem `polish`, und `render` wartet, bis die letzte Runde sauber ist. Ein einzelner Film kann eine eigene Zahl haben: `polishRounds: 3` oben in seinem `brief.md` (oder `new --polish-rounds 3`). Von der Kommandozeile: `superint-video settings set polishRounds 2`.

Von der Kommandozeile zeigt `superint-video settings` die Einstellungen, und `superint-video settings set preset flat-explainer` ändert eine (leerer Wert: zurück zum Üblichen). `new` übernimmt den Standard-Stil: Mit ihm genügt `superint-video new --topic "…"`, und der Film entsteht im Speicherort für Filme (`filmsFolder` in der Ausgabe von `settings`). Länge, Format und Sprache nennt der Prompt für jeden Film; ohne sie gilt, was der Stil mitbringt. Die Dateien liegen unter `%USERPROFILE%\.superint-video` (anderswo `~/.config/superint-video`, oder dort, wohin `SUPERINT_HOME` zeigt). Bis 0.7.0 lagen sie unter `%APPDATA%\superint-video`. Startet aber eine verpackte App wie Claude oder ChatGPT die App, legt Windows neue Dateien dort in eine eigene Kopie für diese App, die der Explorer nicht findet. Beim ersten Start übernimmt die App von jeder Datei die neueste Fassung aus diesen Kopien; die alten bleiben unangetastet liegen.

## Im Studio arbeiten

| Aufgabe            | Bedienung                                                                             |
| ------------------ | ------------------------------------------------------------------------------------- |
| Medien hinzufügen  | **Medien** öffnen, Dateien importieren und mit **Einfügen** am Abspielkopf einsetzen |
| Text ändern        | Im angehaltenen Bild auf den Text klicken und neu tippen: Enter übernimmt, Umschalt+Enter macht eine neue Zeile, Esc bricht ab. Fährt die Maus über das Bild, zeigt ein Rahmen jeden Text, der so geht. Rechts stehen dieselben Texte mit den anderen Eigenschaften der Szene |
| Timing ändern      | Clip ziehen, ausgewählte Kanten kürzen oder Start/Dauer in Frames eingeben            |
| Vorschau prüfen    | Wiedergabe, einzelne Frames und direkte Frame-Eingabe; **Zoom** stellt die Größe der Vorschau, „Ganzes Bild“ passt sie ein |
| Film groß ansehen  | **Vollbild** rechts in der Abspielleiste oder die Taste `F`: der Film allein auf dem ganzen Bildschirm. Abspielen, Zeit und eine Suchleiste liegen über dem unteren Bildrand und blenden sich aus, solange der Film läuft; ein Klick ins Bild hält an und spielt weiter. `Esc` oder `F` führt zurück |
| Clip bearbeiten    | **Teilen**, **Duplizieren**, **Löschen** und Undo/Redo in der Timeline; **Ganzer Film** zeigt die ganze Länge |
| Projekt einstellen | **Film**: Abmessungen, Dauer, Hintergrund und Schrift                                 |
| Schrift ändern     | **Film** → **Schrift**: „Wie im Stil“ oder eine Schrift, die der Film mitbringt, oder eine der mitgelieferten (Geist, Nunito, Jost, Fraunces, Courier Prime, JetBrains Mono, Caveat). Sie gilt für jede Szene, die ihre Haupttexte in der Schrift des Films setzt; Schriften mit eigener Rolle (Code, Handschrift) bleiben |
| Zuschauen          | **Fortschritt**: Briefing, Stil, Skills, Referenzen, aktueller Schritt, Dokumente und letzte Änderungen |
| Weitere Aktionen   | **⋯**: Kontext kopieren, Projekt prüfen, Prüfergebnisse, Tastenkürzel, helles oder dunkles Design, Sprache |
| Video exportieren  | **Exportieren**, Ausgabepfad und Qualität wählen; Fortschritt und Abbrechen sind verfügbar |

Medien- und Eigenschaftenbereiche lassen sich schließen; auf schmalen Fenstern öffnen sie als überlagerte Bereiche. Farbige Szeneninhalte bleiben unverändert.

Studio speichert Timeline-Änderungen lokal in `video.json`. Ein abgeschlossener Bearbeitungsschritt entspricht einem Undo-Schritt. Alles, was du hier drückst, kann auch dein Coding-Agent: `superint-video edit` schickt dieselben Änderungen, bei offenem Studio über das Studio, sodass du sie sofort siehst und mit `Strg+Z` zurücknimmst. Die Schrift des Films stellt `superint-video fonts .\mein-video Jost` um, `--reset` geht zurück zur Schrift des Stils, und ohne Namen listet der Befehl die Auswahl. Schriftgröße und Layout stehen im HTML der Szene; im Studio änderbar sind sie, wenn die Szene sie als Eigenschaft anbietet (etwa eine Zahl für die Größe oder eine Farbe). HTML und Assets bearbeitest du in deinem Editor oder mit dem Agenten. Änderungen von außen aktualisieren das Projekt und leeren die Undo-Historie. Bei einem Konflikt bietet Studio einen Recovery-Download an; lade ihn vor dem Neuladen herunter.

**Tastenkürzel:** `S` teilen, `D` duplizieren, `Entf` löschen, `Strg+Z` rückgängig, `Strg+Umschalt+Z` wiederholen. `Alt+←/→` verschiebt einen Clip um einen Frame; zusätzlich `Umschalt` kürzt oder verlängert sein Ende. Space steuert die Wiedergabe außerhalb fokussierter Bedienelemente, `F` schaltet das Vollbild ein und aus. Die vollständige Liste steht unter **More → Keyboard shortcuts**.

## Mit deinem Coding-Agenten Videos erstellen

Superint Video ist das Werkzeug, dein Coding-Agent der Regisseur. Ein eingebauter Chat oder ein eigenes Sprachmodell ist nicht enthalten: Die Arbeit am Film macht Claude Code, ChatGPT Codex, Google Antigravity oder GitHub Copilot, mit den Skills und dem Befehl `superint-video`. Die App schreibt dafür den Prompt vor („Neuer Film“), schicken kann sie ihn deinem Agenten nicht; du kopierst ihn hinüber. Danach kannst du zuschauen (die App wechselt zum neuen Film, oder dein Agent öffnet das Studio selbst) oder ihn im Hintergrund arbeiten lassen, bis das MP4 fertig ist.

### Agenten einrichten

Das Werkzeug selbst hat keinen Geschmack. Was ein Film wird, kommt aus drei austauschbaren Teilen:

| Teil | Bestimmt | Liegt in |
| --- | --- | --- |
| **Ablauf-Skill** | Welche Art Film, wie er geplant, geschrieben, komponiert und geprüft wird | `skills/superint-explainer` (Erklärvideo), `skills/superint-launch` (Launch-, Update-, Produktfilm, aufgebaut auf [cinetic](https://github.com/Leonxlnx/cinetic) von Leon), `skills/superint-rebuild` (ein vorhandenes Video nachbauen), oder ein eigener |
| **Stil-Preset** | Look: Farbe, Licht, Schrift, Formen, Figuren, Bewegung | `blank` (kein Hauslook), `flat-explainer`, `miniature-3d`, `faltwerk`, `lernwerk`, `launch` und 21 weitere in sieben Familien, etwa `chalkboard`, `ukiyoe`, `silkscreen-poster`, `pixel-diorama`, `archive-lighttable` oder `vintage-collage` (siehe „Presets, Referenzen und Briefing“), oder ein eigenes |
| **Referenzen** | Woran der Agent seine Bilder misst | Standbilder, Screenshots, Clips in `references/` von Preset oder Projekt |

Dazu kommen der [Werkzeug-Skill](../skills/superint-video/SKILL.md) (Projekt, Szenen-API, CLI, Review, Rendern) und [`superint-audio`](../skills/superint-audio/SKILL.md) (Stimme, Musik, SFX, Mix; je Anbieter eine eigene Datei, Google AI Studio oder OpenRouter). Die App kopiert sie in der Einrichtung mit einem Klick („Skills hinzufügen“). Sind die Skills im Ordner des Agenten nicht mehr die der App, etwa nach einem Update, steht dort „Skills aktualisieren“: Die App ersetzt sie durch ihre eigenen und hebt die bisherigen unter `%USERPROFILE%\.superint-video\replaced-skills\<agent>` auf, je Skill die letzte Fassung. Einen verknüpften Skill-Ordner (Symlink oder Junction) fasst sie nie an. Von Hand kopierst du alle Ordner aus `skills/` (im Paket oder Repository) an die Stelle, an der dein Agent Skills sucht:

| Agent | Ordner |
| --- | --- |
| Claude Code, für alle Projekte | `%USERPROFILE%\.claude\skills\<skill>` (Mac: `~/.claude/skills/<skill>`) |
| Claude Code, nur ein Projekt | `<projekt>\.claude\skills\<skill>` |
| ChatGPT Codex | `%USERPROFILE%\.codex\skills\<skill>` |
| Google Antigravity (App und CLI) | `%USERPROFILE%\.gemini\config\skills\<skill>` |
| Google Antigravity, nur ein Projekt | `<projekt>\.agents\skills\<skill>` |
| GitHub Copilot (App, CLI und VS Code) | `%USERPROFILE%\.copilot\skills\<skill>` (Mac: `~/.copilot/skills/<skill>`) |
| GitHub Copilot, nur ein Projekt | `<projekt>\.github\skills\<skill>` |

Alternativ schreibst du in den Auftrag: „Lies zuerst `<pfad>\skills\superint-video\SKILL.md`.“ Der Skill verwendet `superint-video` als Befehlsnamen. Lege den Paketordner in den `PATH` oder nenne dem Agenten den Pfad zu `superint-video.exe` (im Repository `.\dist\superint-video.exe`, auf dem Mac `/Applications/Superint Video.app/Contents/MacOS/superint-video`).

Du sagst nur, was du willst, in welchem Stil und ungefähr wie lang (Richtwert, kein Schnittmaß); der Agent fragt nur nach, was er nicht selbst gut entscheiden kann, etwa Screenshots des gewünschten Looks oder das Material zu deinem Produkt. Die Regeln in Skills und Presets sind eine Untergrenze, keine Obergrenze: Ein stärkeres Modell darf es besser machen und begründet das im Bericht.

**Zuschauen:** Studio öffnet sich mit dem neuen Projekt; ist die Startseite der App offen, wechselt sie von selbst dorthin. Unter „Fortschritt“ steht auch der Feinschliff (der Polish-Durchgang): welche Runde läuft, welches Bild gerade angesehen wird, wie viele fertig sind, und über „Befunde ansehen“ jedes Bild mit Befund und Korrektur. Der Bereich „Fortschritt“ rechts zeigt Briefing, Stil, Skills, Referenzen, den aktuellen Schritt, die letzten Änderungen, was gerade läuft („Läuft gerade“) und was der Agent zuletzt angesehen hat („Zuletzt angesehen“); die Vorschau lädt neu, sobald eine Szene dazukommt. Während eines Renders zeigt die Vorschau das gerade berechnete Bild mit Prozent, Bildern pro Sekunde, Restzeit und einem Filmstreifen, auch wenn der Agent ihn über die Kommandozeile gestartet hat. Am Ende läuft dort der fertige Film. Am Ende steht im Bericht ein Making-of zum Einfügen unter das Video.

### Ein Video beauftragen

Ein Satz genügt:

```text
Nutze den Skill superint-video: Explainer im Flat-Vector-Stil, 60 Sekunden, Thema „Warum Schlaf das Gehirn putzt“, Ordner ./schlaf.
```

```text
Nutze den Skill superint-video: 25-Sekunden-Launch-Film für mein Produkt <Name>, Material unter <URL>, im Branding aus ./brand, Ordner ./launch.
```

Für ein Erklärvideo arbeitet der Agent dann in festen Schritten (`superint-explainer`), die jeweils eine Datei im Projekt hinterlassen:

1. Recherche mit Themen-Memo und Claim-Register (`research.md`): jede tragende Behauptung mit Quelle, Geltungsbereich und Status
2. Drei Konzepte mit eigener Bildwelt, begründete Auswahl (`concepts.md`) und eine bezifferte Gestaltungsvorgabe (`direction.md`)
3. Drei Skriptentwürfe, der beste überarbeitet in Lehrer-, Hör- und Wahrheitsdurchgang (`script.md`)
4. Beat-Board mit Auslösewort je Bildereignis (`beats.md`)
5. Style-Frames für Hook, Aha und Titel
6. Restliche Szenen aus den Preset-Bausteinen
7. Review per Kontaktbogen mit Checkliste
8. Polish mit frischen Augen, Bild für Bild: Fehler beheben und Details ausarbeiten, in so vielen Runden, wie in der Einrichtung eingestellt
9. Render und Übergabe: Du siehst den Film, bevor irgendetwas anderes passiert
10. Nach deiner Abnahme: Thumbnail und Bericht mit Titelvorschlägen und Quellen (`report.md`)

Jeder Schritt läuft in Kritikrunden. Willst du zwischendurch entscheiden, setze Stopps (`concept`, `script`, `frames`, `contact`). Hast du schon einen Sprechertext, gib ihn mit; er wird unverändert übernommen.

Der vollständige Auftrag mit allen Eingaben steht in [prompts/explainer.md](../prompts/explainer.md); dazu Varianten für Shorts, eigene Skripte und Änderungen in [prompts/](../prompts/README.md).

**Ton:** Stimme, Wort-Timestamps und Musik erzeugen die Befehle `voice`, `transcribe` und `music`. Standard ist Google AI Studio mit `GEMINI_API_KEY` (`gemini-3.8-flash-tts`, `gemini-transcribe-1`, `lyria-4`). Ohne Gemini-Schlüssel nutzen Google Cloud und OpenRouter für Musik weiterhin Lyria 3 Pro. Die Soundeffekte kommen aus [Earshot](https://github.com/Leonxlnx/earshot) (lokal, MIT): `sfx kit` rendert sie, `sfx place` setzt sie auf die Frames. `mix` mischt und mastert auf −14 LUFS. Musik ist leiser Hintergrund: `mix` legt sie etwa 22 dB unter die Stimme und schreibt diese Lautstärke in den Musik-Clip, damit die Vorschau in Studio so klingt wie der fertige Film. Stellst du die Lautstärke der Musik in Studio selbst ein, bleibt dein Wert. Ohne API-Schlüssel sprichst du selbst (`voice own`, siehe „Eigene Stimme“) oder der Film bleibt ohne Stimme; Musik gibt es dann nur aus einer Datei, die du mitbringst.

### Tonprüfung

Wähle das Modell in deinem Coding-Agenten. Die Empfehlungen in der Einrichtung betreffen die Filmproduktion im Agenten. Die Einstellungen für Sprachsynthese, Transkription und Musik bleiben unabhängig davon. Die App kann die aktuelle Sitzung des Agenten nicht auslesen.

Unterstützt die Sitzung Audiodateien, kann der Agent den erzeugten Ton direkt prüfen. Ein kurzer Ausschnitt reicht zum Beispiel, um einen selbst programmierten Effekt am Schnitt zu hören. Für einen Ausschnitt von Sekunde 12 bis 18 im Filmordner genügt `superint-video listen renders/draft.mp4 --local --start 12 --end 18`. Der Befehl erzeugt mit FFmpeg unter `process/listen/` eine Stereo-WAV und meldet Lautheit und True Peak. Er lädt nichts hoch. Der Agent muss die Datei über seine Audioeingabe empfangen. Bei längeren Passagen gibt `nextStart` nach 60 Sekunden den Start des nächsten Ausschnitts an.

`superint-video doctor --json` zeigt unter `capabilities.audioReview`, ob FFmpeg für den lokalen Ausschnitt vorhanden ist und ob Earshot mit einem Gemini-Schlüssel eingerichtet ist. Der Aufruf ohne `--local` überträgt den Ton zur Prüfung über Earshot an Google. Für die Klangbibliothek bleibt Earshot lokal nutzbar.

### Ein vorhandenes Video nachbauen

Ein Video, das du gemacht hast oder verwenden darfst, baut der Agent als Film nach, den du in Studio ändern kannst:

```text
Nutze den Skill superint-video: Bau dieses Video nach, damit ich es bearbeiten kann: C:\Videos\produktclip.mp4
```

`superint-video rebuild open` legt den Film in Größe, Bildrate und Länge des Originals an, übernimmt seinen Ton unverändert und listet jeden Schnitt und jeden Bildwechsel. Schrift, Untertitel, Karten, Diagramme, Hintergründe und Bewegung baut der Agent als Szenen nach; was Code nicht zeichnen kann (gefilmte Menschen, Fotos, Logos, gemalte Szenen), schneidet `rebuild lift` aus dem Original auf seinem eigenen Ausschnitt aus. `rebuild compare` vergleicht den Film mit dem Original, ohne Rendern an einzelnen Bildern oder über den ganzen Render: fehlende Schnitte, Tonversatz, schwache Stellen, die schwächsten Bilder nebeneinander. Am Ende bekommst du den Film, ein Video mit Original und Nachbau nebeneinander und im Bericht, was nachgebaut und was übernommen ist. Nachgebaut werden nur Videos, die du verwenden darfst; der Agent lädt nichts herunter.

### Ein Programm auf deinem Rechner zeigen

Soll ein Film ein Programm zeigen, das auf deinem Rechner installiert ist, etwa Google Antigravity, Excel oder ein Fachprogramm, sieht sich der Agent vorher dessen Fenster an und baut die Oberfläche danach in Code nach:

```text
Nutze den Skill superint-video: Lektion über <Programm>, 90 Sekunden. Das Programm ist offen; sieh dir sein Fenster an, bevor du es nachbaust.
```

**Erst erlauben.** Aufnahmen anderer Programme sind aus, bis du sie erlaubst: Setze in der App unter **Einrichtung** → „Programme aufnehmen“ das Häkchen bei „Mein Coding-Agent darf Programmfenster auf diesem Rechner aufnehmen“. Vorher nimmt `capture` nichts auf und nennt auch keine Fenster; dein Agent bittet dich dann um die Erlaubnis. Geben kannst nur du sie, in der App. Zurücknehmen geht mit demselben Häkchen oder mit `superint-video settings set allowCapture false`.

`superint-video capture window <programm>` nimmt ein Bild (PNG) des Fensters auf, mit `--seconds 5` einen Clip (MP4) samt Kontaktbogen. Das geht mit jedem Programm, gleich womit es gebaut ist, und auch dann, wenn ein anderes Fenster davorliegt; ein minimiertes Fenster wird für die Aufnahme kurz gezeigt und danach wieder minimiert. `capture list` nennt die offenen Fenster und die Bildschirme. Ein Menü, ein Tooltip oder ein Dialog über dem Fenster kommt mit `--on-screen` ins Bild, und `--delay 5` lässt dir fünf Sekunden, um es zu öffnen. `capture screen` nimmt einen ganzen Bildschirm auf. Mit `--project <film>` landen die Aufnahmen nummeriert in `process/live/` des Films, sonst nennst du die Datei mit `--output`; eine vorhandene Datei wird nie überschrieben. Strg+C bricht eine laufende Aufnahme ab und räumt auf. Die Aufnahmen sind Arbeitsmaterial für den Agenten und kommen nicht in den Film.

Aufgenommen wird, was im Fenster steht. Öffne vorher ein leeres Projekt oder eine Testdatei und schließe, was dein Agent nicht sehen soll. Der Befehl braucht Windows, ein aktuelles FFmpeg und deine Erlaubnis; ob alle drei da sind, zeigt `doctor --json` unter `capabilities.capture`.

## Presets, Referenzen und Briefing

Ein Preset legt nur den Look fest: Formate, Farben, Schrift, Formen, Bewegung, Bausteine und Referenzbilder. Wie der Film geplant und geschnitten wird, kommt aus dem Ablauf-Skill, darum passt jedes Preset zu jedem Ablauf. Mitgeliefert sind 27 Presets: sechs Hausstile, die eigene Anweisungen mitbringen, und 21 weitere, nach Familien geordnet wie in der [Stilliste des Skills](../skills/superint-video/references/styles.md). Wo nichts anderes steht, arbeitet ein Preset in 16:9, 9:16 und 1:1, und sein Standard-Ablauf ist `superint-explainer`.

**Hausstile, mit eigenen Anweisungen**

- `blank`: kein Hauslook. Geist, dunkler Grund, ein Akzent, neutrale Helfer. Der Look kommt aus Briefing, Brand-Kit und Referenzen; der übliche Start für Launch-Filme.
- `launch`: die echte Oberfläche des Produkts, in Code nachgebaut, auf dunklem Grund; Geist und JetBrains Mono, die Farben der Marke oder eine Graustufe mit Weiß als Aktionsfarbe; große Zeilen über einem weich gezeichneten Bild, ein Schlussbild aus der letzten Form des Films. Für Launch-, Update- und Feature-Filme, die zur Musik geschnitten sind. Standard-Ablauf: `superint-launch`; der Launch-Film von Superint Video liegt als Beispiel im Skill.
- `flat-explainer`: flache Vektorgrafik mit Cel-Shading, Figuren-Rig, Requisiten und Orte, helle Farbwelten, runde Schrift (Nunito); Bausteine für Titel, Kernaussage, Zahl, Größenvergleich, Ablauf, Zoom, „einer unter vielen“, Verlauf und Outro, jeweils für 16:9, 9:16 und 1:1. Standard-Ablauf: `superint-explainer`.
- `miniature-3d`: eine fotografische Miniaturwelt, vollständig aus Code gerechnet, mit eigenem WebGL2-Renderer: echte Tiefenunschärfe, Bewegungsunschärfe, weiche Schatten, Spiegelungen, Filmkorn. Räume eines aufgeschnittenen Hauses bei Nacht, Dinge handeln von selbst, keine Menschen, eine durchgehende Kamerafahrt auf den Wortzeiten der Stimme. Nur 16:9, rund eine Sekunde Rechenzeit je Bild. Das Projekt startet mit einem fertigen Raum und einer fotorealen Tasse. Renderer, Rezepte und der ganze Beispielfilm stehen im Skill `superint-miniature`.
- `faltwerk`: ein Pop-up-Buch auf dem Tisch eines Papiermachers, ebenfalls ganz aus Code gerechnet: Ledereinband mit Goldprägung, Seiten, die auf der Stimme umblättern, und auf jeder Doppelseite ein Bild aus geschnittenem Papier, das sich beim Aufschlagen von selbst aufstellt und auf die Wörter der Stimme handelt. Eine Doppelseite je Kapitel, eine Kamerafahrt ohne Schnitt, 16:9. Standard-Ablauf `superint-explainer`; der Skill `superint-faltwerk` enthält Mechanik, Timing und einen ganzen Film als Beispiel.
- `lernwerk`: ein E-Training auf weißer Seite. Die Oberfläche, um die es in der Lektion geht, ist in Code als echtes HTML nachgebaut: Eingabefelder in Pillenform, Haarlinien, weiche Schatten, fast schwarze Schrift in Geist und Farbe nur dort, wo sie etwas bedeutet. Eine ruhige Kamera fährt über eine einzige weiße Arbeitsfläche, Text wird getippt, Antworten laufen ein, ein Textmarker zeigt, wovon die Stimme spricht, und ein schmaler Zähler hält die Lektion fest. 16:9. Standard-Ablauf `superint-explainer`; Bausteine für Lektion, Chat, Checkliste und Schlussbild, dazu unter `example/` ein ganzer Film als Vorlage, dessen Zeiten ein kleines Skript aus den Wortzeiten der Stimme schreibt.

**Klassenzimmer und Notizbuch**

- `whiteboard`: Unterricht am Whiteboard, ohne Hand: Boardmarker in Schwarz, Blau und Rot (dazu ein feinerer grüner) schreiben und zeichnen Strich für Strich, mit gleichmäßiger, lasierender Linie, in einer Druckschrift (Shantell Sans); die Tafel glänzt, trägt die Geister alter Lektionen, und die Kamera fährt an einer einzigen langen Tafel entlang, sodass der Film wie eine durchgehende Tafel wirkt. Farbe ist Schraffur, nie Fläche; Haftnotizen und Magnete, eine Aufgabe auf Papier, ein Wischer für den einen falschen Schritt; was sich bewegt, läuft in Stop-Motion mit Geisterspur. Bausteine für Titel (Haftnotiz mit Magnet, doppelt rot unterstrichen), Merksatz im Kasten, Zahl, die in einem Messbecher hochzählt, Ablauf auf Haftnotizen, Balkendiagramm von Hand (in 9:16 liegend), einen Ort (eine Stadt am Fluss im Regen), eine durchgerechnete Aufgabe mit weggewischtem und neu geschriebenem Schritt und Outro, bei dem die Marker in die Ablage gelegt werden.
- `chalkboard`: Eine Unterrichtsstunde an der grünschwarzen Schultafel, ohne Hand: Kreide schreibt Strich für Strich in einer eigenen Druckschrift (keine Schriftart, jeder Buchstabe ein wenig anders) und greift nur auf den Spitzen der Tafel, sodass leichte Striche körnig aufbrechen; Weiß für den Stoff, Gelb für das Wichtige, Rosa für Fehler, Blau für Skizzen. Auf der Tafel liegt der Schleier früherer Stunden, der Tafelwischer verschmiert, der nasse Schwamm putzt und hinterlässt einen dunklen Streifen, der von den Rändern her trocknet; was sich bewegt, wird achtmal in der Sekunde neu gezeichnet und lässt Geisterspuren zurück, und zwischen den Szenen schiebt sich die Tafel nach oben. Bausteine für Titel (Fach, Klasse und Datum in den Ecken, die Frage doppelt gelb unterstrichen, daneben ein Glas Wasser mit schwimmendem Eiswürfel), Merksatz im gelben Rahmen, Zahl, die auf dem Zahlenstrahl in Bögen abgezählt wird, Ablauf in vier Schritten, ein Diagramm, mit dem Lineal gezogen und von Hand durch die Messpunkte gezeichnet, einen Ort (ein Dorfsee im Januar im Schnitt, mit Eisläuferin, Fischen und Schnee), die Korrektur einer falschen Behauptung (durchgestrichen, weggewischt, die richtige Antwort über den Schmierfleck geschrieben) und Outro (der Schwamm wischt die Mindmap weg, dann der Merksatz im Rahmen und ein Smiley).
- `sketchnote`: Visuelle Notizen in einem Notizbuch mit Punktraster, ohne Hand: ein schwarzer Fineliner mit Druck in der Linie schreibt und zeichnet Strich für Strich in einer eigenen Handschrift (keine Schriftart), Überschriften in Großbuchstaben, hohl und mit Marker gefüllt oder auf einem Banner; zwei Marker (Ringelblumengelb und Petrol) in streifigen Bahnen, die am Rand Weiß stehen lassen und sich beim Kreuzen verdunkeln, dazu ein grauer Marker für Schatten. Kästen, Sprechblasen, Wolken und Ringe, kleine Icons und Bohnenmännchen, Pfeile und gepunktete Spuren; die Kamera bleibt nah an der Notiz, die gerade entsteht, und fährt am Ende zurück. Bausteine für Titel (schon im ersten Bild fertig), Merksatz im Kasten mit einer Zeichnung im Ring, Zahl (Prozente als 100 Kreise), Ablauf entlang eines gestrichelten Wegs mit Fahne, Balkendiagramm mit einer Person und Sprechblase, einen Ort als kleine Karte mit Stationen, die Signatur „Seite“ (Notiz für Notiz, dann zurück aufs ganze Plakat) und Outro mit Häkchen; Abgang mit einem schnellen Schwenk zur Seite.
- `tablet-sketch`: Zeichnen auf dem Tablet, ohne Hand und ohne App-Oberfläche: Jede Zeichnung entsteht in fünf Ebenen (hellblaue Skizze, Tusche aus einem druckempfindlichen Pinsel, flache Farbflächen, die eine nach der anderen hineinfallen, Schatten als Schleier, weiße Lichter), und die Skizze verblasst, sobald die Tusche steht. Beschriftung in Mali mit Textmarker hinter dem markierten Wort, ein schlanker Stift, eine Leinwand, die sich leicht dreht; was sich bewegt (Dampf, Bläschen), läuft in Stop-Motion. Bausteine für Titel, Merksatz, Zahl, die in einem Glas aufgeht, Ablauf mit Zoom auf jede Stufe, Liniendiagramm, einen Ort (eine Küchenecke), die Signatur „Ebenen“ (das Bild fährt in seine Ebenen auseinander und wieder zusammen) und Outro mit Unterschrift.
- `stick-figure`: Strichmännchen, die spielen: Kreisköpfe, gerade Knochen mit weich gebogenen Knien und Ellbogen, Punkthände und kurze Füße in einer gleichmäßigen runden Federlinie auf Cremepapier, ferne Dinge dünner und in Bleistiftgrau. Die Figuren tragen ihr Gewicht, gehen mit festen Schritten, holen vor dem Zeigen aus und reagieren mit dem ganzen Körper; in Gruppen steht keine wie die andere. Ein Kobaltblau für die Hauptfigur und die handschriftlichen Notizen (Caveat) mit Pfeil, Überschriften in Jost. Bausteine für Titel (Schild über den Köpfen, schon im ersten Bild fertig), Merksatz, Zahl, Treppe der Schritte, eine Menge, die in die Reihen eines Diagramms läuft, einen Ort (Straße mit Häusern oder Hof mit Scheune und Feldern) mit langsamer Parallaxe, die Signatur „Ringe“ (Gruppen in Ringen, eine Nachricht geht von Nachbar zu Nachbar und über eine Verbindung weiter, die Kamera tritt Ring für Ring zurück) und Outro mit Winken; Abgang, indem die Linien rückwärts verschwinden.
- `one-line`: Alles aus einer Linie: Eine feine blauschwarze Federlinie auf warmweißem Papier zeichnet erfundene Profilgesichter, Alltagsdinge und Orte und schreibt die Wörter in einer verbundenen Schreibschrift, ohne abzusetzen; dünn wird sie nur, wo der Stift von einem Teil zum nächsten gleitet. Eine flache Terrakotta-Form hinter dem Wichtigen, Kleingedrucktes in Geist. Bausteine für Titel (schon im ersten Bild fertig), Zitat mit Sprecher, Zahl auf demselben Boden wie ein Bild, Schritte als Stationen, Balkendiagramm, Ort (Stadt, Land oder Küste), die Signatur „Verwandlung“ (eine Zeichnung wird Punkt für Punkt zur nächsten) und Outro; Abgang, indem die Linie aus dem Bild gezogen wird.

**Pinsel und Stift**

- `urban-sketch`: Seiten eines Skizzenbuchs, vor Ort gezeichnet: Augenhöhe und Fluchtpunkte in Bleistift, darüber eine lockere Füllerlinie, Häuser, Plätze, Häfen und Menschen in echter Perspektive, dann Aquarelllasuren, die neben den Linien sitzen, in den Schatten körnen und zum Rand hin auslaufen, auf warmem, körnigem Papier; Notizen in einer Handschrift (Bad Script), ein Wort mit Zinnoberrot unterstrichen, Abgang durch Umblättern. Bausteine für Titel (eine Straßenecke über eine Doppelseite, schon im ersten Bild fertig), Kernaussage neben einer Türstudie, Zahl über den Dächern der Stadt, Ablauf als Spaziergang auf einer Skizzenkarte, Höhen als Häuserzeile, einen Hafen als Ort, die Signatur „Vor Ort“ (vom ersten Strich bis zur letzten Lasur) und Outro.
- `colored-pencil`: Tafeln eines Naturkundebuchs in Buntstift: Schraffuren in zwei, drei Richtungen und mehreren Lagen auf weißem Papier mit Körnung, die der Form folgen (die Blattadern entlang, die Wurzel hinab, um einen Stein), Licht von links oben, ausgesparte Adern, Wurzeln und Glanzlichter; der Boden im Schnitt mit seinen Horizonten, Wurzeln, Regenwurmgang und Engerling, Pflanzen und Tiere artgetreu, lateinische Namen an feinen Führungslinien; Schrift Kalam, ein Wort in Zinnoberrot unterstrichen, Abgang durch Verblassen ins Papier. Bausteine für Titel (eine Wiese über aufgeschnittenem Boden, schon im ersten Bild fertig), Kernaussage neben einer Lindenblattstudie, Zahl neben einer Sonnenblume, Ablauf als Keimungstafel, Wurzeltiefen als Diagramm, einen Ort als Landschaftsvignette, die Signatur „Bodenschnitt“ und Outro.
- `crayon`: Wachsmalkreide auf Zeichenpapier wie in einem Bilderbuch: jede Form dunkel umrandet und mit Strichen hin und her ausgemalt, die Körnung des Papiers schimmert durch, leuchtende Farben aus der Kreideschachtel, Ballonbuchstaben für Titel und Zahlen, ausgeschnittene Papierfiguren mit weichem Schatten, nachts eine Wasserfarbe, die am Wachs abperlt, und ein Tiefenmodus, in dem Kreidelandschaften in Schichten vorbeifliegen; Schrift Nunito. Bausteine für Titel (sonnige Bilderbuchseite mit Igel), Merksatz zur Schlafenszeit, Zahl mit Apfelbaum, Ablauf als Weg mit Trittsteinen, Diagramm aus Wachsmalstiften, Ort als Atlasseite mit Bergsee, die Signatur „Flug“ und Outro mit Regenbogen.

**Schablonen, Holzstöcke und Platten**

- `silkscreen-poster`: ein Reiseplakat aus dem Siebdruck, mit eigener WebGL2-Druckmaschine gerechnet: bis zu sechs deckende Farben, eine nach der anderen mit dem Rakel auf cremefarbenes Papier gezogen, jede ein Haar versetzt, sodass an den Kanten das Papier blitzt. Eine Stufenleiter vom hellen Himmel bis zur dunkelsten, nächsten Farbe, Berge und Häuser mit Licht- und Schattenseite, Himmel in Streifen, schmale Versalien im Himmel und ein gedrucktes Informationsband am Fuß. Bausteine für Titel, Kernaussage, Zahl, Ablauf als Route, Balken, einen Ort (ein Dorf am Bergsee), dieselbe Straße von Tag zu Nacht umgefärbt und Outro.
- `halftone-dossier`: eine Akte auf dem Schreibtisch unter der Lampe, gedruckt wie ein Zeitungsfoto, mit eigener WebGL2-Druckmaschine gerechnet: jeder Ton aus Rasterpunkten, Fotos im feinen Raster, Mappen, Klebeband und Balken in groben Punkten, Schwarz mit einem Rot und einem Ocker auf Zeitungspapier, jede Farbe in ihrem eigenen Winkel und ein Haar versetzt. Mappen, Formulare, Zeitungsausschnitte, Karteikarten und nächtliche Fotos von Bahnsteig, Straße und Hafen; Notizen tippen sich selbst, Stempel schlagen auf, ein roter Faden läuft von Nadel zu Nadel. Bausteine für Titel, Kernaussage als Zeitungsausschnitt, Zahl auf der Karteikarte, Ablauf an der Pinnwand, Balken im Prüfbericht, einen Ort (eine Bahnhofstraße im Regen), eine Lupe, die im Foto das entscheidende Detail findet, und Outro.
- `ukiyoe`: ein Farbholzschnitt auf Washi: eine schwarze Linienplatte, darüber lasierende Farben, die sich beim Übereinanderdrucken mischen, verlaufend abgewischte Himmel und Berge (Bokashi), Holzmaserung, ein leichter Versatz der Platten, Nebelbänder, Titel in Kartuschen und ein Siegel daneben; jede Szene druckt sich Platte für Platte selbst. Eine Mincho-Schrift (Shippori Mincho B1), schwarz gedruckt, das markierte Wort in Rot. Bausteine für Titel (eine Bucht bei Sonnenaufgang), Kernaussage (ein Fluss unter einem blühenden Kirschzweig), Zahl (Fischerboote zünden bei Mondschein ihre Laternen an), Ablauf als vier kleine Drucke auf einem Bogen, Festbanner als Balken, einen Ort (ein Hafenstädtchen in der Dämmerung), Andrucke (vier Platten, ein Bild) und Outro (ein Boot segelt in den Abend).

**Dekorative Kunst**

- `paper-lightbox`: eine Lampe aus geschnittenem Papier, von hinten beleuchtet: Weiße Bögen stehen hintereinander in einem flachen Kasten, jeder Ton entsteht aus der Zahl der Bögen, durch die das Licht fällt, und jede Farbe ist die der Lampe (sieben Lichtstimmungen vom Morgen bis zur Nacht); Fenster, Laternen, Mond und Buchstaben sind ausgeschnitten und glühen, und die Kamera blickt mit Parallaxe in die Tiefe des Kastens. Eine warme Antiqua (Fraunces), deren Buchstaben durch dunklen Karton geschnitten sind. Bausteine für Titel (ein Tal in der Dämmerung, ein Dorf macht Licht), Kernaussage (ein Kind lässt einen Drachen aus Seidenpapier steigen), Zahl (eine Stadt füllt sich mit hellen Fenstern), Ablauf in vier Bogenfenstern, Türme als Balken hinter einer Kaimauer, einen Ort (ein Hafen mit Leuchtturm und Segelbooten), ein Andenken (die Kamera fährt aus dem Kasten heraus und zeigt die Lampe auf dem Tisch) und Outro (eine Straße geht Fenster für Fenster schlafen).
- `vintage-collage`: Ein Sammelalbum aus dem Zeitalter der Dampfmaschine: im Code gestochene Stahlstiche, mit der Schere ausgeschnitten und von Hand koloriert, auf vergilbtem Papier zwischen gerissenen Fetzen von Zeitungen, Notenblättern und Landkarten, mit Briefmarken, Poststempeln, Gepäckanhängern und Klebeband; Titel aus ausgeschnittenen Buchstaben (Superint Fatface nach Abril Fatface, Old Standard TT), Text von der Schreibmaschine (Courier Prime). Die Ausschnitte drehen sich auf Musterbeutelklammern aus Messing, mit zwölf Zeichnungen pro Sekunde. Bausteine für Titel (Ballon über Papierfetzen), Kernaussage einer sprechenden Silhouette, Zahl aus ausgeschnittenen Ziffern, Ablauf als Buchtafeln, ein Balkendiagramm aus Papierstreifen, einen Ort als Postkarte, eine Erfindung, die Teil für Teil zusammengesetzt wird und abhebt, und Outro.

**Animation und Comics**

- `midcentury-toon`: Ein Zeichentrick wie aus einem Lehrfilm der Fünfzigerjahre: flache Farbflächen, leicht versetzt neben einer dünnen Linie gedruckt, Trockenpinsel auf Cremepapier und begrenzte Animation auf Dreier; zwei eigene Figuren (Vera, die Lehrerin mit Katzenaugenbrille und Zeigestock, und Wendell, der eckige Schüler, dem vor Schreck die Haare abheben). Zwei Schriften: Jost für Titel, Tafel und Schilder, Damion als Pinselschrift für Unterzeilen und Bänder. Bausteine für Titel (schiefe Karte mit hüpfenden Buchstaben), Kernaussage (auf der Tafel im Klassenzimmer), Zahl (Sternabzeichen mit Take), Ablauf (Dias im abgedunkelten Raum), Ort (Straße unter einem Straßenschild der Fünfziger), Bildstatistik an der Wand, Vergleich „So nicht / So geht’s“ mit Stempeln und Outro („Ende“).
- `comic-history`: Geschichte als Papier-Cartoon auf einer gedruckten Landkarte, von oben gefilmt: Gebiete werden herausgerissen und in der Farbe des neuen Besitzers wieder eingeklebt, dazu Sprechblasen, Jahreszahlen auf Karten, Nadeln und Stempel; zwei eigene Gliederpuppen (der runde Hugo und die lange Ida) spielen die Länder in Mantelfarbe und Hut. Jeder Baustein nimmt `map` (eine Ansicht wie `Europa` oder `Skandinavien`, eine Liste von Ländern oder ein Feld aus Längen- und Breitengraden) und `roles` (wer wen spielt, z. B. `Dänemark+Norwegen: hugo, crown, red; Schweden: ida, crown, blue`). Zwei Schriften: Fraunces für Titel, Jahreszahlen und Namen, Comic Neue für die Sprechblasen. Bausteine für Titel, Kernaussage (Sprechblase), Zahl (angepinnte Karte mit Take), Ablauf (Zeitstrahl am roten Faden), Ort (die Kamera fährt heran, Nadel, Schild und Zettel), Balkendiagramm aus Papierstreifen, Annexion (ein Gebiet wird herausgerissen und neu eingeklebt) und Outro. Die Karte zeigt die heutigen Grenzen.

**Kino und Archiv**

- `archive-lighttable`: ein Archiv auf dem Leuchttisch, von oben gefilmt: Glasnegative, Laternbilder, Filmstreifen, Kontaktbogen und verblasste Farbdias leuchten im Licht des Tischs, daneben Karteikarten und Etiketten, eine Lupe gleitet über die Einzelheiten, roter Fettstift kreist ein, die Worte stehen auf einer Folie. Alle Fotos zeigen eine erfundene Stadt in ihrem Jahr, sodass Damals und Heute nebeneinanderliegen. Bausteine für Titel, Merksatz, Zahl, Ablauf, Diagramm aus Filmstreifen, Ort, die Signatur „Vergleich“ und Outro.
- `found-footage`: ein gefundenes Camcorder-Band, nachts in einer leeren Tiefgarage, einem Versorgungsgang und einer Aufzugshalle aufgenommen: Handkamera unter Leuchtstoffröhren, Belichtung und Schärfe suchen, das Band rauscht, verschmiert und reißt. Die Worte stehen auf Aushängen, Schildern, einer LED-Anzeige und der Aufzugstafel oder kommen aus dem Titelgenerator der Kamera. Bausteine für Titel, Merksatz, Zahl, Ablauf, Diagramm, Ort, die Signatur „Licht aus“ und Outro.

**Pixel, Polygone und Spielzeug**

- `pixel-diorama`: Pixelkunst in einer kleinen, beleuchteten 3D-Welt, gerechnet von einem eigenen WebGL2-Renderer: Pixeltexturen auf Häusern, Wegen und Wasser, aufrechte Pixel-Sprites mit eigenen Schatten, tiefe Sonne, warme Laternen, Leuchten und Schärfentiefe, jede Szene mit ihrer Tageszeit; Schrift Alegreya. Bausteine für Titel (das Dorf in der Dämmerung), Kernaussage am Lagerfeuer, Zahl aus Himmelslaternen, Ablauf als Weg mit Feuerschalen, ein Diagramm aus wachsenden Türmen, einen Ort mit Namen wie im Spiel, einen Tag im Dorf vom Morgen bis zur Nacht und Outro.
- `brick-toy`: Eine Welt aus glänzenden Kunststoffsteinen mit Noppen, gerechnet von einem eigenen WebGL2-Renderer: Steine, Platten, Dachsteine und runde Teile in Spielzeugfarben auf einer grünen Grundplatte, weiches Tageslicht, jedes Teil fällt mit einem Klick auf seine Noppen; Schrift Fredoka. Ohne Markennamen, Logos und Minifiguren. Bausteine für Titel (ein Garten baut sich auf), Kernaussage über einer Straße, Zahl mit einem wachsenden Turm, Ablauf als Bauabschnitte eines Hauses, ein Diagramm aus gestapelten Säulen, einen Ort mit Fahne und Schild, einen Roboter, der sich selbst baut und winkt, und Outro über der ganzen Platte.

```powershell
.\superint-video.exe preset list
.\superint-video.exe new .\schlaf --preset flat-explainer --workflow superint-explainer --topic "Warum Schlaf das Gehirn putzt" --seconds 60 --reference .\look\01.jpg,.\look\02.jpg
.\superint-video.exe new .\launch --preset blank --workflow superint-launch --topic "Acme 2.0" --seconds 25
```

`new` braucht `--preset`, der Look ist also immer eine bewusste Wahl. Es kopiert das Preset vollständig ins Projekt, legt die Referenzen nach `references/` und schreibt `brief.md` mit Thema, Botschaft, Ablauf, Look, Referenzen, Länge, Format, Sprache, Stopps und Wortbudget für den Sprechertext. Weitere Optionen: `--message "<der eine Satz>"`, `--language`, `--audience`, `--must "<text>"`, `--avoid "<text>"`, `--stop <namen>` (die Stopps nennt der Ablauf-Skill, beim Erklärvideo `concept,script,frames,contact`), `--script <datei>`, `--polish-rounds 1-3` (Runden des Feinschliffs nur für diesen Film).

**Referenzen für immer:** `preset reference flat-explainer .\look\*.jpg` legt Bilder ans Preset; jedes neue Projekt bekommt eine Kopie und der Agent misst Style-Frames und Kontaktbögen daran. Bei eingebauten Presets landen sie in `%USERPROFILE%\.superint-video\presets\_references\<name>`. Screenshots fremder Filme gehören nicht in Git.

**Eigene Presets:** Am schnellsten schreibt ein Modell den Stil aus Bildern oder aus einem fertigen Film (`preset create`, `preset from-film`, siehe „Eigenen Stil erstellen“ oben). Von Hand: `preset new mein-stil --from blank --reference a.png,b.png` legt `%USERPROFILE%\.superint-video\presets\mein-stil` an (oder im Ordner aus `SUPERINT_PRESETS`). Dort passt du `STYLE.md`, `kit/` und `blocks/` an. `preset export mein-stil` macht daraus eine Datei zum Weitergeben, `preset import <datei>` nimmt eine an. Aufbau und Felder: [Preset-Referenz](../skills/superint-video/references/styles.md).

Stile nachzuempfinden ist erlaubt; Presets und Skills weisen den Agenten an, keine Namen, Logos oder Figuren anderer Kanäle zu übernehmen.

## Prüfen, Snapshots erstellen und rendern

Im entpackten Paket:

```powershell
.\superint-video.exe inspect .\mein-video --json
.\superint-video.exe edit .\mein-video --clip intro --prop title="Neuer Titel" --set opacity=0.8
.\superint-video.exe check .\mein-video --json
.\superint-video.exe snapshot .\mein-video --frames 0,45,89 --output renders/snapshots
.\superint-video.exe review .\mein-video
.\superint-video.exe polish .\mein-video
.\superint-video.exe polish .\mein-video --accept
.\superint-video.exe render .\mein-video --output renders/video.mp4
```

Die Frame-Nummern müssen innerhalb der Projektdauer liegen. Snapshots enthalten PNGs, ein Kontaktblatt und `frames.json` mit Frame-Nummern und Revision. `check` meldet geprüfte Frames und Diagnosen; beurteilt wird das Ergebnis zusätzlich anhand der Bilder und des Videos.

`review` ist die Arbeitsrunde nach dem ersten kompletten Bau, noch vor dem Rendern. Jede Runde bekommt einen eigenen Ordner `renders/review/<n>/` mit:

- einem Kontaktblatt, auf dem alle 3 Sekunden ein Standbild liegt
- dem Arbeitsblatt `review.md`, mit einer Zeile pro Bild: was gerade gesprochen wird, was gemessen wurde, und leere Spalten für Mangel und Änderung

Über den ganzen Film misst das Tool drei Dinge:

- Stellen, an denen das Bild länger als 3 Sekunden fast stillsteht
- Figuren, die der Bildrand zu einem schmalen Streifen anschneidet
- Markierungen, die ihr Ziel nicht umschließen

Die letzten beiden misst es nur, wenn die Szenen ihre Akteure melden (siehe Szenen-API). Das Urteil fällst du oder dein Agent, das Tool misst nur.

```powershell
.\superint-video.exe review .\mein-video --offset 1.5
.\superint-video.exe review .\mein-video --strip 600-615 --frames 300 --crop 640,200,640,360
.\superint-video.exe review .\mein-video --frames 300 --camera -640,60,4
```

- `--offset 1.5` legt das Raster zwischen die Bilder der letzten Runde.
- `--strip` zeigt jeden einzelnen Frame eines Abgangs.
- `--crop x,y,breite,höhe` speichert einen Ausschnitt in voller Auflösung.
- `--camera x,y,zoom` macht Nahaufnahmen in Szenen mit Prüfkamera.

`polish` ist der letzte Blick vor dem Render, gedacht für Augen, die den Film nicht gebaut haben: einen Sub-Agenten, ein stärkeres Modell oder dich. Es geht den Film Bild für Bild durch und ist mit Absicht kurz:

- Ein Standbild alle 10 Sekunden, bei Filmen bis zu einer Minute alle 5 (`--every` für einen anderen Abstand). Ein Film von vier Minuten hat 28 Standbilder.
- Jeder Aufruf von `polish` macht genau das nächste Standbild, vom Bild, wie es in dem Moment ist, und nennt es unter `next`.
- Der Prüfer sieht es an, behebt im Code, was ein Zuschauer sofort sieht, und arbeitet aus, was dem Bild fehlt: Material, kleine Teile, Licht, Tiefe, etwas Leben.
- Der nächste Aufruf zeigt dasselbe Standbild einmal mit den Änderungen. Dann kommt die Zeile ins Arbeitsblatt `renders/polish/<n>/polish.md`: unter „Finding“, was falsch war oder fehlte (oder `ok`), unter „Fix“, was getan wurde, beginnend mit `fixed:`, `added:` oder `kept: <Grund>`. Der nächste Aufruf geht zum nächsten Standbild. Kein Bild wird öfter als zweimal gemacht.

Ist jede Zeile geschrieben, hält `polish --accept` den Durchgang fest und legt eine Übersicht aller Standbilder daneben (`contact-sheet.png`). Ein unterbrochener Durchgang geht beim ersten offenen Bild weiter.

**Runden.** Ein Film bekommt eine bis drei Runden (`polishRounds`, eingestellt unter „Visueller Qualitäts-Feinschliff vor dem Render“ oder im `brief.md` des Films). Eine Runde ist ein Prüfer: ein neuer Sub-Agent, der einmal durch den Film geht. Die Runden laufen nacheinander, jede auf dem Bild, das die vorige hinterlassen hat. Ist eine Runde festgehalten und eine weitere fällig, sagt `polish --accept` das (`next`), und der nächste `polish` beginnt die neue Runde: mit Standbildern zwischen denen der früheren Runden (Runde 2 um ein halbes Raster versetzt, Runde 3 um ein Viertel), einer Liste dessen, was frühere Runden behoben haben, und eigenen Fragen: Runde 2 prüft, ob die Korrekturen halten, und sucht dieselbe Art Fehler anderswo, im Hintergrund und in den Texten im Bild; Runde 3 verfolgt jedes Ding durch den ganzen Film und sieht auf Licht und Tiefe, Material und kleine Teile, Bildaufbau und das Ende. Studio zeigt neben dem Durchgang die Runde („Runde 2 von 3“). Eine Änderung nach der letzten Runde braucht nur einen Durchgang über die Standbilder, die sich geändert haben.

`render` verlangt bei Filmen mit `brief.md` einen festgehaltenen Durchgang der letzten Runde für das Bild, wie es jetzt ist. Notizen, Ton und Bericht ändern daran nichts, jede Änderung am Bild schon. Für Testrender gibt es `--quality draft`, zum bewussten Überspringen `--unpolished`. Projekte ohne Briefing, etwa aus `init`, rendern wie bisher.

Relative Ausgabepfade beziehen sich auf den Projektordner: Das Beispiel erzeugt `mein-video/renders/video.mp4`. Bestehende MP4s werden nur mit `--overwrite` ersetzt. Studio exportiert innerhalb des Projekts; die CLI erlaubt auch absolute Ausgabeziele.

Der Export erzeugt MP4, mit AAC bei aktivierten Audiospuren. Standard ist HEVC mit x265: etwa halb so große Dateien bei gleichem Bild. `--codec x264` liefert H.264, das auch dort abspielt, wo HEVC eine Erweiterung braucht. Vor Abschluss werden Abmessungen, Bildrate, Frame-Anzahl, Dauer und erwartetes Audio geprüft. `--quality draft` ändert Encoder-Geschwindigkeit und Qualität; Abmessungen und FPS bleiben gleich. Mehrere Browser nehmen die Bilder parallel auf, standardmäßig halb so viele wie CPU-Threads, höchstens 8. `--workers N` legt die Zahl fest. Die Bilder sind gleich, egal wie viele Browser arbeiten. Ausnahme: Beim ersten Zeichnen in einem frischen Browser weichen vereinzelt Pixel um eine Helligkeitsstufe ab, das macht die GPU auch mit einem einzigen Browser.

## Projektstruktur und Szenen-API

```text
mein-video/
├── brief.md            # Auftrag (von new)
├── research.md         # Fakten mit Quellen (Agent)
├── concepts.md         # Konzepte und Auswahl (Agent)
├── script.md           # Sprechertext mit Szenenmarken
├── video.json          # Abmessungen, FPS, Spuren, Clips und Eigenschaften
├── STYLE.md            # Art Direction des Presets
├── kit/                # Theme, Fonts und Hilfsfunktionen des Presets
├── blocks/             # Szenen-Bausteine zum Kopieren
├── scenes/             # HTML-Szenen
├── assets/             # Lokale Bilder, Fonts, Videos und Audio
└── renders/            # MP4s und Review-Snapshots
```

Mit `init` statt `new` entsteht ein minimales Projekt ohne Preset und Briefing.

`video.json` ist die maßgebliche Timeline. HTML definiert Aussehen und Animation; Clips definieren Platzierung, Dauer und Source-Offset. Zeitwerte werden als ganze Frames gespeichert. Bei 30 fps entsprechen 150 Frames fünf Sekunden.

Animierte Szenen registrieren sich über `defineScene({ render })`. Die Runtime stellt `interpolate`, `ease`, `spring` und reproduzierbaren Zufall bereit. Jeder Frame muss direkt, rückwärts und nach einem Sprung gleich aussehen: keine akkumulierte Animation, keine Uhrzeit als Animationsquelle und kein unkontrolliertes `Math.random()`.

Echtes HTML kann auch durch einen Shader gehen: Ein `<canvas>` zeichnet seine Kinder mit dem Attribut `drawable`, als Bild in einem 2D-Canvas oder als WebGL-Textur (HTML-in-Canvas). So steht eine echte Oberfläche mit echter Schrift auf einer Fläche im Raum mit Schärfentiefe, hinter einer Glaslinse, in einem Shader-Übergang oder als Bildschirm in der Miniaturwelt. Den Baustein dafür bringt die Runtime mit (`/runtime/html-in-canvas.js`); er sorgt auch dafür, dass Bilder aus dem Projektordner in solchem HTML erscheinen. Das braucht Chrome 157 oder neuer: Mit einem älteren Chrome halten `check`, `snapshot` und `render` mit einem Hinweis an, die Vorschau zeigt das HTML dann ohne den Effekt. Details: [HTML im Canvas](../skills/superint-video/references/html-in-canvas.md).

Fonts, Bilder und Abhängigkeiten werden lokal eingebunden. Zeitgesteuertes Video und Audio gehören in Manifest-Clips; Szenen-HTML mit eigenen `<video>`-/`<audio>`-Elementen wird abgelehnt. Details: [Szenen-API](../skills/superint-video/references/scene-api.md), [Projektformat](FORMAT.md), [JSON Schema](video.schema.json).

## Aus dem Quellcode bauen

Kurzfassung in [Für Entwickler](ENTWICKLER.md#aus-dem-quellcode-bauen). Zusätzlich zu den Laufzeit-Abhängigkeiten benötigst du Rust mit Windows-MSVC-Buildtools, PowerShell und Node.js mit npm, für den Installer [Inno Setup 6](https://jrsoftware.org/isinfo.php). Lokal geprüft: **Rust 1.101.0, Node.js 26.15.1 LTS, npm 12.2.3**. Abhängigkeiten sind in `Cargo.lock` und `studio/package-lock.json` festgehalten.

```powershell
git clone https://github.com/marlonka/superint-video.git
Set-Location superint-video
.\scripts\build.ps1
.\dist\superint-video.exe doctor --json
```

Der Build installiert Studio-Abhängigkeiten, generiert Manifest-Typen, prüft Schema und Svelte, führt Tests aus, baut Studio und bettet es in die Rust-EXE ein. Anschließend prüft er die echte HTTP-API und erzeugt unter `dist/` das Windows-ZIP mit Dokumentation, Skills und Prüfsummen und, wenn Inno Setup da ist, `Superint-Video-Setup.exe`. Auf einem Mac macht `./scripts/build-mac.sh` dasselbe für beide Mac-Prozessoren und schreibt `dist/Superint Video.app` und `dist/Superint-Video-macOS.zip`; dafür braucht es Rust über rustup, Node.js mit npm und die Xcode Command Line Tools. Ältere Pakete räumt er aus `dist/` weg. Optionen: `-SkipInstall` bei bereits installierten npm-Abhängigkeiten, `-DebugBuild` für eine Debug-EXE; `-SkipChecks` überspringt die normalen Prüfungen.

### Demo öffnen

Die Repository-Demo enthält drei HTML-Szenen, lokales SVG, ein synthetisches Video und synthetisches Audio. Video und Audio liegen nicht im Repository, sondern entstehen beim ersten Mal mit FFmpeg:

```powershell
.\scripts\generate-demo-assets.ps1
.\dist\superint-video.exe studio .\examples\demo
.\dist\superint-video.exe render .\examples\demo --output renders/demo.mp4
```

`-Force` erzeugt die Demo-Medien neu. Die separate `examples/fixture` zeigt Frame-Markierungen, Lücken, Source-Offsets und Überlagerungen.

## Tests und aktueller Stand

`scripts/build.ps1` baut und prüft alles lokal. Pull Requests prüfen die App unter Windows und macOS im Testprofil. Pakete entstehen auf `main`, bei Release-Tags und bei manuell gestarteten Builds. Die [Entwicklerhinweise](../CONTRIBUTING.md#prüfungen) erklären die schnellen lokalen Prüfungen. Die Integrationstests für Chromium und FFmpeg laufen separat.

```powershell
cargo test --test render_contract --test media_contract --test failure_contract -- --ignored --test-threads=1
```

Die lokale Prüfung umfasst über 100 Rust-Tests, die Szenen-Tests, 13 echte Chromium-/FFmpeg-Integrationstests und die HTTP-API in zehn Prüfgruppen. Die Gestaltungsregeln für Studio und App stehen im Repository in [docs/design.md](https://github.com/marlonka/superint-video/blob/main/docs/design.md) und [docs/REDESIGN.md](https://github.com/marlonka/superint-video/blob/main/docs/REDESIGN.md).

### Grenzen

- Windows x64 ist am meisten erprobt. Die Mac-App (macOS 11 oder neuer, Apple-Chip und Intel) ist neu: Bei jedem Build läuft sie auf einem Mac durch Tests, startet und rendert einen Film; im Alltag erprobt ist sie noch wenig. Linux ist nicht als funktionierender Build bestätigt.
- Die Mac-App hat keine Apple-Signatur, keinen Papierkorb vor macOS 15 (eine übernommene `.env` bleibt dann liegen) und keine Verknüpfungen; API-Schlüssel liegen dort nicht verschlüsselt, nur für dein Benutzerkonto lesbar.
- `capture` (Aufnahmen offener Programme) gibt es nur unter Windows und erst, wenn du es in der Einrichtung erlaubt hast. Fenster auf einem anderen virtuellen Desktop findet der Befehl nicht. Ein Programm, das sich gegen Aufnahmen sperrt, etwa ein Passwortmanager, liefert kein Bild (Fehler nach 15 Sekunden) oder ein einfarbiges (`blank`); umgangen wird das nicht.
- Kurze SDR-Projekte verwenden; HDR wird abgelehnt. MP4-Export benötigt gerade Abmessungen.
- Kein Proxy-/Transcoding-Workflow, Ripple-Editing, Speed-Ramping oder Plugin-System für Übergänge.
- Audio unterstützt Platzierung, Source-Offset, Lautstärke, Mute und Fades. Signale werden summiert; es gibt keinen automatischen Limiter. Video-Audio wird ausdrücklich aktiviert.
- Teilen innerhalb eines Fades wird abgelehnt. Den betreffenden Fade vor dem Schnitt kürzen oder entfernen.
- Medienindexierung, Vorbereitung und vollständige Audio-Decodierung benötigen Speicher. Lange Aufnahmen vor dem Import kürzen; ungewöhnliche Medien zuerst prüfen.
- Studio rendert jeweils einen Auftrag. Abbrechen während der Vorbereitung kann bis zum aktuellen Tool-/Readiness-Timeout dauern.
- Die lokalen Server sind für Loopback ausgelegt. Nicht als öffentlich erreichbaren Dienst betreiben.

Reproduzierbarkeit bezieht sich auf dieselben Projekt-Frames in einer dokumentierten Umgebung. Browser, Betriebssystem, Fonts und Media-Tools können das Ergebnis zwischen Rechnern verändern.

## Datenschutz und KI-Kennzeichnung

**Was deinen Rechner verlässt.** Superint Video sammelt keine Nutzungsdaten und hat kein Konto. Bild, Studio und Render laufen lokal. Ins Netz gehen nur:

- Für Stimme, Transkription und Musik die Texte, Prompts und Aufnahmen, die dein Agent dafür schreibt, deine eigene Stimme nur, wenn ein API-Schlüssel für Wort-Zeitpunkte eingerichtet ist (sonst bleibt sie auf dem Rechner), und deine Aufnahme, wenn du auf der Startseite „Sprechen“ benutzt, an den Anbieter, den du eingerichtet hast: Google AI Studio, Google Cloud oder OpenRouter, fürs Diktat auch OpenAI (und von OpenRouter an das gewählte Modell). Es gelten deren Bedingungen; bei Google Cloud die deines Cloud-Projekts, mit Projekt-ID in der gewählten Region. Bei der kostenlosen Stufe der Gemini API darf Google Eingaben und Ausgaben zur Verbesserung seiner Produkte verwenden; vertrauliche Inhalte gehören nur in einen bezahlten Zugang.
- Für einen eigenen Stil gehen die Bilder, die du auswählst, und deine Beschreibung an das Modell des Anbieters, dessen Schlüssel du eingerichtet hast (Google AI Studio, Google Cloud, OpenRouter oder OpenAI), verkleinert auf höchstens 1568 Pixel. Bei einem Stil aus einem Film sind es dessen `STYLE.md`, `direction.md`, die Farb- und Schriftwerte des Kits, bis zu 12 Referenzen und Standbilder. Nimm nur Bilder, die du weitergeben darfst.
- `listen --local` bereitet eine WAV-Datei ohne Upload vor. `listen` ohne diesen Schalter schickt den Ton über Earshot an Gemini. Für Dateien, die du dem Coding-Agenten übergibst, gelten die Einstellungen seines Anbieters.
- `doctor --online` und die Einrichtung prüfen deinen API-Schlüssel beim Anbieter und fragen die Modellliste ab.
- „Installieren“ in der Einrichtung startet `winget`, das Chrome oder FFmpeg aus den offiziellen Quellen lädt.

Was dein Coding-Agent (Claude Code, ChatGPT Codex, Google Antigravity, GitHub Copilot) mit deinen Dateien macht, regeln dessen Anbieter. Das gilt auch für Aufnahmen offener Programme (`capture`): Sie sind aus, bis du sie in der Einrichtung erlaubst. Superint Video speichert sie nur auf deinem Rechner, dein Agent sieht sie sich aber an. Die Erlaubnis gilt für Superint Video; was dein Coding-Agent sonst auf deinem Rechner darf, stellst du bei ihm ein. API-Schlüssel bleiben auf deinem Rechner: in der App unter Windows für dein Benutzerkonto verschlüsselt, sonst in einer `.env`, die Git ignoriert.

**KI-Inhalte kennzeichnen.** Stimme und Musik kommen in der Regel aus generativen Modellen, und die Szenen schreibt ein KI-Agent. Jedes exportierte MP4 trägt das in seinen Metadaten (`comment`, `description`). Wenn du einen Film veröffentlichst, kennzeichne ihn auch sichtbar als KI-erzeugt oder KI-gestützt, wie es Plattformen (etwa YouTube bei realistisch wirkenden Inhalten) und in der EU der AI Act verlangen. Eine echte Stimme darfst du nur mit Einwilligung der Person nachbilden; der Skill `superint-audio` beschreibt den Weg über Googles Einwilligungssatz.

## Fehler beheben

| Problem                                    | Nächster Schritt                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Browser oder FFmpeg fehlt                  | `doctor --json` ausführen; Installation, `PATH` oder `SUPERINT_*`-Pfade korrigieren           |
| Fehlender Font, Asset oder Szenenfehler    | `check --json` und Studio-Diagnosen lesen; Referenzen auf lokale Projektdateien berichtigen   |
| Ausgabe existiert bereits                  | Neuen Namen wählen oder bewusst `--overwrite` bzw. **Replace existing output file** verwenden |
| Änderungen kollidieren                     | Recovery herunterladen, danach Projekt neu laden; parallele Schreibvorgänge vermeiden         |
| Szene meldet „needs Chrome 157 or newer“   | Chrome aktualisieren oder mit `SUPERINT_CHROME` auf einen neueren zeigen; die Szene zeichnet HTML in einen Canvas |
| `capture` meldet, Aufnahmen anderer Programme seien ausgeschaltet | In der App unter **Einrichtung** → „Programme aufnehmen“ das Häkchen setzen, dann erneut aufnehmen |
| `capture` meldet, FFmpeg könne keine Fenster aufnehmen | FFmpeg aktualisieren (`winget upgrade --id Gyan.FFmpeg --exact --source winget`), dann erneut aufnehmen |
| Die App meldet „antwortet nicht“           | Die App läuft nicht mehr: Superint Video über das Desktop-Symbol oder das Startmenü öffnen. Startseite und Studio-Fenster verbinden sich danach von selbst |
| Fester Port belegt                         | Studio ohne `--port` starten oder einen freien Port wählen                                    |
| Rust kompiliert vor dem Studio-Build nicht | `.\scripts\build.ps1` verwenden; generierte Studio-Dateien werden in Rust eingebettet         |
