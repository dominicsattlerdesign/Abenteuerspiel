# Fortschritt: Gebiet 3 „Frostzinnen“ – Schnee- und Eisberge mit Eisgolem-Boss

Drittes Gebiet nördlich von Sonnental: Bergwiesen → verschneiter Tannenwald → Passstraße mit Bergposten →
Gletscher und Eishöhlen → zugefrorener Bergsee → Gipfel mit Gletschertempel (Boss „Gletscherherz, der Eiswächter“).
Dazu Kälte-Mechanik, 4 neue Gegner, Quests, 3 rettbare Leute, Bergviertel im Dorf.

Es gelten alle bisherigen Regeln: ab 9 Jahren, gedämpfter Stil (`ART_STYLE.md`, hier kühle Töne), Gegner im Stil
von Königin Kribbelbein, alle Eingabearten und Grafikstufen, Modelle aus Blender, Zahlen in `src/data/`.
⏸ heißt: Bild oder Video zeigen und auf OK warten.

Frühere Aufträge: `docs/fortschritt/MEGA_UPDATE.md`, `docs/fortschritt/LEBENDIGE_WELT.md`.

| # | Schritt | Stand |
|---|---|---|
| 1 | Freischaltung, `areas.js`, Ordner aus der Vorlage, Level-Einordnung | erledigt |
| 2 | ⏸ Übersichtskarte des Gebiets | gezeigt, wartet auf OK |
| 3 | Landschaft: Testbereich ⏸ Screenshots + Video, dann ganzes Gebiet | offen |
| 4 | Kälte-Mechanik, rutschiges und dünnes Eis | offen |
| 5 | ⏸ Übersichtsbild der 4 Gegnertypen, dann animieren und einbauen | offen |
| 6 | Eisgolem: Kontrollbilder + Turntable, Rig, Animationen, Arena, Intro, Phasen, Besiegt | offen |
| 7 | Bergposten, NPCs, Hauptquest, Nebenquests, Begegnungen, Kopfgeld „Weißfang“ | offen |
| 8 | Rettbare NPCs + Dienste ⏸ Plan des Bergviertels, dann Gebäude in Blender | offen |
| 9 | Weltkarte, Auftragstafel, Spielstand-Migration, Doku, Galerie | offen |
| 10 | Abschluss-Test | offen |

## 1. Freischaltung und Level-Einordnung (erledigt)

- `src/data/areas.js`: Der Platzhalter „Frostgipfel“ heißt jetzt **Frostzinnen** (`id: 'frostzinnen'`), Status
  `gesperrt`, freigeschaltet durch den Sieg über den Sandtyrann Glutstachel (`{ boss: 'glutsand' }`).
  Die Nebel-Animation der Weltkarte und die Händlerstufe greifen automatisch wie bei Gebiet 2.
- Level: Gegner 16–22, Boss 24, Ziel am Ende 21–22 (`stufe`). Beute und Händlerware folgen über `scaling.js`.
  Level 23–30 bleibt frei für spätere Gebiete (Höchstlevel 30, `progression.js`).
- Jedes Gebiet trägt seinen Boss jetzt selbst (`boss: { name, key }`). Freischaltung, Weltkarten-Info und
  Truhenkarte lesen das allgemein, statt Wald und Wüste fest abzufragen.
- `src/data/frostzinnen.js`: 6 Abschnitte mit Level, Gegnermischung, Elite-Wächter und Licht; gewundener Weg,
  der am Pass enger wird; 5 Wegpunkte (Runensäulen), Bergposten, Bergsee, Bergbach, 3 Eishöhlen mit
  Runensteinen, Kristallhöhle, Tempeltor, Schneesturm-Abschnitte, Fundorte der 3 rettbaren Leute,
  Fundorte für Aufträge (Vorratskisten, Schneemänner, Weißfang), 9 Truhen (4 davon im Eis eingefroren).
- `src/areas/frostzinnen/index.js`: spielbarer Rohbau mit Gelände (grüne Wiesen unten, Schnee, Fels am Pass,
  Eis am Gletscher und See), Weg, 25 Lagern, Truhen, Wegpunkten und Platzhalter-Arena. Bis Schritt 5
  stehen Platzhalter-Gegner in den Lagern; die echten Arten sind schon eingetragen.
- Getestet: vor dem Sieg gesperrt, danach offen; Reise hin, alle Abschnitte erreichbar, keine Fehler.

## 2. Übersichtskarte (gezeigt, wartet auf OK)

`docs/bilder/frostzinnen_uebersicht.png`: Draufsicht auf den Rohbau mit den 6 Abschnitten (Level und Gegnerarten),
Hauptweg und Nebenwegen, 5 Wegpunkten, Bergposten, 3 Eishöhlen mit Runensteinen, Kristallhöhle, Bergsee mit
dünnem Eis, Bergbach, Tempeltor, Bossarena, 25 Gegnerlagern, 9 Truhen (4 im Eis), Fundorten der 3 rettbaren
Leute, Vorratskisten, Schneemännern, Begegnungen, Kopfgeld „Weißfang“ und den 3 Schneesturm-Abschnitten.
