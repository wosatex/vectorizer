# Vectorizer

Prüft, ob ein Text in einer Vektordatenbank auffindbar ist. Zerlegt ihn in Abschnitte, bewertet jeden einzeln, misst welche Frage welchen Abschnitt findet, und vergleicht die Themenabdeckung mit Wettbewerbertexten.

Eine einzige HTML-Datei, kein Build, keine Abhängigkeiten, kein Server. Läuft vollständig auf der Gemini-API — ein Schlüssel für Analyse und Embeddings.

---

## Echte Embeddings

Vectorizer misst von Haus aus semantisch: `gemini-embedding-001` ist voreingestellt und nutzt denselben Schlüssel wie die Analyse — es ist also nichts einzurichten. Im Feld **Embeddings** lässt sich das auf OpenAI umstellen oder ganz abschalten; ohne Embeddings vergleicht das Tool nur Wörter und Wortstämme und erkennt keine Synonyme.

**Warum Gemini die Voreinstellung ist:** Erstens ist der Browser-Zugriff bestätigt: Ein Preflight gegen `generativelanguage.googleapis.com` mit `content-type` und `x-goog-api-key` liefert die nötigen CORS-Header. (Der verbreitete CORS-Fehler betrifft nur den neuen SDK-Client, der einen zusätzlichen `Api-Revision`-Header setzt — mit einfachem `fetch` tritt er nicht auf.) Zweitens kennt das Modell **Task-Typen**: `RETRIEVAL_QUERY` für Anfragen, `RETRIEVAL_DOCUMENT` für Abschnitte, `SEMANTIC_SIMILARITY` für Dubletten. Das sind genau die drei Messungen, die dieses Tool braucht — die Architektur mit getrennten Vektorräumen fällt darauf ohne Umbau.

**OpenAI (`text-embedding-3-small`)** funktioniert auch, kennt aber keine Task-Typen: Anfrage und Abschnitt laufen durch dasselbe Modell. Dafür braucht es dann einen zweiten Schlüssel.

Beide werden auf **768 Dimensionen** gekürzt. Laut Googles MTEB-Tabelle kostet das 0,17 Punkte gegenüber 3072 und spart drei Viertel der Datenmenge im Browser. Bei `gemini-embedding-001` müssen gekürzte Vektoren manuell normalisiert werden — das Tool tut das.

Fällt der Anbieter aus, wird auf den Wortabgleich zurückgefallen, mit Hinweis.

### Zwei Messungen statt einer

Die lexikalische Ebene bleibt aktiv, auch wenn Embeddings laufen. Wo beide auseinandergehen, ist das kein Widerspruch, sondern der eigentliche Befund — der neue Block **„Bedeutung trägt, Wortlaut fehlt"** zeigt Anfragen, für die semantisch eine Stelle existiert, deren Begriffe aber nirgends wörtlich stehen. Ein Beispiel aus der Praxis: eine Anfrage mit einem geografischen Zusatz, die auf Position 2,6 steht, obwohl dieser Zusatz auf der Seite nirgends wörtlich vorkommt.

### Die Schwelle kommt jetzt aus der Wirklichkeit

Bislang war der Grenzwert für „kein Anker" geschätzt: 45 % des Medians. Liegen mindestens zwei Search-Console-Anfragen mit Position 1 bis 5 vor, wird er stattdessen **abgeleitet** — der schwächste gemessene Wert einer nachweislich funktionierenden Anfrage bildet die Untergrenze, minus 10 % Sicherheitsabstand. Das Tool weist aus, welche der beiden Herkünfte gilt.

Damit ist die offene Frage aus der Kalibrierung beantwortet, ohne an Zahlen zu drehen: Statt eine Konstante zu raten, wird gemessen, was bei diesem Text nachweislich reicht.

---

## Zerlegung: Token und Überlappung

Zerlegt wird in **geschätzten Token**, nicht in Zeichen — echte Pipelines rechnen in Token, und die Grenzen der Embedding-Modelle sind Token-Grenzen. Die Umrechnung ist eine Schätzung pro Zielsystem (deutscher Text braucht mehr Token als englischer); ein echter Tokenizer wäre ein Megabyte Download.

**Überlappung** nimmt das Ende eines Abschnitts in den nächsten mit, damit ein Gedanke nicht an der Schnittkante zerreißt. Voreinstellung 15 %, wie in den meisten Pipelines. Der Seed wird aus **Sätzen** gebildet, nicht aus ganzen Absätzen — sonst sprengt ein einzelner Absatz das Budget um ein Vielfaches. Ist ein einzelner Satz zu lang, wird er an einer Wortgrenze gekürzt.

