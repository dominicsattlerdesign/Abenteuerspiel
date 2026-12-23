# Fortschritt: Update „Abenteuer in Kaladronien“ – Grafik-Push für Figuren, Dorf, Tiere, Regionswaffen & eigene Icons

Die Gebiete sehen sehr gut aus; dieses Update bringt den Rest des Spiels auf dasselbe Niveau und gibt dem Spiel
seinen neuen Namen. Es gelten alle bisherigen Regeln: ab 9 Jahren, gedämpfter Farbstil (`ART_STYLE.md`), alle
Eingabearten, alle Grafikstufen (auch Handy flüssig), Modelle in Blender, Zahlen in `src/data/`.
⏸ heißt: Bild oder Video zeigen und auf OK warten.

Frühere Aufträge: `docs/fortschritt/FROSTZINNEN.md`, `docs/fortschritt/MEGA_UPDATE.md`, `docs/fortschritt/LEBENDIGE_WELT.md`.

| # | Schritt | Stand |
|---|---|---|
| 1 | Neuer Name, Logo, Titelbildschirm, Manifest, Doku, Übernahme alter Spielstände ⏸ | gebaut, wartet auf OK |
| 2 | Wimpelkette weg, Porträt-Kamera in der Charaktererstellung, Durchsicht-Effekt | offen |
| 3 | Icons: Bestandsaufnahme `ICONS.md`, Stil ⏸, überall einbauen | offen |
| 4 | Spielfiguren: Ritter ⏸, dann die anderen Klassen, Ausrüstung, Charaktererstellung | offen |
| 5 | NPCs: Oma Linde + Schmied, dann alle | offen |
| 6 | Tiere: Reh + Hirsch ⏸, dann alle, Tier-Galerie | offen |
| 7 | Dorf Sonnental ⏸ vorher/nachher, dann ganzes Dorf | offen |
| 8 | Regionswaffen + Boss-Waffen ⏸, Effekte, Icons, Beute, Händler | offen |
| 9 | Abschluss-Test | offen |

## 1. Neuer Name „Abenteuer in Kaladronien“

**Kaladronien** ist das ganze Reich; Sonnental ist ein Dorf darin, Funkelwald, Glutsand-Weiten und Frostzinnen sind
Regionen von Kaladronien.

- **Name an einer Stelle:** `src/data/brand.js` (`BRAND.name`, `short`, `realm`, Pfade zu Logo und Wappen) und
  `TITLE_SCREEN` (Zeiten der Einblendung, Bahn der Kamerafahrt).
- **Logo in Blender:** `blender/build_logo.py` baut Wappen (Wappenschild mit Goldrand, Bergkette, Schwert davor,
  Bronze-Ranken mit Blättern und Beeren) und den Schriftzug (Alegreya Fett als Gold-Relief mit dunkelbrauner Kontur,
  Zierlinien neben „Abenteuer in“). Ergebnis: `public/logo/logo.webp` (Titel), `public/logo/wappen.webp`
  (Lade- und Startbildschirm) und das App-Symbol `public/icons/*` (Wappen auf dunklem Braun mit Goldrand,
  eigene „maskable“-Fassung mit mehr Rand, `favicon-64.png`).
- **Geändert:** Browser-Titel, `apple-mobile-web-app-title`, PWA-Manifest (Name „Abenteuer in Kaladronien“, Kurzname
  „Kaladronien“), App-Symbol, „Zum Starten tippen“-Bildschirm (Logo), Ladebildschirm (Wappen + Name), Weltkarte
  (Überschrift „Kaladronien“ in Kartenschrift: rote Schmuck-Initiale, gesperrte Buchstaben, Zierranken),
  `README.md`, `package.json`/`package-lock.json`, `ART_STYLE.md`, Modell-README, Kommentare.
- **Titelbildschirm:** erscheint jetzt immer (auch beim allerersten Start; vorher ging es ohne Spielstand direkt zur
  Charaktererstellung). Kamerafahrt hoch über Sonnental mit langsam kreisender Bahn, nach 1,2 s blendet das Logo
  über 2,4 s ein und schwebt leicht nach oben, danach erscheint das Menü. Ruhige Titelmusik (wie bisher, pentatonisch,
  78 bpm). „Weiterspielen“ nur, wenn es einen Spielstand gibt. Automatische Tests ohne Spielstand überspringen den
  Titel (außer mit `?titel`).
- **Oma Linde** begrüßt jetzt mit „Willkommen in Sonnental, dem friedlichsten Dorf in ganz Kaladronien … zumindest bisher.“
- **Alte Spielstände übernehmen:** `src/systems/Storage.js` wird als Erstes geladen. Alte Schlüssel
  (`funkelwald-abenteuer-save-v1`, `…-settings-v1`, `funkelwald-debug-stats-v1`) werden einmal auf die neuen
  (`kaladronien-…`) kopiert, wenn es dort noch nichts gibt; die alten bleiben als Sicherung liegen. Alte Kartenbilder
  (reiner Zwischenspeicher) werden gelöscht und neu gemalt. Service-Worker-Cache heißt `kaladronien-v1`; der alte
  `funkelwald-v1` wird beim Aktivieren automatisch gelöscht.
- **Test** (Playwright): Einstellungen nur unter altem Schlüssel → übernommen (Musiklautstärke 0,3 bleibt).
  Spielstand nur unter altem Schlüssel → Titel zeigt „Weiterspielen · Testa · Ritter · Lv 1“, Laden klappt
  (Zustand `play`, Name und Klasse stimmen), altes Kartenbild gelöscht, keine Fehler in der Konsole.
