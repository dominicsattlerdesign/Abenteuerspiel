/**
 * Endboss „Königin Kribbelbein“ – eine lauernde Spinnenkönigin (Bösewicht wie aus einem Trickfilm,
 * bedrohlich, aber nie gruselig). Modell: blender/build_boss.py, Verhalten: src/entities/Boss.js.
 * Kampf in 3 Phasen (je nach verbleibendem Leben). Jeder Angriff wird vorher angekündigt:
 * Markierung am Boden, deutliches Ausholen und hell glühende Augen – raus da oder ausweichen!
 *
 * Angriffe:
 *   sweep   Beinhieb: ein Vorderbein fegt im Bogen vor ihr über den Boden (roter Fächer)
 *   lunge   Vorstoß: sie duckt sich und schießt blitzschnell nach vorn (roter Streifen)
 *   leap    Sprung: roter Zielkreis unter der Figur, Landung mit Schockwelle
 *   web     Netzschuss: Netzkugeln im Fächer (Warnstreifen), Treffer machen langsam
 *   spit    Giftspucke: grüne Kreise → Tropfen landen als Pfützen, die kurz schaden und dann verdampfen
 *   summon  ruft Spinnchen aus Eiern am Arenarand (ab Phase 2)
 *   rain    Netzregen: mehrere Kreise füllen sich, dann fällt Netz herab (Phase 3)
 *
 * Phase 2: Augen glühen stärker, mehr Spinnchen, schneller.
 * Phase 3: Muster auf dem Hinterleib pulsiert rot, die Arena wird dunkler, Netze am Rand ziehen die Fläche zusammen.
 *
 * Abstimmung (Abschluss-Test, siehe FEHLERBERICHT.md): Level 7–8 mit ordentlicher Ausrüstung ≈ 2–3 Minuten Kampf.
 * Boss-Level 8 (Gebietsstufe in areas.js), Figuren erreichen ihn mit etwa Level 7 (scaling.js, docs/fortschritt/MEGA_UPDATE.md Schritt 5).
 */
export const BOSS = {
  weak: 'fire', resist: 'nature',   // Schwäche / Widerstand (src/data/elements.js)
  name: 'Königin Kribbelbein',
  level: 8,                  // Boss-Level (= AREA_LEVELS.forest.boss); ist die Figur höher, wächst der Boss mit
  recommended: 7,            // „Empfohlen ab Level …“ vor dem Kampf
  health: 9000,              // Leben auf Level 8 (Abschluss-Test Schritt 11: 7600 → 9000, Kampf ≈ 2 min)
  planPower: 4.6,            // geplante Angriffskraft (Level 7–8, magische Ausrüstung); stärker → mehr Leben (scaling.js → BOSS_POWER)
  healthPerLevel: 0.15,      // +15 % Leben pro Level über 8
  damagePerLevel: 0.08,      // +8 % Schaden pro Level über 8
  radius: 2.4,
  // Schaden der Angriffe auf Level 8 (Spucke = Aufprall, puddle = je Tick in der Pfütze)
  damage: { sweep: [14, 19], lunge: [15, 21], leap: [17, 23], web: [7, 9], spit: [7, 9], puddle: [3, 4],
    rain: [11, 15], shockwave: [7, 9] },
  // Ankündigungszeit je Angriff in Sekunden (× Phasen-Faktor `windup`)
  windup: { sweep: 0.75, lunge: 0.65, leap: 0.9, web: 0.75, spit: 0.85, summon: 0.9, rain: 1.25 },
  sweep: { range: 5.8, arc: 2.0, strike: 0.22 }, // Fächer: Reichweite, Öffnungswinkel (Bogenmaß), Dauer des Hiebs
  lunge: { dist: 7, time: 0.3, width: 2.4 },     // Vorstoß: Strecke, Dauer, Breite
  leap: { radius: 3.4, time: 0.72, height: 6 },
  web: { speed: 12, range: 16, radius: 0.5, slow: 2.0 }, // slow = Sekunden langsamer laufen
  spit: { radius: 1.6, flight: 0.75, puddleTime: 4, tick: 0.5 },
  rain: { radius: 2.3 },
  arena: { radius: 12.5, shrinkTo: 8.5, shrinkTime: 25 }, // Phase 3: Netzwand von 12,5 m auf 8,5 m in 25 s
  intro: { full: 6.6, short: 2.4 },  // Sekunden; beim ersten Kampf lang, danach kurz (A überspringt)
  /**
   * Phasen: ab welchem Leben-Anteil, Tempo beim Anpirschen, Ankündigungszeit (Faktor, kleiner = schneller),
   * Pause zwischen Angriffen, Angriffs-Gewichte, Netzkugeln pro Schuss, Spucktropfen, Spinnchen pro Ruf,
   * höchstens gleichzeitig lebende Spinnchen, Kreise beim Netzregen
   */
  phases: [
    { from: 1.0, speed: 2.2, windup: 1.0, pause: 1.25, attacks: { sweep: 3, lunge: 2, leap: 2, web: 2, spit: 2 },
      shots: 3, spit: 3, summon: 0, maxMinions: 0, rain: 0 },
    { from: 0.66, speed: 2.7, windup: 0.85, pause: 0.95, attacks: { sweep: 3, lunge: 2, leap: 2, web: 2, spit: 2, summon: 1.5 },
      shots: 5, spit: 4, summon: 3, maxMinions: 5, rain: 0 },
    { from: 0.33, speed: 3.2, windup: 0.75, pause: 0.75, attacks: { sweep: 2, lunge: 2, leap: 2, web: 2, spit: 2, summon: 1, rain: 2 },
      shots: 7, spit: 5, summon: 3, maxMinions: 5, rain: 5 },
  ],
  roarTime: 1.8,             // Phasenwechsel: so lange zischt sie (unverwundbar)
  // Beute: src/data/loot.js → BOSS_DROP
  /** Belohnung von Oma Linde nach dem Sieg */
  reward: { gold: 300 },
};