Das hat eine Nebenwirkung, die mitgelöst werden musste: Überlappende Abschnitte teilen sich per Definition Text. Ohne Gegenmaßnahme meldet die Dublettenerkennung jedes Nachbarpaar. Jeder Abschnitt behält deshalb einen **Kern** ohne die geerbte Überlappung, und Dubletten werden nur auf den Kernen gemessen. An einer echten Seite gemessen: über den Volltext werden zwei Paare gemeldet, über die Kerne nur eines — das zweite war reines Artefakt der Überlappung.

---

## Markensprache

Manche Wörter fehlen absichtlich. Ein Anbieter, der ausschließlich von „Clubs" spricht und den Begriff „Hotel" bewusst meidet, will ihn auch dann nicht auf der Seite haben, wenn Nutzer danach suchen. Ohne diese Information empfiehlt das Tool, den Begriff aufzunehmen — und arbeitet damit gegen die Marke.

Trag solche Begriffe kommagetrennt in das Feld **Markensprache** ein. Drei Dinge passieren dann:

- Fehlende Begriffe werden getrennt ausgewiesen: „fehlt" gegenüber „bewusst nicht verwendet".
- Die Vorschlagsspalte bekommt das Verbot als Anweisung mit und formuliert mit der eigenen Bezeichnung.
- Jeder Vorschlag wird danach gegen die Liste geprüft. Kommt ein verbotener Begriff trotzdem vor, steht eine Warnung darunter — auf die Selbstbindung des Modells allein wird nicht vertraut.

Komposita werden mitgefangen: `clubhotel` und `hotelanlage` gelten als „Hotel", `clubanlage` bleibt frei.

### Vorschläge, die ein Texter übernehmen kann

Für die Vorschlagsspalte gelten drei Regeln, alle nachgeprüft statt nur erbeten:

- **Fragen ohne Antwort im Text** bekommen bewusst keinen Abschnitt in den Prompt — der „beste" Treffer ist dort bedeutungslos und verführt das Modell dazu, die Lücke zu kommentieren („dieser Abschnitt enthält keine Informationen") statt den fehlenden Satz zu schreiben. Stattdessen wird der Satz angefordert, der neu in den Text soll.
- **Meta-Sätze werden erkannt und repariert.** Jeder Vorschlag läuft durch eine Prüfung auf Formulierungen über den Text statt für ihn. Schlägt sie an, wird einmal mit dem großen Modell neu formuliert; scheitert auch das, steht dort ehrlich „Kein brauchbarer Vorschlag" statt unbrauchbarer Fülltext mit Kopierknopf.
- **Direkte Treffer ohne Schwäche bekommen keinen Vorschlag** — eine Paraphrase der bereits guten Stelle lädt nur zu sinnlosen Umformulierungen ein. Dort steht „Die Stelle trägt — kein Änderungsbedarf".

Ein Nebenbefund aus der Praxis: Eine solche Seite kann für eine Anfrage mit dem gesperrten Begriff trotzdem auf Position 4 stehen, obwohl das Wort nirgends vorkommt — Google schlägt die Brücke selbst. Der Verzicht kostet dort also nichts. Wenn du den Begriff dennoch bedienen willst, gehört er in eine Frage, die den Unterschied erklärt, nicht in die Selbstbeschreibung.

---

## Unterscheiden sich Gemini, ChatGPT und Claude beim Chunking?

Beim Chunking selbst: nein. Das Zerlegen erledigt deine Pipeline, nicht das Sprachmodell. Unterschiedlich ist das **Embedding-Modell**, das die Abschnitte in Vektoren übersetzt — und dessen Grenzen wirken direkt auf die Chunk-Größe zurück.

Stand August 2026, aus den Herstellerdokumentationen:

| | Modell | Max. Token je Abschnitt | Vektorlänge | Frage vs. Absatz |
|---|---|---|---|---|
| **Google** | `gemini-embedding-001` | **2.048** | 3072, kürzbar auf 1536/768 | getrennt über `task_type` |
| **OpenAI** | `text-embedding-3-small/-large` | 8.191 | 1536 / 3072, kürzbar | kein getrennter Modus |
| **Anthropic** | *kein eigenes Modell*, empfiehlt Voyage | — | — | — |
| **Voyage** | `voyage-4` | 32.000 | 1024, 256–2048 wählbar | getrennt über `input_type` |
| **Voyage kontextualisiert** | `voyage-context-4` | 120.000 | 1024, kürzbar | getrennt über `input_type` |

Die vier Punkte, die praktisch zählen:

