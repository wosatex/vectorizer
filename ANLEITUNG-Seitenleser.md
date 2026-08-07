# Seitenleser — vollständige Anleitung

Ein Lesezeichen, das den Inhalt einer geöffneten Webseite herausliest: Fließtext und Überschriften, ohne Navigation, Footer, Cookie-Banner und Teaserlisten. Gedacht als Zulieferer für Vectorizer.

Keine Installation, keine Berechtigungen, kein Store. Funktioniert in Chrome, Edge, Firefox, Safari und Brave.

---

## Teil 1 — Einrichten (einmalig, zwei Minuten)

### Schritt 1: Lesezeichenleiste einblenden

Ohne sichtbare Leiste gibt es nichts, wohin man ziehen kann.

| Browser | Tastenkürzel |
|---|---|
| Chrome, Edge, Brave (Windows/Linux) | `Strg` + `Umschalt` + `B` |
| Chrome, Edge, Brave (Mac) | `Cmd` + `Umschalt` + `B` |
| Firefox (Windows/Linux) | `Strg` + `Umschalt` + `B` |
| Firefox (Mac) | `Cmd` + `Umschalt` + `B` |
| Safari | Menü *Darstellung → Favoritenleiste einblenden* |

### Schritt 2: Einrichtungsseite öffnen

`bookmarklet.html` deiner Vectorizer-Installation aufrufen — also zum Beispiel:

```
https://deinname.github.io/vectorizer/bookmarklet.html
```

In Vectorizer selbst führt der Link **Seitenleser einrichten** direkt dorthin, unter dem Textfeld.

### Schritt 3: Vectorizer-Adresse eintragen

In das Feld die Adresse deiner Installation eintragen, mit abschließendem Schrägstrich:

```
https://deinname.github.io/vectorizer/
```

Die Adresse wird auf der Einrichtungsseite gespeichert; beim nächsten Aufruf steht sie schon da.

**Optional.** Ohne Adresse funktioniert alles, nur landet der Text dann in der Zwischenablage statt direkt im Programm. Der Knopf „In Vectorizer öffnen" erscheint dann gar nicht erst.

### Schritt 4: Knöpfe in die Leiste ziehen

Es gibt zwei, und beide sind nützlich:

| Knopf | Wirkung |
|---|---|
| **Seite lesen** | füllt *Dein Text* — für die Seite, die du optimierst |
| **Als Wettbewerber** | legt einen Wettbewerbertext an und öffnet die Gruppe *Wettbewerber vergleichen* |

Beide Knöpfe mit gedrückter Maustaste in die Lesezeichenleiste ziehen. Umbenennen geht per Rechtsklick — sinnvoll, wenn die Leiste voll ist: „Lesen" und „Rivale" reichen.

> **Nicht anklicken, sondern ziehen.** Ein Klick auf der Einrichtungsseite tut absichtlich nichts außer einem Hinweis — dort gibt es keinen Inhalt zu lesen.

**Wenn Ziehen nicht funktioniert** (manche Umgebungen unterbinden es): Auf der Einrichtungsseite „Ziehen geht nicht? Code zum Kopieren" aufklappen, den Inhalt kopieren. Dann in der Lesezeichenleiste Rechtsklick → *Seite hinzufügen* bzw. *Lesezeichen hinzufügen*, als Name „Seite lesen" eintragen und den kopierten Code in das Adressfeld einfügen. Wichtig: Der Code beginnt mit `javascript:` — manche Browser entfernen dieses Wort beim Einfügen. Dann tippst du es am Anfang von Hand dazu.

---

## Teil 2 — Benutzen

1. Eine beliebige Seite aufrufen — deine Kundenseite, die eines Wettbewerbers, gern auch hinter Login.
2. Auf **Seite lesen** in der Lesezeichenleiste klicken.
3. Unten rechts erscheint ein Fenster mit dem gelesenen Text.

### Was das Fenster zeigt

Eine Kennzahlenzeile, zum Beispiel:

```
4.820 Zeichen · 23 Absätze · 6 Überschriften
```

Darunter der Text in einem Feld, **das sich bearbeiten lässt**. Was du dort löschst, wird nicht mitgenommen — der praktischste Weg, einzelne Reste zu entfernen, die die Automatik übersehen hat.

Drei Knöpfe:

- **Text kopieren** — legt den aktuellen Feldinhalt in die Zwischenablage und schließt das Fenster.
- **In Vectorizer öffnen** — öffnet deine Installation in einem neuen Tab und übergibt den Text direkt. Nur vorhanden, wenn du eine Adresse eingetragen hast.
- **Schließen** — verwirft alles.

### Prüfen, bevor du weitermachst

Das ist der wichtige Schritt, und deshalb startet nichts von allein.

Überflieg den Text auf drei Dinge:

- Steht am Anfang wirklich der Inhalt und nicht ein Menü?
- Sind Teaser fremder Artikel hineingerutscht?
- Fehlt ein Abschnitt, den du auf der Seite siehst?

Extraktionsfehler sind hinterher unsichtbar: Vectorizer bewertet dann Navigationsschnipsel als Abschnitte, meldet Waisen und vergibt eine zu niedrige Note — und du siehst nicht, warum.

Bei **unter 400 Zeichen** warnt das Fenster von sich aus. Das heißt fast immer eines von beidem: Die Seite lädt ihren Inhalt erst nach einer Nutzerinteraktion, oder die Extraktion hat den Inhaltsbereich nicht gefunden. In beiden Fällen lohnt der Blick, bevor du den Text verwendest.

### In Vectorizer

