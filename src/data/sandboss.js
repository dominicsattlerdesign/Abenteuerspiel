/**
 * Boss der Glutsand-Weiten: „Sandtyrann Glutstachel“ – ein riesiger Wüstenskorpion (etwa fünfmal so groß
 * wie die Figur). Modell: blender/build_scorpion_boss.py, Verhalten: src/entities/SandBoss.js
 * (teilt sich den Kampf-Rahmen mit Königin Kribbelbein, src/entities/Boss.js).
 * Spannend, aber nicht gruselig: jeder Angriff wird vorher angekündigt (Bodenmarkierung, Ausholen, glühende Augen).
 *
 * Angriffe:
 *   sweep   Scherenhieb: eine Schere fegt im Bogen vor ihm über den Boden (roter Fächer)
 *   lunge   Zangengriff: er duckt sich, Scheren weit offen, und schießt nach vorn (roter Streifen)
 *   sting   Stachelstoß: Zielkreis unter der Figur, der Schwanz holt aus und sticht zu – hinterlässt eine Giftpfütze
 *   spit    Giftstrahl: der Stachel versprüht Gifttropfen (orange Kreise), die als Pfützen liegen bleiben
 *   spines  Stachelsalve: Dornen fliegen im Fächer aus dem Schwanz (Warnstreifen)
 *   burrow  Abtauchen: er gräbt sich ein, ein Sandhügel jagt die Figur, dann bricht er unter dem Zielkreis hervor
 *   summon  ruft kleine Skorpione aus dem Sand (ab Phase 2)
 *   rain    Stachelregen: Dornen schießen in den Himmel und prasseln in mehreren Kreisen herab (Phase 3)
 *
 * Phase 2: Augen glühen stärker, kleine Skorpione helfen, er gräbt sich öfter ein.
 * Phase 3: Sandsturm – die Nähte auf dem Rücken pulsieren rot, eine Sandwand zieht die Arena zusammen.
 *
 * Boss-Level 16 (AREA_LEVELS.glutsand.boss in areas.js), Figuren erreichen ihn mit etwa Level 14–15.
 * Leben und Schaden sind aus Königin Kribbelbein (Level 8) über die Gegner-Skalierung (scaling.js) hochgerechnet:
 * Leben × 2,6 · Schaden × 2,05 (≈ L16 / L8); nach dem Bot-Test Leben auf 22000 erhöht, Stachelstoß etwas schwächer.
 */
export const SANDBOSS = {
  id: 'sandtyrann',
  model: 'sandtyrann',
  weak: 'frost', resist: 'fire',    // Schwäche / Widerstand (src/data/elements.js)
  name: 'Sandtyrann Glutstachel',
  short: 'Glutstachel',
  title: 'Herrscher der Glutsand-Weiten',
  icon: ':scorpion:',
  level: 16,
  recommended: 14,
  health: 22000,             // Bot-Test (docs/fortschritt/MEGA_UPDATE.md Schritt 8): Ritter L15 ≈ 2 min, Waldläuferin L15 knapp
  planPower: 11.5,           // geplante Angriffskraft (Level 14–15, magische Ausrüstung); stärker → mehr Leben (scaling.js → BOSS_POWER)
  healthPerLevel: 0.15,
  damagePerLevel: 0.08,
  radius: 2.8,
  camZoom: 1.55, camLook: 0.4,   // Kamera weiter weg und mehr zum Boss (er ist riesig)
  floorY: 0.13,             // Steinplatten im Tempelhof: Bodenmarkierungen darüber legen
  damage: { sweep: [30, 39], lunge: [32, 43], sting: [34, 45], spit: [14, 19], puddle: [6, 8], spines: [12, 16],
    burrow: [28, 38], rain: [23, 31], shockwave: [14, 19] },
  windup: { sweep: 0.8, lunge: 0.7, sting: 0.95, spit: 0.85, spines: 0.75, burrow: 0.6, summon: 0.9, rain: 1.25 },
  sweep: { range: 6.2, arc: 2.1, strike: 0.24 },
  lunge: { dist: 7, time: 0.32, width: 2.8 },
  sting: { radius: 1.9, strike: 0.2, min: 4, max: 8.5 },      // Zielkreis, Stoßdauer, Abstand zum Ziel
  spines: { speed: 13, range: 16, radius: 0.45 },
  burrow: { radius: 3.4, chase: 2.2, lock: 1.0, speed: 7.5, rise: 0.45 }, // Hügel jagt chase s, Kreis steht lock s
  spit: { radius: 1.5, flight: 0.8, puddleTime: 4, tick: 0.5 },
  rain: { radius: 2.3 },
  leap: { radius: 3.4, time: 0.7, height: 5 },                // (nicht benutzt, Rahmen erwartet die Werte)
  web: { speed: 13, range: 16, radius: 0.45, slow: 0 },
  arena: { radius: 12.5, shrinkTo: 8.5, shrinkTime: 25 },
  intro: { full: 6.4, short: 2.4 },
  phases: [
    { from: 1.0, speed: 2.4, windup: 1.0, pause: 1.2, attacks: { sweep: 3, lunge: 2, sting: 3, spit: 1.5, spines: 2, burrow: 1 },
      shots: 3, spit: 3, summon: 0, maxMinions: 0, rain: 0 },
    { from: 0.66, speed: 2.9, windup: 0.85, pause: 0.95, attacks: { sweep: 3, lunge: 2, sting: 3, spit: 2, spines: 2, burrow: 2, summon: 1.5 },
      shots: 5, spit: 4, summon: 3, maxMinions: 4, rain: 0 },
    { from: 0.33, speed: 3.3, windup: 0.75, pause: 0.75, attacks: { sweep: 2, lunge: 2, sting: 3, spit: 2, spines: 2, burrow: 2, summon: 1, rain: 2 },
      shots: 7, spit: 5, summon: 3, maxMinions: 4, rain: 5 },
  ],
  roarTime: 1.8,
  rearLegs: false,           // beim Aufbäumen bleiben die Beine am Boden (die Scheren gehen hoch)
  minion: 'skorpion',
  /** Texte im Spiel */
  text: {
    phase: { 2: ['Phase 2!', 'Seine Augen glühen – kleine Skorpione kommen aus dem Sand!'],
      3: ['Phase 3!', 'Ein Sandsturm zieht auf – die Arena wird enger!'] },
    summon: 'Der Sand bebt – kleine Skorpione! :scorpion:',
    win: 'Glutstachel ist zu Sand zerfallen. Die Glutsand-Weiten sind frei!',
    rematch: 'Revanche gewonnen! Wieder tolle Beute!',
    recovered: 'Glutstachel hat sich erholt – versuch’s nochmal!',
    approach: 'Der Sand im Tempelhof bebt … Hier haust der Sandtyrann.',
  },
  reward: { gold: 600 },
};
