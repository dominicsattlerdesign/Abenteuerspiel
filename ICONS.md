# Icons

Automatisch erzeugt mit `python3 tools/icon_inventory.py` (neu erzeugen nach Änderungen).
`--check` meldet, ob noch Emoji-/Unicode-Symbole im Code stehen (Ziel: 0).

**Stand:** 180 gemalte Icons. Emoji-/Unicode-Symbole im Code: **0**.

## Stil

- **Ein Satz für alles:** HUD, Menüs, Karte, Quests, Elemente/Zustände, Fertigkeiten, Tasten (Tastatur, Xbox, PlayStation, Touch).
- **Vektor-Atlas** `public/icons/ui/icons.svg` (ein `<symbol id="i-…">` je Icon) plus Einzeldateien `public/icons/ui/single/<id>.svg`
  (für Canvas-Karten und CSS), erzeugt von `node tools/build_icons.mjs` – dadurch auf jedem Bildschirm scharf.
- **Raster** 64 × 64, ca. 4 px Rand. **Umriss** dunkle Tinte `#2e1d14`, runde Ecken und Enden.
- **Gemalt:** jede Fläche mit Verlauf hell (Licht oben links) → Grundfarbe → dunkel (unten rechts);
  cremefarbene Lichtkante oben links; leicht unregelmäßige Pinselkante und feine Farbkörnung (SVG-Filter `paint`).
  Auf Grafikstufen ohne Nachbearbeitung wird der Filter abgeschaltet (glatte Icons, weniger Rechenlast).
- **Weicher Schlagschatten** nach unten rechts: lesbar auf dunklem Leder und auf Pergament.
- **Farben** nur aus gedämpften Rampen (Rot, Blau, Gold, Eisen, Holz, Leder, Grün, Feuer, Frost, Lila, Pergament …),
  passend zu `ART_STYLE.md` – keine Neon- oder Signalfarben.
- **Tasten:** Controller-Tasten (Xbox, PlayStation) und Touch als Icon, Tastatur als Tastenkappe mit Text (`src/ui/Hud.js` → `BUTTON_LABELS`).

## Verwendung im Code

- Im Text steht statt eines Emojis ein Kürzel `:id:`, z. B. `':coin: 25 Gold'` oder `icon: ':mushroom:'`.
- `src/ui/UiIcons.js`: `uiText(str)` → HTML mit Icons, `icon(id)` → ein Icon, `uiStrip(str)` → Text ohne Kürzel,
  `setIconText(el, str)` → Text sicher in ein Element schreiben, `drawUiIcon(ctx, id, x, y, size)` → Icon auf ein Canvas.
- Sicherheitsnetz: `watchUiIcons()` wandelt Kürzel, die als reiner Text im Bildschirm landen, automatisch um
  (Attribute wie `title` bekommen den Text ohne Kürzel).
- **Neues Icon:** Eintrag in `tools/build_icons.mjs` (Musterbogen) oder `tools/icons_more.mjs` ergänzen und
  `node tools/build_icons.mjs` laufen lassen. Emojis gehören nicht mehr in den Code: `python3 tools/icon_inventory.py --check` muss 0 melden.

## Icon-Liste

Vorschau aller Icons: `node tools/build_icons.mjs <ordner>` schreibt zusätzlich `<ordner>/icons_preview.html`.

### HUD

| Kürzel | Name | Stellen im Code |
|---|---|---|
| `:heart:` | Leben | 14 |
| `:mana:` | Mana | 14 |
| `:coin:` | Gold | 53 |
| `:xp:` | Erfahrung | 7 |
| `:skillpoint:` | Fertigkeitspunkt | 12 |
| `:potion_life:` | Heiltrank | 14 |
| `:potion_mana:` | Manatrank | 1 |
| `:lock:` | Gesperrt | 8 |
| `:defeated:` | Besiegt | 0 |
| `:gold_bag:` | Goldbeutel | 4 |
| `:swords:` | Kampf | 24 |
| `:sparkle:` | Funkeln | 24 |
| `:heart_broken:` | Gebrochenes Herz | 1 |
| `:dot_full:` | Punkt voll | 1 |
| `:dot_empty:` | Punkt leer | 1 |
| `:info:` | Info | 2 |
| `:no:` | Nicht möglich | 3 |
| `:warning:` | Achtung | 2 |
| `:time:` | Zeit | 3 |
| `:trophy:` | Trophäe | 7 |
| `:crown:` | Krone | 5 |
| `:celebrate:` | Fest | 5 |
| `:gift:` | Geschenk | 2 |
| `:stats:` | Statistik | 1 |
| `:dice:` | Würfel | 1 |
| `:target:` | Ziel | 12 |
| `:impact:` | Treffer | 5 |

