# E-Training auf weißer Seite

Eine Lektion im Stil „Lernwerk“: weiße Seite, die Oberfläche der Software als echtes HTML nachgebaut, fast schwarze Schrift und Farbe nur dort, wo sie etwas bedeutet. Der Film folgt einer Sache durch mehrere Schritte, etwa einem Prompt, der wächst, oder einem Dokument, das bearbeitet wird. Ändere nur die Zeilen im Kasten **Eingaben** und schicke den ganzen Block ab.

````text
Nutze die Skills superint-video, superint-audio und superint-explainer und produziere ein E-Training.

## Eingaben
THEMA:       <was man nach dem Film kann>
BOTSCHAFT:   <der eine Satz, den der Film vertritt und den man danach weitererzählt>
SOFTWARE:    <Name der Software oder des Werkzeugs, wie er im Fenster stehen soll>
LÄNGE:       ca. 3 min            # Richtwert: die Stimme bestimmt die Länge, nie kürzen, nur um sie zu treffen
SPRACHE:     de
LEKTIONEN:   <optional: die Schritte in ihrer Reihenfolge ... sonst leitest du sie aus der Recherche ab>
MUSS:        <optional: was unbedingt vorkommen muss>
VERMEIDEN:   <optional: was nicht vorkommen darf>
STOPPS:      keine                # keine | concept, script, frames, contact
ORDNER:      <optional: leer lassen = dein Filmordner aus der Einrichtung>

## Anspruch
Ein Film, den der Hersteller der Software als eigenen Hilfefilm zeigen würde: ruhig, genau, jedes Bild als Folie lesbar. Die Oberfläche steht in Lesegröße im Bild, mit echten Texten, echten Dateinamen und einer echten Antwort. Was der Film über die Software sagt, stammt aus ihrer eigenen Dokumentation. Alles passiert auf einem gesprochenen Wort. Was ich hier sage, kommt nicht wörtlich in den Film, weder als Stimme noch im Bild.

## Arbeitsweise
- Lege das Projekt mit `superint-video new` an (`--preset lernwerk --workflow superint-explainer`) und arbeite den Ablauf ab.
- Lies `STYLE.md` und den Beispielfilm unter `example/`, bevor du baust: eine Szene, eine Arbeitsfläche, eine Kamera, alle Zeiten aus der Stimme.
- Sieh dir die Software an, bevor du sie baust: Öffne sie im Browser (mit dem Chrome DevTools MCP, wenn er eingerichtet ist) oder nimm ihr Fenster mit `superint-video capture window` auf, wenn sie als Programm auf meinem Rechner läuft und ich das in der Einrichtung der App erlaubt habe. Geh jeden Zustand durch, den der Film zeigt, und nimm Texte, Farben und Maße von dort, nicht aus dem Gedächtnis. Frag mich, bevor du dich anmeldest oder etwas abschickst, und schreib in den Bericht, was du nicht gesehen hast.
- Kein Logo und kein Screenshot der Software: Ihr Name steht als Text im Fenster, die Oberfläche ist gebaut.
- Entscheide Gestaltungsdetails selbst. Warte bei den vereinbarten STOPPS oder wenn eine fehlende Angabe das Ergebnis wesentlich verändern würde.
- Vergleiche Ausgangszustand, Eingabe und Ergebnis mit der echten Oberfläche. Nutze Beispieldaten ohne private Inhalte.
````