**Googles 2.048-Token-Grenze ist die engste — und sie schneidet still ab.** `autoTruncate` steht standardmäßig auf `true`: Ein zu langer Abschnitt wird ohne Fehlermeldung gekürzt. Bei OpenAI liegt die Grenze viermal höher, bei Voyage sechzehnmal. Wer für Google baut, muss feiner zerlegen — und merkt sonst nichts davon.

**Kontextualisierte Chunk-Embeddings ändern die Spielregeln.** `voyage-context-4` sieht beim Kodieren das ganze Dokument und legt den Zusammenhang in jeden Abschnittsvektor. Damit verliert die wichtigste Regel klassischer RAG-Pipelines — jeder Absatz muss allein verständlich sein — einen Großteil ihres Gewichts. Vectorizer bildet das ab: In diesem Modus zählt „Steht für sich" nur noch 15 % statt 45 %.

**Asymmetrie.** Google und Voyage kodieren Fragen und Dokumente in getrennten Modi, OpenAI nicht. Ohne Trennung hilft es messbar, wenn ein Absatz die Frage sprachlich bereits aufgreift — eine Zwischenüberschrift als Frage zu formulieren, ist bei OpenAI also wirksamer als bei Google.

**Vektorräume sind nicht kompatibel.** Ein Wechsel des Embedding-Modells bedeutet immer, den gesamten Bestand neu einzulesen. Das gilt selbst innerhalb eines Anbieters: Google weist ausdrücklich darauf hin, dass `gemini-embedding-001` und `gemini-embedding-2` unterschiedliche Räume aufspannen.

### Und was ist mit ChatGPT-Suche, Gemini in Google und Claude mit Websuche?

Das ist ein anderer Mechanismus und wird oft damit verwechselt. Diese Assistenten bauen aus deiner Seite keine dauerhafte Vektordatenbank — sie rufen Seiten ab und lesen sie. Für Auffindbarkeit dort zählt eher, ob eine Passage eine Frage klar und belegbar beantwortet, als die genaue Chunk-Länge. Die Bewertungen von Vectorizer (steht für sich, sagt etwas aus, nennt Namen) helfen in beiden Welten; die Token-Grenzen betreffen nur den Fall, dass du selbst eine Vektordatenbank befüllst.

---

## Bedienung

