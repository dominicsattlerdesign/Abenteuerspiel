/**
 * Endboss „Königin Kribbelbein“ – eine große, eitle Cartoon-Spinne mit Krone.
 * Kampf in 3 Phasen (je nach verbleibendem Leben). Jeder Angriff wird
 * vorher deutlich am Boden angezeigt (rote Flächen) – raus da oder Ausweichrolle!
 *
 * Angriffe:
 *   sweep   Beinhieb: roter Fächer vor ihr
 *   leap    Sprung: roter Zielkreis unter der Figur, Landung mit Schockwelle
 *   web     Netzschuss: Netzkugeln im Fächer (Warnstreifen), Treffer machen langsam
 *   summon  ruft Spinnchen aus Eiern am Arenarand (ab Phase 2)
 *   rain    Netzregen: mehrere Kreise füllen sich, dann fällt Netz herab (Phase 3)
 */
export const BOSS = {
  name: 'Königin Kribbelbein',
  level: 9,                  // Mindestlevel; ist die Figur höher, wächst der Boss mit
  health: 6500,              // Leben auf Level 9 (Test: Level-9-Ritter mit magischer Ausrüstung ≈ 60–90 s Kampf)
  healthPerLevel: 0.12,      // +12 % Leben pro Level über 9
  damagePerLevel: 0.08,      // +8 % Schaden pro Level über 9
  radius: 2.2,
  xp: 700,
  // Schaden der Angriffe auf Level 9
  damage: { sweep: [20, 28], leap: [28, 38], web: [12, 16], rain: [18, 24], shockwave: [12, 16] },
  sweep: { range: 5.6, arc: 1.9 },         // Fächer: Reichweite, Öffnungswinkel (Bogenmaß)
  leap: { radius: 3.4, time: 0.85, height: 7 },
  web: { speed: 9, range: 16, radius: 0.5, slow: 2.2 }, // slow = Sekunden langsamer laufen
  rain: { radius: 2.3 },
  /**
   * Phasen: ab welchem Leben-Anteil, Tempo, Ankündigungszeit (Faktor, kleiner = schneller),
   * Pause zwischen Angriffen, Angriffs-Gewichte, Netzkugeln pro Schuss, Spinnchen pro Ruf, Kreise beim Netzregen
   */
  phases: [
    { from: 1.0, speed: 2.4, windup: 1.0, pause: 1.7, attacks: { sweep: 3, leap: 2, web: 2 }, shots: 3, summon: 0, rain: 0 },
    { from: 0.66, speed: 2.8, windup: 0.85, pause: 1.3, attacks: { sweep: 3, leap: 2, web: 2, summon: 1 }, shots: 5, summon: 2, rain: 0 },
    { from: 0.33, speed: 3.3, windup: 0.75, pause: 1.0, attacks: { sweep: 2, leap: 2, web: 2, summon: 1, rain: 2 }, shots: 7, summon: 3, rain: 6 },
  ],
  maxMinions: 4,             // so viele Spinnchen dürfen gleichzeitig herumlaufen
  roarTime: 2.0,             // Phasenwechsel: so lange brüllt sie (unverwundbar)
  /** Garantierte Beute */
  loot: { gold: [250, 400], legendary: 1, rare: 2, magic: 1, potions: 3 },
  /** Belohnung von Oma Linde nach dem Sieg */
  reward: { gold: 300 },
};