Nach der Übergabe steht oben eine Bestätigung mit Zeichenzahl und Herkunfts-Adresse. Das Thema wird aus der H1 der Seite vorbelegt, falls du noch keines eingetragen hast — überschreib es ruhig mit deinem eigentlichen Keyword.

Die Analyse startest du selbst mit **Text prüfen**.

---

## Teil 3 — Was der Seitenleser tut

### Er liest, was du siehst

Kein Server-Abruf, sondern das **gerenderte DOM** im Browser. Praktische Folgen:

- Inhalte, die per JavaScript nachgeladen werden, sind enthalten.
- Seiten hinter Login oder Paywall funktionieren.
- Was du siehst, ist was gemessen wird — keine Abweichung zwischen Quelltext und Darstellung.

### Er wirft weg

Entfernt werden `nav`, `header`, `footer`, `aside`, Formulare, Skripte, Dialoge sowie alles, dessen Klasse oder ID auf Cookie-Banner, Breadcrumb, Teilen-Leiste, Newsletter, Empfehlungen, Seitenleiste, Werbung oder Paginierung hindeutet. Zusätzlich fliegen kurze, stark verlinkte Textfetzen heraus — das sind fast immer Menüreste.

### Er findet den Inhaltsbereich

Zuerst über `<main>`, `<article>` oder eine schema.org-Auszeichnung. Fehlt beides, entscheidet die **Textdichte**: Navigation hat viele Verweise und wenig Text, ein Artikel umgekehrt. Verschachtelte Container werden leicht bevorzugt, damit nicht die ganze Seite gewinnt.

Im Test liefern dieselbe Seite in sauberem Markup und in reinem `div`-Gerüst **zeichengleichen** Text.

### Er erhält die Struktur

Zwei Details, die auf den Zerleger in Vectorizer abgestimmt sind:

- **Überschriften bekommen `##` vorangestellt.** Ohne diese Markierung würde „Was kostet eine Wärmepumpe?" als Fließtext gelten, weil die Erkennung Zeilen mit Satzzeichen am Ende ausschließt.
- **Aufeinanderfolgende Listenpunkte bleiben ein Absatz.** Sonst zerfällt eine Merkmalsliste in lauter Ein-Zeilen-Abschnitte, die einzeln bewertet würden.

Wiederholte Textblöcke werden einmalig übernommen — das fängt Teaser, die mehrfach auf einer Seite stehen.

---

## Teil 4 — Wenn es nicht klappt

| Symptom | Ursache und Abhilfe |
|---|---|
| **Nichts passiert beim Klick** | Die Seite hat eine strenge Content-Security-Policy und unterbindet Lesezeichen-Code. Betrifft technische Portale, soziale Netzwerke und Banken, selten redaktionelle Seiten. Kein Workaround — hier bleibt Kopieren von Hand. |
| **„Der Browser hat das Fenster blockiert"** | Der Pop-up-Blocker. In der Adressleiste erscheint ein kleines Symbol; dort Pop-ups für diese Seite erlauben. Alternativ „Text kopieren" nehmen. |
| **Sehr wenig Text, Warnung erscheint** | Inhalt wird erst nach Interaktion geladen (Akkordeon, „Mehr anzeigen", Tabs). Erst aufklappen, dann das Lesezeichen anklicken. |
| **Menü oder Teaser im Text** | Die Seite nutzt untypische Klassennamen. Im Textfeld löschen — das wirkt, weil der Feldinhalt übernommen wird. Wenn es bei einem Kunden systematisch auftritt: sag mir das Muster, dann erweitere ich die Filterliste. |
| **Text erscheint nicht in Vectorizer** | Der Empfang funktioniert nur in dem Fenster, das der Seitenleser selbst geöffnet hat. Ein bereits offener Vectorizer-Tab wird nicht bedient. Also den Knopf im Lesezeichen-Fenster nutzen, nicht vorher manuell öffnen. |
| **Lesezeichen lässt sich nicht ziehen** | Über den Kopierweg anlegen, siehe Schritt 4. |
| **Auf dem Handy unbenutzbar** | Stimmt. In Chrome für Android sind Bookmarklets kaum bedienbar, in Safari auf iOS umständlich. Der Seitenleser ist ein Schreibtisch-Werkzeug. |
| **Inhalt in einem eingebetteten Rahmen fehlt** | Fremde iframes und geschlossenes Shadow-DOM sind nicht lesbar. Betrifft eher Web-Anwendungen als redaktionelle Seiten. |

---

## Teil 5 — Datenschutz und Wartung

**Der Text verlässt deinen Browser nicht.** Er geht in die Zwischenablage oder per direkter Fensterübergabe an deine eigene Vectorizer-Adresse. Kein Server, kein Dienst Dritter, keine Protokollierung. Erst wenn du in Vectorizer auf „Text prüfen" klickst, gehen Inhalte an die Modellanbieter — dann aber genau so, wie es auch beim Einfügen von Hand wäre.

**Die Übergabe ist abgesichert:** Vectorizer nimmt den Text nur von dem Fenster an, das es geöffnet hat, und übernimmt ihn ohne automatischen Start.

**Aktualisieren:** Der Code steckt vollständig im Lesezeichen. Ändert sich die Extraktion, musst du die Einrichtungsseite erneut aufrufen und den Knopf neu hineinziehen — das alte Lesezeichen vorher löschen. Ob eine neue Fassung vorliegt, siehst du an der Fassungskennung in der Fußzeile von Vectorizer.

**Nachlesen:** Der lesbare, kommentierte Quelltext liegt als `extract.src.js` im selben Verzeichnis. Die Einrichtungsseite trägt eine daraus erzeugte, verkleinerte Fassung — sie verhält sich nachweislich identisch.