Zwei Angaben genügen: Thema und Text. Alles Optionale — Suchanfragen, Wettbewerber, Messung, Zerlegung, Markensprache — liegt in aufklappbaren Gruppen darunter. Jeder Gruppenkopf zeigt seinen Zustand an („6 Anfragen geladen", „2 Texte", „Embeddings · 3× messen"), sodass auf einen Blick sichtbar ist, was in den Lauf eingeht.

**Beispiel laden** füllt Thema, Text und Suchanfragen mit einem Demodatensatz — zum Ausprobieren, bevor eigener Text da ist.

**Eingaben überleben das Neuladen.** Text, Thema, Einstellungen und Suchanfragen werden im Tab gesichert und wiederhergestellt. Die beiden Schlüssel ausdrücklich nicht — die bleiben flüchtig. Mit dem Schließen des Tabs ist der Entwurf weg.

Während der Prüfung zeigt ein Fortschrittsbalken, wo der Lauf steht. Die Ergebnisse beginnen mit einer Sprungnavigation zu allen Blöcken, der Überblick steht an erster Stelle; am Ende führt „Zu den Eingaben" zurück nach oben. In der Fußzeile steht die Fassung, damit sich nach einem Update in einer Sekunde prüfen lässt, welcher Stand läuft.

---

## Wie belastbar sind die Zahlen?

Die Bewertungen kommen von einem Sprachmodell und schwanken zwischen Durchläufen. Solange diese Schwankung ungemessen ist, weiß niemand, ob eine Veränderung im Verlauf etwas bedeutet.

Der Schalter **„Genauer messen"** bewertet jeden Abschnitt dreimal und nimmt den Median. Daraus leitet das Tool zwei Dinge ab:

**Die Unsicherheit der Gesamtnote.** Die Gesamtnote ist ein Mittelwert über alle Abschnitte — sind die Abweichungen der Einzelbewertungen unabhängig voneinander, mitteln sie sich weitgehend heraus, und die Gesamtnote ist deutlich präziser als jede Einzelbewertung. Das Tool weist beides aus: die Unsicherheit unter dieser Annahme und die Obergrenze, falls die Abweichungen gleichgerichtet wären. Ob die Annahme stimmt, klärt ein zweiter Lauf desselben unveränderten Textes — weichen die Gesamtnoten um weniger als die ausgewiesene Schwelle ab, passt sie. Der Verlauf merkt sich die Schwelle und warnt beim nächsten Lauf, wenn eine Veränderung darunter liegt: Das kann Rauschen sein.

**Uneindeutig bewertete Abschnitte.** Geht die Bewertung eines Abschnitts über die drei Durchläufe um einen Punkt oder mehr auseinander, ist das kein Messfehler, sondern ein Befund: Die Stelle selbst ist uneindeutig, meist auf der Kippe zwischen Aussage und Floskel — auch zwei Menschen würden dort verschieden urteilen. Das Tool listet diese Abschnitte namentlich. Das ist eine Redaktionsaufgabe, die sonst niemand findet.

Kostet dreimal so viel für die Abschnittsbewertung, aber die läuft auf dem kleinen Modell. Für einen einmaligen Check überflüssig, für alles, was in den Verlauf soll, unverzichtbar.

## Warum eine Frage keine Antwort findet

„Kein Anker" hat vier verschiedene Ursachen, und die Maßnahme ist jeweils eine andere. Das Tool unterscheidet sie anhand der Wertverteilung über alle Abschnitte:

| Befund | Erkennungsmerkmal | Maßnahme |
|---|---|---|
| **Thema kommt nicht vor** | kein Abschnitt reagiert, Anfragebegriffe fehlen im Text | Neuen Absatz schreiben |
| **Thema ist verstreut** | alle Abschnitte reagieren ähnlich schwach, keiner ragt heraus | Zusammenziehen, sodass eine Stelle die Frage vollständig beantwortet |
| **Ein Absatz behandelt es, ist aber zu schwach** | ein Abschnitt ragt heraus, hat aber Note unter 5 | Dort konkret werden: Zahlen, Namen, Bedingungen |
| **Knapp unter der Schwelle** | ein Abschnitt ragt heraus und ist solide | Meist genügt es, die Frage wörtlich aufzugreifen |

## Nicht jede Anfrage wiegt gleich

Die Noten zählen jeden Abschnitt gleich. Das verzerrt die Prioritäten: Zwei unbeantwortete Nischenfragen sind kein Drama, eine unbeantwortete Hauptanfrage schon.

Liegen Search-Console-Daten vor, weist der Überblick deshalb zusätzlich die **abgedeckte Nachfrage** aus — den Anteil der Impressionen, die auf Anfragen mit Antwort entfallen — und nennt den größten offenen Posten. Die Liste der unbeantworteten Fragen ist nach Impressionen sortiert, ebenso die Chancen.

---

## Welcher Schlüssel wird gebraucht?

**Ein einziger: ein Gemini-API-Schlüssel.** Er trägt beides — die Analyse und die Ähnlichkeitsmessung.

| Feld | Anbieter | Wofür | Pflicht? |
|---|---|---|---|
| **Gemini-Schlüssel** | aistudio.google.com, beginnt mit `AIzaSy…` | Abschnitte bewerten, Fragen ableiten, Zitatstellen finden, Vorschläge formulieren — und die Embeddings | **ja** |
| **Embeddings** | nur bei Umstellung auf OpenAI (`sk-…`) | Ersetzt die Gemini-Embeddings durch `text-embedding-3-small` | nein |

Das zweite Feld erscheint nur, wenn du im Messungs-Block als Embedding-Anbieter OpenAI wählst. In der Voreinstellung nutzt Gemini denselben Hauptschlüssel — deshalb misst das Tool **von Haus aus semantisch**, nicht nur über Wortabgleich.

**Der Schlüssel bleibt nur im geöffneten Tab.** Er wird nicht gespeichert, nicht in den Verlauf geschrieben und nicht an Dritte weitergegeben. Nach dem Neuladen ist er weg und muss erneut eingegeben werden. Das ist bewusst so: Was in `localStorage` liegt, liest jedes eingeschleuste Skript mit.

### Welche Modelle laufen

Zwei Modelle, nach Aufgabe getrennt:

| Rolle | Modell | Preis je Mio. Token (ein / aus) | Wofür |
|---|---|---|---|
| schnell | `gemini-3.5-flash-lite` | 0,30 / 2,50 $ | Abschnittsbewertung — folgt einem festen Schema |
| stark | `gemini-3.6-flash` | 1,50 / 7,50 $ | Fragen, Zitatstellen, Vorschläge, Wettbewerbsauswertung |

Fehlt das schnelle Modell (HTTP 404), schaltet das Tool einmalig auf das starke um und macht weiter. Bei einem 400er wird **nicht** umgeschaltet — dort liegt der Fehler im Anfragekörper, und ein zweiter Versuch verdoppelte nur die Kosten.

**Eine Falle beim Modellwechsel:** Die 3er-Reihe kennt nur `thinkingLevel`, die 2.5er-Reihe nur `thinkingBudget`. Beides zusammen oder das jeweils falsche Feld ergibt `400 — Request contains an invalid argument`. Das Tool setzt den Parameter automatisch passend zur Modellgeneration; wer die IDs in `MODELLE` ändert, muss darauf achten. Vollständig abschalten lässt sich das Denken bei Gemini 3 Flash nicht mehr — `low` ist das Minimum und für diese schematischen Aufgaben ausreichend.

Die 2.5er-Modelle werden am 16. Oktober 2026 abgeschaltet. Wer noch welche einträgt, hat ein Ablaufdatum.

### Was ein Durchlauf kostet

Vier Maßnahmen halten die Kosten niedrig:

- **Zwei Modelle statt einem.** Die Abschnittsbewertung ist mechanisch und läuft auf dem kleinen Modell zu einem Fünftel des Ausgabepreises. Formuliert wird mit dem großen.
- **Zitatstellen nach Abschnitt gebündelt** und auf die zehn aussagekräftigsten Anfragen begrenzt — echte Suchanfragen mit Potenzial und unbeantwortete Fragen zuerst.
- **Fragen aus den Kernaussagen** statt aus 7.000 Zeichen Volltext. Die Zusammenfassungen liegen zu dem Zeitpunkt bereits vor.
- **Denkstufe `low`** statt der Voreinstellung. Denk-Tokens werden als Ausgabe abgerechnet, und Ausgabe kostet das Fünffache von Eingabe.

Belastbare Zahlen liefert nur dein eigener Betrieb: **Nach jedem Durchlauf zeigt das Tool den tatsächlichen Verbrauch** — Aufrufe, Tokens, Betrag in Dollar und Euro, aufgeschlüsselt nach Modell, aus den Verbrauchsangaben der API. Der Verlauf hält die Kosten je Lauf fest, sodass sich die Entwicklung über mehrere Läufe ablesen lässt.

Als grobe Orientierung: Die Zahl der Aufrufe liegt bei etwa der Abschnittszahl plus drei bis sechs übergreifenden. Mit der Dreifachmessung verdreifacht sich der Anteil der Abschnittsbewertung.

Setz im Google-Konto ein Monatslimit.

---

## Seitenleser (Bookmarklet)

Texte von Hand zu kopieren ist der lästigste Teil des Ablaufs — besonders bei Wettbewerbern. `bookmarklet.html` erzeugt dafür ein Lesezeichen: ein Klick auf einer beliebigen Seite, und der Inhalt liegt bereit.

**Warum kein Server-Abruf:** Ein Browser darf fremde Seiten nicht laden (CORS), und ein serverseitiger Abruf sieht nur den ausgelieferten Quelltext. Das Bookmarklet läuft im Kontext der besuchten Seite und liest das **gerenderte DOM** — was per JavaScript nachgeladen wird, ist enthalten, und Seiten hinter Login funktionieren.

**Was die Extraktion leistet:** Sie entfernt Navigation, Header, Footer, Formulare und Elemente, deren Klassen auf Cookie-Banner, Teaser oder Newsletter deuten. Den Inhaltsbereich findet sie über `<main>`, `<article>` oder schema.org; fehlt beides, über eine Textdichte-Heuristik — Navigation hat viele Verweise und wenig Text, Inhalt umgekehrt. Im Test liefern eine sauber ausgezeichnete Seite und dieselbe Seite in reinem `div`-Markup **identischen** Text.

Zwei Details sind auf den Zerleger abgestimmt: Überschriften bekommen ein `##` vorangestellt, damit auch Fragen als Überschrift erkannt werden statt als Fließtext, und aufeinanderfolgende Listenpunkte bleiben ein Absatz, damit eine Merkmalsliste nicht in lauter Ein-Zeilen-Abschnitte zerfällt.

**Bestätigung vor der Analyse:** Der gelesene Text erscheint in einem Fenster mit Zeichen-, Absatz- und Überschriftenzahl. Bei sehr wenig Text warnt es ausdrücklich. Nichts startet automatisch — Extraktionsfehler sind sonst unsichtbar und verfälschen alles Folgende.

Zwei Varianten: **Seite lesen** füllt den eigenen Text, **Als Wettbewerber** legt einen Wettbewerbertext an. Ohne eingetragene Vectorizer-Adresse geht der Text in die Zwischenablage. Nichts wird an Dritte gesendet.

**Grenzen:** Seiten mit strenger Content-Security-Policy blockieren Lesezeichen-Code — betrifft technische Portale und Banken, selten redaktionelle Seiten. Geschlossenes Shadow-DOM und fremde iframes bleiben unlesbar. Auf dem Handy unbequem. Der lesbare Quelltext liegt als `extract.src.js` bei; die Installationsseite minifiziert ihn nicht selbst, sondern trägt eine vorbereitete Fassung.

---

## Als PWA veröffentlichen

Das Repository enthält alles Nötige:

```
index.html                 die App
bookmarklet.html           Seitenleser einrichten
ANLEITUNG-Seitenleser.md   vollständige Anleitung dazu
extract.src.js             lesbare Quelle des Seitenlesers
manifest.webmanifest       Name, Farben, Icons
sw.js                      Service Worker
icon-192.png               Startbildschirm
icon-512.png               Startbildschirm, groß
icon-maskable-512.png      für Systeme, die Icons beschneiden
favicon.png                Browsertab
README.md
```

**Veröffentlichen:**

1. Alle Dateien in ein neues Repository laden — flach im Wurzelverzeichnis, nicht in einem Unterordner.
2. **Settings → Pages → Source: Deploy from a branch**, Branch `main`, Ordner `/ (root)`.
3. Nach ein bis zwei Minuten liegt die App unter `https://DEIN-NAME.github.io/REPO-NAME/`.
4. Im Browser aufrufen. Chrome und Edge bieten „Installieren" in der Adressleiste an, auf iOS geht es über Teilen → „Zum Home-Bildschirm".

Alle Pfade sind relativ, die App funktioniert deshalb in jedem Unterverzeichnis. HTTPS liefert GitHub Pages mit — ohne HTTPS registriert sich kein Service Worker.

### Was offline geht und was nicht

Nur die Hülle. Der Service Worker cacht ausschließlich die App-Dateien und rührt **keine** Anfrage an einen Modellanbieter an: `POST` wird durchgelassen, fremde Herkünfte werden durchgelassen, Google und OpenAI sind zusätzlich ausdrücklich ausgenommen. Eine zwischengespeicherte Modellantwort wäre schlimmer als gar keine.

Offline nutzbar: die App öffnen, Text vorbereiten, gespeicherte Läufe ansehen. Jede Analyse braucht Netz.

### Verlauf

Der eigentliche Grund für die PWA. Nach jedem Lauf wird ein Eintrag abgelegt, und beim nächsten Lauf zum selben Thema erscheint im Überblick die Veränderung: „+1,3 Punkte besser als der Lauf vom 12. Juli". Damit lässt sich eine Überarbeitung messen, statt sie zu behaupten.

**Gespeichert werden nur Kennzahlen** — Datum, Thema, Noten, Anzahl Abschnitte, offene Anfragen, Messart. Nie die Texte selbst. Das hält den Speicher klein und die Inhalte deiner Kunden aus dem Browserspeicher heraus. Im Test bestätigt: kein Textfragment landet im Speicher.

Vergleichbar sind Läufe nur bei gleicher Zerlegung und gleicher Messart — Wortabgleich und Embeddings ergeben verschiedene Skalen. Die Messart steht deshalb an jedem Eintrag.

**Safari auf iOS löscht Browserspeicher nach etwa sieben Tagen ohne Nutzung.** Für Vergleiche über Monate den Knopf „Verlauf sichern" nutzen, der eine JSON-Datei herunterlädt.

Läuft die Datei in einem eingebetteten Rahmen statt unter einer eigenen Adresse, gibt es keinen dauerhaften Speicher und keinen Service Worker. Die Analyse läuft dort vollständig, der Verlauf entfällt — die App sagt das an der Stelle, an der er stünde.

---

## Zwei Betriebsarten

**1. Auf einer eigenen Adresse (GitHub Pages, Netlify, lokal).** Der Normalfall. Das Schlüsselfeld erscheint automatisch, sobald die App nicht in einem eingebetteten Rahmen läuft. Jeder Besucher nutzt seinen eigenen Gemini-Schlüssel.

**2. Mit eigenem Proxy.** Nur, wenn du bewusst willst, dass alles über dein Budget läuft. Siehe unten.

---

## Kostet mich das Geld, wenn andere das Tool benutzen?

**Nein — in der Standardkonfiguration nicht.** Das ist bewusst so gebaut.

Auf GitHub Pages gibt es keinen Server, der etwas geheim halten könnte. Alles, was ausgeliefert wird, kann jeder Besucher im Quelltext lesen. Deshalb enthält der Code **keinen** Schlüssel: Jeder Besucher trägt seinen eigenen Schlüssel in das Feld links ein, der Browser schickt ihn direkt an Google, und Google rechnet gegen **dessen** Konto ab. Dein Konto ist nicht beteiligt.

Der Schlüssel wird nirgends gespeichert — weder auf einem Server noch im Browser-Speicher. Er lebt nur in dem geöffneten Tab und ist nach dem Neuladen weg.

### Was du auf keinen Fall tun darfst

```js
var API_KEY = "AIzaSy...";   // NIEMALS
```

Ein Schlüssel im Frontend-Code ist öffentlich, sobald die Seite online ist. Zwei Rechtsklicks genügen. Bots scannen GitHub-Repositories systematisch nach genau diesem Muster, oft innerhalb von Minuten nach dem Push. Das gilt auch für private Repos, deren Pages-Seite öffentlich ist, und für `.env`-Dateien, die versehentlich mitcommittet werden.

Bei Google-Schlüsseln wiegt das schwerer als bei anderen Anbietern: Ein Schlüssel gilt oft für mehrere Dienste desselben Projekts, nicht nur für Gemini. Ein Leck betrifft dann mehr als dieses Tool.

Falls es doch passiert: Schlüssel sofort in der Google Cloud Console widerrufen. Aus der Git-Historie zu löschen reicht nicht, weil Forks und Caches bestehen bleiben.

### Wenn du bewusst willst, dass alle über dein Budget laufen

Das geht nur mit einem eigenen kleinen Server, der den Schlüssel hält. Dann gilt aber: **Ja, dann zahlst du für jeden Besucher** — und ohne Schutz auch für jeden, der deine Proxy-URL findet und automatisiert anfragt.

Minimalversion als Cloudflare Worker (kostenloses Kontingent reicht für den Anfang):

```js
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const erlaubt = "https://DEIN-NAME.github.io";

    const cors = {
      "Access-Control-Allow-Origin": erlaubt,
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (origin !== erlaubt) return new Response("Nicht erlaubt", { status: 403 });

    const koerper = await request.text();
    const modell = new URL(request.url).searchParams.get("modell") || "gemini-3.6-flash";

    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + modell + ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY   // als Secret hinterlegt, nicht im Code
        },
        body: koerper
      }
    );

    return new Response(res.body, { status: res.status, headers: { ...cors, "Content-Type": "application/json" } });
  }
};
```

Dann in `index.html` oben `PROXY_URL` auf die Worker-URL setzen und das Schlüsselfeld ausblenden.

Wichtig: Die Origin-Prüfung ist eine Bequemlichkeitsbremse, keine Sicherung — ein Header lässt sich fälschen. Wer das ernsthaft öffentlich betreibt, braucht zusätzlich ein Rate-Limit pro IP, ein Ausgabenlimit im Google-Konto und idealerweise einen Login. Setz in jedem Fall ein hartes Monatslimit auf das verwendete Projekt.

---

## Auf GitHub Pages veröffentlichen

1. Neues Repository anlegen, `index.html` und diese `README.md` hochladen.
2. **Settings → Pages → Source: Deploy from a branch**, Branch `main`, Ordner `/ (root)`.
3. Nach ein bis zwei Minuten liegt die Seite unter `https://DEIN-NAME.github.io/REPO-NAME/`.

Es funktioniert genauso von jedem anderen Static-Host (Netlify, Vercel, Cloudflare Pages) oder lokal per Doppelklick auf die Datei.

Der Aufruf geht mit dem Header `x-goog-api-key` direkt aus dem Browser an `generativelanguage.googleapis.com`. Die nötigen CORS-Header liefert Google für diesen Endpunkt mit — anders als beim OpenAI-kompatiblen Endpunkt, der aus dem Browser scheitert.

---

## API-Schlüssel bekommen

Unter aistudio.google.com anmelden, unter *Get API key* einen Schlüssel erstellen und ein Abrechnungskonto verknüpfen. Der Schlüssel beginnt mit `AIzaSy`. Das Tool macht pro Abschnitt eine kleine Anfrage plus drei bis sechs übergreifende; was ein Lauf real kostet, weist es danach selbst aus.

Google stellt seit Mitte 2026 von Standard- auf Auth-Keys um: Neue Schlüssel aus AI Studio sind an ein Dienstkonto gebunden, unbeschränkte Standard-Schlüssel werden bereits abgelehnt und Standard-Schlüssel insgesamt ab September 2026. Prüfe beim Anlegen, welchen Typ du bekommst.

---

## Was das Tool ausgibt

**Überblick** — vier Noten von 0 bis 10. *Auffindbarkeit* fasst zusammen; *Steht für sich* fragt, ob ein Absatz allein verständlich ist; *Sagt etwas aus* misst Fakten gegen Floskeln; *Nennt Namen* prüft, ob Zahlen und Begriffe wirklich dastehen.

**Abschnitt für Abschnitt** — jeder Absatz mit Note und konkreten Umformulierungsvorschlägen. Zeile anklicken.

**Welche Frage findet welchen Abschnitt** — die Matrix. Zeilen sind Fragen, Spalten deine Absätze, kräftiges Blau heißt gute Passung. Daraus folgen drei Befunde: Fragen ohne Antwort, Absätze die sich gegenseitig verdrängen, Absätze die keine Frage erreicht.

**Was eine KI zitieren würde** — eine Tabelle mit drei Spalten: die Frage, die wörtliche Stelle aus deinem Text, die als Antwort ausgegeben würde, und ein fertig formulierter Vorschlag zum Übernehmen. Jedes Zitat wird gegen den Originaltext geprüft; weicht es ab, steht es dabei. Vorschläge enthalten [Platzhalter] statt erfundener Zahlen.

**Wer beantwortet welche Anfrage besser** — dieselben Anfragen gegen jeden Text einzeln gemessen, Anfrage für Anfrage. Zwei Entscheidungen machen das erst belastbar: Alle Texte liegen in **einem gemeinsamen Vektorraum** (getrennte Korpora haben unterschiedliche IDF, ihre Werte wären nicht vergleichbar), und alle laufen **ohne Doc2Query-Anreicherung** — der eigene Text wäre sonst angereichert, die fremden nicht, und der Vergleich ginge zu unseren Gunsten aus. Symmetrisch schlecht ist fair.

Für die schwersten Lücken fasst das Tool in eigenen Worten zusammen, was der Wettbewerber dort abdeckt, und nennt eine Maßnahme. Fremde Formulierungen werden nicht übernommen.

Achte auf ähnliche Textlängen: Wer dreimal so viel Text hat, hat dreimal so viele Gelegenheiten für einen Treffer. Das Tool warnt, wenn die Abschnittszahlen um Faktor zwei auseinanderliegen.

**Was Leute fragen** — typische Fragen zum Thema mit Status beantwortet / angerissen / offen.

**Was Wettbewerber haben und du nicht** — Themenvergleich, plus die Themen, die nur du hast.

---

## Wie es intern arbeitet

Die Bewertung übernimmt das schnelle Gemini-Modell, ein Aufruf pro Abschnitt (bei Dreifachmessung drei). Die Ähnlichkeitsmessung läuft in der Voreinstellung über **echte Embeddings** von `gemini-embedding-001` — derselbe Schlüssel, ein gebündelter Aufruf für alle Abschnitte, 768 Dimensionen.

Genutzt werden dabei die Task-Typen des Modells: `RETRIEVAL_QUERY` für Anfragen, `RETRIEVAL_DOCUMENT` für Abschnitte, `SEMANTIC_SIMILARITY` für Dubletten. Anfrage und Dokument werden also unterschiedlich kodiert — genau die Asymmetrie, die eine Vektorsuche ausmacht.

Wird als Anbieter „keine" gewählt, fällt das Tool auf ein rein lexikalisches Verfahren zurück: TF-IDF-Vektoren mit Kosinus-Ähnlichkeit über einen leichten deutschen Stemmer, komplett im Browser. Das erkennt keine Synonyme. Um diese Lücke zu überbrücken, ergänzt das Modell dann zu jedem Abschnitt die Begriffe, unter denen jemand ihn suchen würde, und expandiert die Testfragen genauso (Doc2Query). Mit echten Embeddings entfällt dieser Zusatzaufwand — die Felder werden gar nicht erst angefordert.

Die lexikalische Ebene läuft aber **immer mit**, auch bei echten Embeddings. Sie liefert das Signal „Begriff fehlt wörtlich", das dichte Vektoren nicht zeigen können. Wo beide Messungen auseinandergehen, ist das der eigentliche Befund.

Zwei getrennte Vektorräume, mit Absicht: Fragen-Matching läuft mit IDF-Gewichtung, die Dublettenerkennung ohne. IDF gewichtet gerade die geteilten Begriffe ab und macht damit echte Paraphrasen unsichtbar — im Test kamen zwei klare Paraphrasen mit IDF auf 15 %, ohne auf 44 %.

Schwellen sind relativ, nicht absolut, weil Kosinuswerte zwischen Texten nicht vergleichbar sind. Liegen mindestens zwei Search-Console-Anfragen mit Position 1 bis 5 vor, wird die Schwelle aus ihnen abgeleitet; sonst über den Median geschätzt. Bei dichten Vektoren liegen alle Werte hoch und dicht beieinander — Dubletten werden dort als statistische Ausreißer gemeldet statt über einen festen Grenzwert.

**Grenzen:** maximal 30 Abschnitte pro Durchlauf. Wettbewerbertexte müssen eingefügt werden, weil der Browser fremde Seiten nicht laden darf. Bei sehr kurzen Texten oder wenigen Fragen sind die relativen Schwellen instabil.