### Menüs

| Kürzel | Name | Stellen im Code |
|---|---|---|
| `:backpack:` | Rucksack | 11 |
| `:map:` | Karte | 23 |
| `:quest:` | Aufgaben | 19 |
| `:settings:` | Einstellungen | 6 |
| `:save:` | Speichern | 2 |
| `:close:` | Schließen | 4 |
| `:back:` | Zurück | 16 |
| `:confirm:` | Bestätigen | 13 |
| `:pause:` | Pause | 3 |
| `:menu:` | Menü | 0 |
| `:arr_up:` | Pfeil hoch | 9 |
| `:arr_down:` | Pfeil runter | 6 |
| `:arr_left:` | Pfeil links | 2 |
| `:arr_right:` | Pfeil rechts | 6 |
| `:refresh:` | Erneuern | 3 |
| `:trash:` | Löschen | 1 |
| `:erase:` | Zeichen löschen | 1 |
| `:graphics:` | Grafik | 4 |
| `:mobile:` | Handy | 4 |
| `:camera:` | Foto | 1 |
| `:keyboard:` | Tastatur | 4 |
| `:sound:` | Ton | 3 |
| `:battery:` | Akku | 1 |
| `:gamepad:` | Controller | 6 |
| `:book:` | Buch | 1 |
| `:letter:` | Brief | 2 |
| `:search:` | Suchen | 1 |
| `:badge:` | Anfänger | 3 |

### Quests & Karte

| Kürzel | Name | Stellen im Code |
|---|---|---|
| `:quest_new:` | Neue Aufgabe | 6 |
| `:quest_done:` | Abgeben | 16 |
| `:pin:` | Markierung | 4 |
| `:home:` | Dorf | 20 |
| `:waypoint:` | Wegpunkt | 10 |
| `:chest:` | Truhe | 2 |
| `:boss:` | Boss | 2 |
| `:smith:` | Schmied | 1 |
| `:tavern:` | Taverne | 1 |
| `:merchant:` | Händler | 6 |
| `:board:` | Auftragstafel | 8 |
| `:talk:` | Gespräch | 11 |
| `:person:` | Person | 16 |
| `:face:` | Gesicht | 7 |
| `:crate:` | Kiste | 8 |
| `:flag:` | Fahne | 3 |
| `:door:` | Tür | 2 |
| `:cave:` | Höhle | 1 |
| `:temple:` | Tempel | 3 |
| `:castle:` | Burg | 1 |
| `:tower:` | Turm | 1 |
| `:build:` | Bauplatz | 4 |
| `:portal:` | Heimkehr | 8 |
| `:compass:` | Kompass | 4 |
| `:telescope:` | Fernrohr | 4 |
| `:hint:` | Tipp | 5 |
| `:hammer:` | Werkzeug | 15 |
| `:key_item:` | Schlüssel | 1 |
| `:puzzle:` | Rätsel | 1 |
| `:trap:` | Falle | 1 |
| `:rope:` | Seil | 2 |
| `:chain:` | Kette | 1 |
| `:horn:` | Horn | 1 |
| `:fishing:` | Angeln | 8 |

### Elemente & Zustände

| Kürzel | Name | Stellen im Code |
|---|---|---|
| `:el_nature:` | Natur | 13 |
| `:el_fire:` | Feuer | 13 |
| `:el_frost:` | Frost | 17 |
| `:st_poison:` | Gift | 0 |
| `:st_burn:` | Brennt | 0 |
| `:st_frozen:` | Gefroren | 12 |
| `:st_stun:` | Betäubt | 4 |
| `:st_cold:` | Kälte | 0 |

### Klassen & Fertigkeiten

