# Kampfanimationen und Treffergefühl

Alle Zahlen stehen in **`src/data/attacks.js`**. Wer an einem Wert dreht, muss danach
nur das Spiel neu laden. Für die Phasenlängen der Animationen müssen zusätzlich die
Heldenmodelle in Blender neu gebaut werden (siehe unten).

## Aufbau eines Angriffs

Jeder Nahkampf-Schlag hat vier Phasen (Sekunden in `ANIM_TIMING`):

| Phase | Was passiert |
|---|---|
| `antic` – Ausholen | Körper dreht weg, Gewicht nach hinten, Waffe hinter dem Körper |
| `strike` – Schlag | 2–4 Bilder, Hüfte → Schulter → Arm → Waffe. Waffenspur und Treffer |
| `follow` – Nachschwingen | Körper schwingt über das Ziel hinaus, kleiner Ausfallschritt |
| `recover` – Zurück | zurück in die Kampfhaltung. Ab hier kann der nächste Combo-Schlag kommen |

Der Treffer fällt in die Mitte des Schlags (`hitAt`). Der nächste Combo-Schlag darf
ab `chainAt` (Ende des Nachschwingens) beginnen. Ein zu früh gedrückter Knopf wird
0,45 s gemerkt.

## Treffergefühl (`FEEL`)

Je Stärke (`light` … `slam`):

- **hitStop** – Spielwelt friert kurz ein (50–80 ms normal, 100–120 ms Finisher/Stampfen)
- **shake** – Kamerawackeln (im Optionsmenü „📷 Kamerawackeln“: aus / wenig / normal)
- **rumble** – Controller-Vibration
- **knock / stagger / launch** – Rückstoß, Taumeln, in die Luft schleudern
- **spark / stars / flash** – Funken, Sterne, Metall-Blitz
- **umpf** – zusätzlicher dumpfer Ton bei starken Treffern

Gegner blitzen beim Treffer weiß auf und werden gestaucht. Kritische Treffer zeigen
größere, wackelnde Zahlen.

## Angriffe

| Angriff | Clips | Besonderheit |
|---|---|---|
| Schwert | `Combo_Sword_1–3` | diagonal ↘, Rückhand →, beidhändiger Überkopf-Finisher mit Staubring |
| Schwert + Schild | `Combo_Shield_1–3` | Schild bleibt vorn, Finisher beginnt mit Schildstoß |
| Beidhändig | `Combo_Dual_1–4` | schneller, abwechselnd R/L, Kreuzschnitt am Ende |
| Axt / Kolben | Schwert-Clips mit `tempo 0.78` | langsamer, mehr Schaden, Hit Stop und Rückstoß |
| Wirbelschlag | `Whirl`, `Whirl_Dual` | 3 Drehungen, vorgebeugt, durchgehender Kreis, Staubwirbel |
| Bodenstampfen | `Stomp` | Sprungangriff (siehe unten) |
| Bogen | `Attack_Bow`, `Attack_Bow_Fast` | Pfeil aus dem Köcher, Sehne ziehen, Rückstoß. Dauerfeuer nutzt die kurze Version |
| Zauberstab | `Attack_Staff` | Licht sammelt sich an der Spitze, Rückstoß beim Abfeuern |
| Naturstab | `Attack_Nature` | Stab in den Boden, Blätter und Licht steigen auf |

### Bodenstampfen (`STOMP`)

Ausholen 0,25 s (tief in die Knie, Waffe beidhändig über dem Kopf, Glühen, Staub wird
angesaugt) → Sprung 0,3 s auf 2,5 m Höhe zum Ziel, kurze Zeitlupe am höchsten Punkt →
Absturz 0,12 s → Aufprall (Schockwellen-Ring, Risse im Boden, Erdbrocken, Staubwolke,
120 ms Hit Stop, starkes Wackeln, „Wumms“ + Bröckeln, Gegner fliegen hoch und sehen
Sterne) → 0,3 s Aufstehen. Ein Ring am Boden zeigt vorher, wo die Figur landet. Mit
„Großes Beben“ aus dem Fertigkeitsbaum glühen die Risse.

## Animationen ändern

Die Posen stehen in `blender/build_human.py` (`animate_combat`). Die Phasenlängen liest
das Skript selbst aus dem `ANIM_TIMING`-Block in `attacks.js`. Neu bauen:

```bash
bl/bin/python blender/build_heroes.py m
bl/bin/python blender/build_heroes.py w
```

## Zeitlupe zum Prüfen

Mit `?debug` in der Adresse: **F7** schaltet die Zeitlupe (25 %) an und aus. Sie
lässt sich auch im Render-Debug (F8) ankreuzen oder gleich mit `?debug&zeitlupe`
starten.

## Was es (noch) nicht gibt

Umhang, Haare und Taschen haben keine eigene Physik. Das Nachschwingen steckt in den
Körperposen (Überschwingen von Hüfte, Schultern und Kopf).

## Aufnahmen aus dem Spiel

In `docs/kampf/` liegt für jeden Angriff ein kurzes Video (`*.mp4`, 30 Bilder/s) und eine
Bildfolge (`*_bilder.jpg`, jedes 2. Bild). Schwert und Bodenstampfen gibt es zusätzlich in
Zeitlupe (`sword_slow`, `stomp_slow` – Zeitlupe 25 %, beim Stampfen mit glühenden Rissen).
