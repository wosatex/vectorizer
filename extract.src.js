/* Vectorizer — Seiteninhalt lesen
   Quelle des Bookmarklets. Laeuft im Kontext der besuchten Seite und liest das
   GERENDERTE DOM, nicht den ausgelieferten Quelltext: Was per JavaScript
   nachgeladen wird, ist damit enthalten, und Seiten hinter Login funktionieren.

   Wichtig fuer dieses Werkzeug: Die Absatzstruktur muss erhalten bleiben.
   Der Zerleger in Vectorizer schneidet an doppelten Zeilenumbruechen und
   erkennt Überschriften an "## ". Flacher Text wuerde die Zerlegung dem
   Zufall ueberlassen — und damit alles, was darauf aufbaut. */
(function () {
  "use strict";
  var ZIEL = "__ZIEL__";

  /* ---------- 1. Stoerendes entfernen ---------- */
  var WEG = "nav,header,footer,aside,script,style,noscript,iframe,form,dialog,template,svg,button,select,option,textarea,label,[aria-hidden='true'],[hidden],[role='navigation'],[role='banner'],[role='contentinfo'],[role='search'],[role='dialog'],[role='alertdialog'],[role='menu'],[role='menubar'],[role='tablist']";

  // Klassen- und ID-Muster, die praktisch nie Inhalt tragen.
  var MUELL = /(^|[\s_-])(cookie|consent|gdpr|privacy-?banner|breadcrumb|share|social|newsletter|subscribe|related|recommend|empfehlung|sidebar|widget|popup|modal|overlay|advert|werbung|anzeige|skip-?link|offcanvas|megamenu|hamburger|to-?top|pagination|paginierung|tag-?cloud|author-?box|comment)([\s_-]|$)/i;

  function istMuell(el) {
    var s = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || "";
    return MUELL.test(" " + String(s).replace(/[^\w\s-]/g, " ") + " ") || MUELL.test(" " + (el.id || "") + " ");
  }

  function txt(el) {
    return (el.textContent || "").replace(/\s+/g, " ").trim();
  }

  // Navigation hat viele Verweise und wenig Text, Inhalt umgekehrt.
  function linkDichte(el) {
    var ges = txt(el).length;
    if (!ges) return 1;
    var l = 0, a = el.querySelectorAll("a");
    for (var i = 0; i < a.length; i++) l += txt(a[i]).length;
    return l / ges;
  }

  /* ---------- 2. Den Inhaltsbereich finden ---------- */
  function waehleContainer(doc) {
    var direkt = doc.querySelector("main, [role='main'], article, [itemprop='articleBody'], .entry-content, .post-content, .article-body");
    if (direkt && txt(direkt).length > 300) return direkt;

    // Kein Signal im Markup: nach Textdichte bewerten.
    var beste = null, bestWert = 0;
    var kand = doc.querySelectorAll("div,section,td");
    for (var i = 0; i < kand.length; i++) {
      var el = kand[i];
      if (istMuell(el)) continue;
      var t = txt(el).length;
      if (t < 400) continue;
      // Tiefer verschachtelte Container bevorzugen, damit nicht body gewinnt.
      var tiefe = 0, p = el;
      while (p && p !== doc.body) { tiefe++; p = p.parentElement; }
      var wert = t * (1 - linkDichte(el)) * (1 + Math.min(tiefe, 8) * 0.06);
      if (wert > bestWert) { bestWert = wert; beste = el; }
    }
    return beste || doc.body;
  }

  /* ---------- 3. Bloecke einsammeln ---------- */
  var BLOCK = "h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,dt,dd,pre";

  function sammle(container) {
    var roh = container.querySelectorAll(BLOCK);
    var teile = [];
    for (var i = 0; i < roh.length; i++) {
      var el = roh[i];
      // Nur die innersten Bloecke, sonst steht alles doppelt da.
      if (el.querySelector(BLOCK)) continue;

      var vorfahr = el, raus = false;
      while (vorfahr && vorfahr !== container) {
        if (istMuell(vorfahr)) { raus = true; break; }
        vorfahr = vorfahr.parentElement;
      }
      if (raus) continue;

      var t = txt(el);
      if (t.length < 2) continue;

      var tag = el.tagName.toLowerCase();
      var ueberschrift = /^h[1-6]$/.test(tag);

      // Kurze, verlinkte Fetzen sind Menue- oder Teaserreste.
      if (!ueberschrift && t.length < 120 && linkDichte(el) > 0.6) continue;

      teile.push({ tag: tag, ueberschrift: ueberschrift, liste: tag === "li", text: t });
    }
    return teile;
  }

  /* ---------- 4. Zu Absätzen zusammensetzen ---------- */
  function baue(teile) {
    var aus = [], puffer = [], gesehen = {};

    function spuele() {
      if (!puffer.length) return;
      // Aufeinanderfolgende Listenpunkte bleiben EIN Absatz, sonst zerfaellt
      // eine Merkmalsliste in lauter Ein-Zeilen-Abschnitte.
      aus.push(puffer.map(function (x) { return "- " + x; }).join("\n"));
      puffer = [];
    }

    for (var i = 0; i < teile.length; i++) {
      var t = teile[i];
      var schluessel = t.text.slice(0, 90).toLowerCase();
      if (gesehen[schluessel]) continue;          // Wiederholungen (Teaser, Sprungmarken)
      gesehen[schluessel] = 1;

      if (t.liste) { puffer.push(t.text); continue; }
      spuele();
      // "## " macht die Überschriftenerkennung im Zerleger eindeutig — auch
      // bei Fragen als Ueberschrift, die sonst als Fliesstext gelten wuerden.
      aus.push(t.ueberschrift ? "## " + t.text : t.text);
    }
    spuele();
    return aus.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  /* ---------- 5. Kopfdaten ---------- */
  function kopf(doc) {
    var g = function (sel, attr) {
      var e = doc.querySelector(sel);
      return e ? (attr ? e.getAttribute(attr) || "" : txt(e)) : "";
    };
    return {
      url: location.href,
      titel: (doc.title || "").trim(),
      beschreibung: g("meta[name='description']", "content"),
      canonical: g("link[rel='canonical']", "href"),
      h1: g("h1"),
      sprache: doc.documentElement.getAttribute("lang") || ""
    };
  }

  /* ---------- 6. Ausfuehren ---------- */
  var doc = document;
  // Auf einer Kopie arbeiten: das Original der Seite bleibt unberuehrt.
  var klon = doc.body.cloneNode(true);
  var weg = klon.querySelectorAll(WEG);
  for (var i = 0; i < weg.length; i++) if (weg[i].parentNode) weg[i].parentNode.removeChild(weg[i]);

  var container = waehleContainer({
    querySelector: function (s) { return klon.querySelector(s); },
    querySelectorAll: function (s) { return klon.querySelectorAll(s); },
    body: klon
  });

  var teile = sammle(container);
  var text = baue(teile);
  var meta = kopf(doc);

  // Ueberschrift der Seite voranstellen, falls im Inhaltsbereich keine steht.
  if (meta.h1 && text.indexOf(meta.h1) !== 0 && text.indexOf("## " + meta.h1) !== 0) {
    text = "## " + meta.h1 + "\n\n" + text;
  }

  var zahl = {
    zeichen: text.length,
    absaetze: text ? text.split(/\n{2,}/).length : 0,
    ueberschriften: (text.match(/^## /gm) || []).length
  };

  /* ---------- 7. Bestaetigungsfenster ---------- */
  var alt = doc.getElementById("vectorizer-bm");
  if (alt) alt.parentNode.removeChild(alt);

  var box = doc.createElement("div");
  box.id = "vectorizer-bm";
  box.setAttribute("style", "all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483647;width:380px;max-width:calc(100vw - 32px);background:#fff;color:#111;border:1px solid #d8d8d8;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.22);font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;overflow:hidden");

  var knopf = "all:initial;font:500 13px/1 system-ui,sans-serif;padding:9px 13px;border-radius:7px;cursor:pointer;margin-right:8px;display:inline-block";
  var warn = zahl.zeichen < 400
    ? "<div style='all:initial;display:block;font:13px/1.4 system-ui,sans-serif;color:#8a5a00;background:#fff7e6;padding:9px 12px;border-radius:7px;margin-bottom:11px'>Sehr wenig Text gefunden. Vermutlich lädt die Seite Inhalte nach oder schirmt sie ab — prüfe das Ergebnis, bevor du es verwendest.</div>"
    : "";

  box.innerHTML =
    "<div style=\"all:initial;display:block;font:600 13px/1 system-ui,sans-serif;padding:12px 14px;background:#1A4AD6;color:#fff\">Vectorizer — Seiteninhalt gelesen</div>" +
    "<div style=\"all:initial;display:block;padding:14px\">" + warn +
    "<div style=\"all:initial;display:block;font:13px/1.5 system-ui,sans-serif;color:#555;margin-bottom:11px\">" +
    zahl.zeichen.toLocaleString("de-DE") + " Zeichen · " + zahl.absaetze + " Absätze · " + zahl.ueberschriften + " Überschriften</div>" +
    "<textarea id=\"vbm-t\" style=\"all:initial;display:block;width:100%;height:130px;box-sizing:border-box;font:12px/1.45 ui-monospace,Menlo,monospace;border:1px solid #ddd;border-radius:7px;padding:9px;background:#fafafa;color:#222;white-space:pre-wrap;overflow:auto\"></textarea>" +
    "<div style=\"all:initial;display:block;margin-top:12px\">" +
    "<button id=\"vbm-c\" style=\"" + knopf + ";background:#1A4AD6;color:#fff\">Text kopieren</button>" +
    (ZIEL.indexOf("__") === 0 ? "" : "<button id=\"vbm-o\" style=\"" + knopf + ";background:#eef1fb;color:#1A4AD6\">In Vectorizer öffnen</button>") +
    "<button id=\"vbm-x\" style=\"" + knopf + ";background:none;color:#777\">Schließen</button>" +
    "</div></div>";
  doc.body.appendChild(box);

  var feld = doc.getElementById("vbm-t");
  feld.value = text;

  doc.getElementById("vbm-x").onclick = function () { box.parentNode.removeChild(box); };

  doc.getElementById("vbm-c").onclick = function () {
    // Immer den aktuellen Feldinhalt nehmen: Reste lassen sich vor dem
    // Kopieren direkt hier loeschen, das darf nicht verlorengehen.
    var jetzt = feld.value;
    var fertig = function () {
      doc.getElementById("vbm-c").textContent = "Kopiert";
      setTimeout(function () { box.parentNode && box.parentNode.removeChild(box); }, 700);
    };
    feld.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(jetzt).then(fertig, function () { try { doc.execCommand("copy"); fertig(); } catch (e) { } });
    } else {
      try { doc.execCommand("copy"); fertig(); } catch (e) { }
    }
  };

  var oeffnen = doc.getElementById("vbm-o");
  if (oeffnen) oeffnen.onclick = function () {
    // Der Text kann lang sein und passt nicht in eine Adresse: das neue
    // Fenster meldet sich, sobald es bereit ist, dann wird uebergeben.
    var w = window.open(ZIEL + (ZIEL.indexOf("#") === -1 ? "#vimport" : ""), "vectorizer");
    if (!w) { alert("Der Browser hat das Fenster blockiert. Bitte Pop-ups für diese Seite erlauben."); return; }
    var nutzlast = { typ: "vectorizer:seite", text: feld.value, meta: meta };
    var versuche = 0;
    var takt = setInterval(function () {
      versuche++;
      try { w.postMessage(nutzlast, "*"); } catch (e) { }
      if (versuche > 40) clearInterval(takt);
    }, 350);
    window.addEventListener("message", function h(ev) {
      if (ev.data && ev.data.typ === "vectorizer:empfangen") {
        clearInterval(takt);
        window.removeEventListener("message", h);
        if (box.parentNode) box.parentNode.removeChild(box);
      }
    });
  };
})();