| Kürzel | Name | Stellen im Code |
|---|---|---|
| `:cls_knight:` | Ritter | 1 |
| `:cls_mage:` | Zauberer | 3 |
| `:cls_ranger:` | Waldläufer | 9 |
| `:cls_druid:` | Druide | 1 |
| `:sk_sword:` | Schwertangriff | 0 |
| `:sk_whirl:` | Wirbelschlag | 1 |
| `:sk_dodge:` | Ausweichen | 1 |
| `:sk_stomp:` | Bodenstampfen | 1 |
| `:sk_shield:` | Schildblock | 14 |

### Tasten

| Kürzel | Name | Stellen im Code |
|---|---|---|
| `:pad_a:` | Xbox A | 2 |
| `:pad_b:` | Xbox B | 2 |
| `:pad_x:` | Xbox X | 1 |
| `:pad_y:` | Xbox Y | 2 |
| `:pad_lb:` | LB | 2 |
| `:pad_rt:` | RT | 1 |
| `:ps_cross:` | PS Kreuz | 2 |
| `:ps_circle:` | PS Kreis | 2 |
| `:ps_square:` | PS Quadrat | 1 |
| `:ps_triangle:` | PS Dreieck | 2 |
| `:ps_r2:` | R2 | 1 |
| `:key:` | Taste (Beschriftung per Text) | 0 |
| `:mouse_l:` | Linke Maustaste | 0 |
| `:touch_stick:` | Touch-Stick | 5 |
| `:touch_tap:` | Tippen | 12 |
| `:pad_rb:` | RB | 2 |
| `:pad_lt:` | LT | 1 |
| `:ps_l1:` | L1 | 2 |
| `:ps_r1:` | R1 | 2 |
| `:ps_l2:` | L2 | 1 |
| `:pad_ls:` | Linker Stick | 2 |
| `:pad_menu:` | Menü-Taste | 1 |
| `:pad_view:` | Ansicht-Taste | 1 |
| `:ps_options:` | Options | 1 |
| `:ps_share:` | Share | 1 |
| `:pad_dpad:` | Steuerkreuz | 2 |
| `:pad_dpad_up:` | Steuerkreuz hoch | 2 |
| `:pad_dpad_down:` | Steuerkreuz runter | 2 |
| `:mouse_r:` | Rechte Maustaste | 0 |
| `:pinch:` | Zoomen | 4 |
| `:hand:` | Hand | 11 |

### Natur & Tiere

| Kürzel | Name | Stellen im Code |
|---|---|---|
| `:ice_block:` | Eisblock | 16 |
| `:mushroom:` | Pilz | 13 |
| `:spider:` | Spinne | 10 |
| `:web:` | Netz | 4 |
| `:scorpion:` | Skorpion | 9 |
| `:bird:` | Vogel | 6 |
| `:feather:` | Feder | 2 |
| `:wolf:` | Wolf | 3 |
| `:bear:` | Bär | 3 |
| `:camel:` | Kamel | 3 |
| `:ghost:` | Geist | 3 |
| `:slow:` | Langsam | 3 |
| `:shell:` | Muschel | 2 |
| `:jump:` | Sprung | 2 |
| `:fish:` | Fisch | 1 |
| `:tree_fir:` | Tanne | 4 |
| `:tree:` | Baum | 4 |
| `:palm:` | Palme | 2 |
| `:cactus:` | Kaktus | 4 |
| `:flower:` | Blume | 8 |
| `:clover:` | Kleeblatt | 2 |
| `:sun:` | Sonne | 4 |
| `:cloud:` | Wolke | 3 |
| `:wind:` | Wind | 6 |
| `:snowman:` | Schneemann | 3 |
| `:mountain:` | Berg | 5 |
| `:desert:` | Wüste | 3 |
| `:rock:` | Fels | 3 |
| `:log:` | Holz | 1 |
| `:footprints:` | Spuren | 1 |
| `:el_lightning:` | Blitz | 9 |

### Ausrüstung

| Kürzel | Name | Stellen im Code |
|---|---|---|
| `:dagger:` | Dolch | 5 |
| `:axe:` | Axt | 2 |
| `:wand:` | Zauberstab | 2 |
| `:scarf:` | Schal | 4 |
| `:coat:` | Mantel | 2 |
| `:gloves:` | Handschuhe | 2 |
| `:helmet:` | Helm | 2 |
| `:boots:` | Stiefel | 6 |
| `:tea:` | Tee | 3 |
| `:meal:` | Mahlzeit | 3 |
| `:jar:` | Krug | 7 |
| `:basket:` | Korb | 5 |
